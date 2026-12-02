import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const portalOrigin = Deno.env.get("PORTAL_ORIGIN") ?? "";
const siteUrl = Deno.env.get("SITE_URL") ?? portalOrigin;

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
    return respond(405, { error: "Use POST to request a password reset." });
  }
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !portalOrigin || !siteUrl) {
    return respond(500, { error: "Password reset service is not configured." });
  }
  if ((request.headers.get("origin") ?? "") !== portalOrigin) {
    return respond(403, { error: "This site is not allowed to request password resets." });
  }

  const authorization = request.headers.get("authorization") ?? "";
  const accessToken = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!accessToken) return respond(401, { error: "Sign in before requesting a password reset." });

  let payload: { targetUserId?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: "The reset request must contain valid JSON." });
  }
  const targetUserId = typeof payload.targetUserId === "string" ? payload.targetUserId.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetUserId)) {
    return respond(400, { error: "Choose a valid portal account." });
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
  const [{ data: callerProfile, error: callerProfileError }, { data: callerRoles, error: callerRolesError }] = await Promise.all([
    admin.from("profiles").select("account_status").eq("id", identity.user.id).maybeSingle(),
    admin.from("user_roles").select("role").eq("user_id", identity.user.id),
  ]);
  if (callerProfileError) return respond(500, { error: "Could not verify the administrator account." });
  if (callerRolesError) return respond(500, { error: "Could not verify administrator permissions." });
  if (callerProfile?.account_status !== "active"
      || !(callerRoles ?? []).some((assignment) => assignment.role === "Super Admin")) {
    return respond(403, { error: "Only an active Super Admin may request another account's reset email." });
  }

  const { data: targetProfile, error: targetProfileError } = await admin.from("profiles")
    .select("id")
    .eq("id", targetUserId)
    .maybeSingle();
  if (targetProfileError) return respond(500, { error: "Could not verify the selected portal account." });
  if (!targetProfile) return respond(404, { error: "The selected account has no portal profile." });

  const { data: target, error: targetError } = await admin.auth.admin.getUserById(targetUserId);
  if (targetError || !target.user?.email) {
    return respond(404, { error: "The selected account does not have a resettable email address." });
  }
  if (!target.user.email_confirmed_at) {
    return respond(400, { error: "The account email must be confirmed before a password can be reset." });
  }

  let redirectTo: string;
  try {
    const url = new URL(siteUrl);
    if (!["https:", "http:"].includes(url.protocol)) throw new Error("Unsupported protocol");
    redirectTo = `${url.origin}${url.pathname.replace(/\/$/, "")}/?page=reset-password`;
  } catch {
    return respond(500, { error: "SITE_URL must be a valid HTTP or HTTPS portal address." });
  }

  const { error: resetError } = await identityClient.auth.resetPasswordForEmail(target.user.email, { redirectTo });
  if (resetError) return respond(500, { error: `Could not send the password reset email: ${resetError.message}` });

  const { error: auditError } = await admin.from("security_events").insert({
    actor_id: identity.user.id,
    action: "user.password_reset_requested",
    target_type: "user",
    target_id: targetUserId,
    outcome: "success",
    metadata: {},
  });
  if (auditError) {
    return respond(500, { error: `The reset email was sent, but its audit record could not be saved: ${auditError.message}` });
  }

  return respond(200, {
    message: "Password reset instructions were sent to the account's confirmed email address. The password itself is never visible to administrators.",
  });
});
