import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const portalOrigin = Deno.env.get("PORTAL_ORIGIN") ?? "";

const corsHeaders = {
  "Access-Control-Allow-Origin": portalOrigin || "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return respond(405, { error: "Use POST to send an invitation." });
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(500, { error: "Invitation service is not configured." });
  }

  const origin = request.headers.get("origin") ?? "";
  if (portalOrigin && origin !== portalOrigin) {
    return respond(403, { error: "This site is not allowed to send invitations." });
  }

  const authorization = request.headers.get("authorization") ?? "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return respond(401, { error: "Sign in before sending an invitation." });

  let payload: { email?: unknown; fullName?: unknown; inviteType?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: "The invitation request must contain valid JSON." });
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const fullName = typeof payload.fullName === "string" ? payload.fullName.trim() : "";
  const inviteType = payload.inviteType;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return respond(400, { error: "Enter a valid email address." });
  }
  if (fullName.length < 2 || fullName.length > 120) {
    return respond(400, { error: "Enter a name between 2 and 120 characters." });
  }
  if (inviteType !== "academy-external" && inviteType !== "super-admin") {
    return respond(400, { error: "Choose a supported invitation type." });
  }

  const identityClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: identity, error: identityError } = await identityClient.auth.getUser(accessToken);
  if (identityError || !identity.user) {
    return respond(401, { error: "Your sign-in session is invalid or expired." });
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const [{ data: profile, error: profileError }, { data: assignments, error: assignmentsError }] = await Promise.all([
    admin.from("profiles").select("account_status").eq("id", identity.user.id).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", identity.user.id),
  ]);
  if (profileError) return respond(500, { error: `Could not verify the inviter account: ${profileError.message}` });
  if (assignmentsError) return respond(500, { error: `Could not verify inviter permissions: ${assignmentsError.message}` });
  if (!profile || profile.account_status !== "active") {
    return respond(403, { error: "An active portal account is required to send invitations." });
  }

  const roles = (assignments ?? []).map((assignment) => assignment.role);
  const isSuperAdmin = roles.includes("Super Admin");
  if (inviteType === "super-admin" && !isSuperAdmin) {
    return respond(403, { error: "Only a Super Admin may invite another Super Admin." });
  }
  if (inviteType === "academy-external" && !isSuperAdmin
      && !["Software Director", "Assistant Software Director"].some((role) => roles.includes(role))) {
    const [{ data: positions, error: positionsError }, { data: delegations, error: delegationsError }] = await Promise.all([
      admin.from("executive_positions")
        .select("id")
        .eq("holder_user_id", identity.user.id)
        .eq("is_active", true)
        .eq("can_invite_academy_learners", true)
        .limit(1),
      admin.from("role_delegations")
        .select("expires_at")
        .eq("user_id", identity.user.id)
        .eq("permission", "invite_academy_learners"),
    ]);
    if (positionsError) return respond(500, { error: `Could not verify executive invitation authority: ${positionsError.message}` });
    if (delegationsError) return respond(500, { error: `Could not verify delegated invitation authority: ${delegationsError.message}` });
    const hasDelegatedInvitationAccess = (delegations ?? []).some((delegation) =>
      !delegation.expires_at || Date.parse(delegation.expires_at) > Date.now());
    if (!positions?.length && !hasDelegatedInvitationAccess) {
      return respond(403, { error: "Your role is not authorized to invite external Academy learners." });
    }
  }

  const siteUrl = Deno.env.get("SITE_URL") ?? portalOrigin;
  if (!siteUrl) return respond(500, { error: "Set SITE_URL before sending invitations." });
  const { data: invitation, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    data: {
      signup_flow: "portal-invitation",
      full_name: fullName,
      academy_account_type: inviteType === "academy-external" ? "external-learner" : "nacos-administrator",
    },
    redirectTo: `${siteUrl.replace(/\/$/, "")}/?page=login`,
  });
  if (inviteError) return respond(400, { error: inviteError.message });
  if (!invitation.user) return respond(500, { error: "Supabase did not return the invited account." });

  const portalAccountType = inviteType === "academy-external" ? "external-learner" : "nacos-administrator";
  const { error: metadataError } = await admin.auth.admin.updateUserById(invitation.user.id, {
    app_metadata: { portal_account_type: portalAccountType },
  });
  if (metadataError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError) {
      return respond(500, {
        error: `The invitation trust metadata could not be set (${metadataError.message}); account cleanup also failed (${cleanupError.message}).`,
      });
    }
    return respond(500, { error: `The invitation could not be secured and was removed (${metadataError.message}).` });
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: invitation.user.id,
    full_name: fullName,
    account_status: "active",
    academy_approved: false,
  });
  if (profileError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError) {
      return respond(500, {
        error: `The invitation profile could not be created (${profileError.message}); account cleanup also failed (${cleanupError.message}).`,
      });
    }
    return respond(500, { error: `The invitation profile could not be created and the account was removed (${profileError.message}).` });
  }

  const { error: roleError } = await admin.from("user_roles").insert({
    user_id: invitation.user.id,
    role: inviteType === "super-admin" ? "Super Admin" : "Student",
    assigned_by: identity.user.id,
    assignment_reason: inviteType === "super-admin"
      ? "Invited as an additional Super Admin"
      : "Invited as an external Academy learner",
  });
  if (roleError) {
    const { error: cleanupError } = await admin.auth.admin.deleteUser(invitation.user.id);
    if (cleanupError) {
      return respond(500, {
        error: `The invited role could not be assigned (${roleError.message}); account cleanup also failed (${cleanupError.message}).`,
      });
    }
    return respond(500, { error: `The invited role could not be assigned and the account was removed (${roleError.message}).` });
  }

  const { error: auditError } = await admin.from("security_events").insert({
    actor_id: identity.user.id,
    action: inviteType === "super-admin" ? "admin.invited" : "academy.external_learner_invited",
    target_type: "user",
    target_id: invitation.user.id,
    outcome: "success",
    metadata: { invitation_type: inviteType },
  });
  if (auditError) return respond(500, { error: `The invitation was sent, but its audit event could not be recorded: ${auditError.message}` });

  return respond(200, {
    invitedUserId: invitation.user.id,
    message: inviteType === "super-admin"
      ? "Super Admin invitation sent. The role was assigned by the authorized invitation service."
      : "External Academy learner invitation sent. No NACOS admission record was created.",
  });
});
