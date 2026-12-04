# NACOS UDUS Digital Campus

The NACOS UDUS student portal and technology Academy use plain HTML, CSS and JavaScript with Supabase Auth, Postgres, Storage and Edge Functions. The site does not connect to UDUS student-information systems; admission identities and official records require authorized verification.

## Run locally 

Requirements: Node.js 20 or later. Install the locked dependencies once:

```powershell
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Do not open `index.html` directly with `file://`; the app uses browser ES modules.

Run automated checks:

```powershell
npm test
```

## Connect Supabase

1. Create a Supabase project. From **Project Settings → API**, copy the project URL and the public anon/publishable key.
2. Set those two public values in `js/config.js`:

   ```js
   export const SUPABASE_URL = 'https://YOUR_PROJECT_REF.supabase.co';
   export const SUPABASE_ANON_KEY = 'YOUR_PUBLIC_ANON_KEY';
   ```

   The anon key is intended for browser use. **Never place a service-role key in `js/config.js`, source control or the website.**
3. Choose one database setup route:
   - **New project, SQL Editor:** run `supabase_schema.sql` once, then run each migration below in order. This base schema is for initial setup only.
   - **Linked project, Supabase CLI:** do not run the base schema separately. Back up the database, inspect `supabase migration list`, then use `supabase db push` to apply pending migrations. If the remote schema or migration history is out of sync, stop and reconcile it before pushing.

   Migration files, in order:
   - `supabase/migrations/20261202010000_digital_campus_foundation.sql`
   - `supabase/migrations/20261202020000_self_service_student_signup.sql`
   - `supabase/migrations/20261202030000_verify_self_registered_student_profiles.sql`
   - `supabase/migrations/20261202040000_nacos_governance_and_content.sql`
   - `supabase/migrations/20261202050000_nacos_admin_learning_features.sql`
   - `supabase/migrations/20261202060000_academy_application_and_menu_visibility.sql`
   - `supabase/migrations/20261202070000_admission_gate_and_profile_admin.sql`
   - `supabase/migrations/20261202080000_community_and_student_services.sql`
   - `supabase/migrations/20261202090000_executive_council_and_21day_academy.sql`
   - `supabase/migrations/20261202100000_delegated_admin_tool_access.sql`
   - `supabase/migrations/20261202110000_google_drive_resource_links.sql`
   - `supabase/migrations/20261204040000_student_verification_and_governance.sql`

   Review the SQL and use a new or authorized project. Do not apply it to a production database without approval and a backup.
4. In **Authentication → URL Configuration**, set the Site URL to your final HTTPS website address and add its redirect pattern, for example `https://YOUR_SITE/*`. Keep email confirmation enabled. Configure an SMTP provider and signup abuse controls before inviting the wider student body.
5. Create the first administrator in **Authentication → Users** with a unique, strong password and confirm the email. Replace the placeholders in `supabase/bootstrap_super_admin.sql` with that account’s UUID, name and email, then run that script once in the SQL Editor. Do not use a shared default administrator password.
6. Deploy the invitation and administrator password-reset functions:

   ```powershell
   supabase login
   supabase functions deploy invite-portal-user --project-ref YOUR_PROJECT_REF
   supabase functions deploy send-password-reset --project-ref YOUR_PROJECT_REF
   supabase secrets set --project-ref YOUR_PROJECT_REF SITE_URL=https://YOUR_SITE PORTAL_ORIGIN=https://YOUR_SITE
   ```

   Supabase supplies the project URL and service-role key to Edge Functions. The password-reset service sends a recovery link to the user’s confirmed email; it never reveals or sets a user’s password. Do not copy the service-role key into the website.
7. Sign in as the bootstrapped Super Admin and verify the admin workflows. Assign the appropriate NACOS executive and Academy director roles. The Super Admin manages office positions and capabilities, can review audit logs, request user password-reset emails, manage course publication, and control which menus appear for all accounts. Student and external learner accounts must submit an Academy application and receive an authorized approval before accessing courses.
8. Configure Supabase Storage for executive portraits using the `nacos-executive-photos` bucket created by the governance migration. Test photo upload and public directory display.

Admission numbers use `YY + five-digit department code + three-digit serial`, for example `2512106001` (Software Engineering). Department codes are `12101` Computer Science, `12106` Software Engineering, and `12107` Cybersecurity. Student self-signups must provide a number in this format, and existing student accounts without one are prompted before entering the portal. Invited external Academy learners and administrative accounts do not use NACOS admission numbers. **This checks format only, not identity against UDUS records**; a number can be guessed or mistyped. Never treat a format-valid admission number as proof of identity. An authorized administrator can correct profile details and suspend/reactivate accounts; suspension preserves records, and email changes remain managed in Supabase Auth. October cohort promotions remain an authorized review operation and are not automatic.

## Deploy and update with Cloudflare Pages

This project is a static HTML/CSS/JavaScript site. `npm run build` creates `dist/`; the build script copies only the website assets there, not migrations, tests or project documentation. `server.mjs` is only for local development.

For a Git-connected Cloudflare Pages project, configure the repository root as the root directory, **Build command** `npm test && npm run build`, and **Build output directory** `dist`. Use Node.js 20 or later (set `NODE_VERSION` to `22` in the Pages build environment if needed).

To publish an update:

1. Run `npm test` locally and check that `js/config.js` contains only the Supabase URL and public anon/publishable key. Never put a service-role key in the site.
2. Keep `supabase/bootstrap_super_admin.sql` out of GitHub. It contains administrator identity details and is excluded by `.gitignore`; do not force-add it. Check the repository for previously committed copies and remove them from GitHub if found. Review other files for private data before pushing.
3. Push your changes to the GitHub production branch connected to Cloudflare Pages. Cloudflare will run the configured test/build command and publish `dist/`; check **Workers & Pages → your project → Deployments** and confirm the latest production deployment succeeded.
4. Open the production `pages.dev` URL or your custom domain and test the home page, sign-in redirect and an important portal workflow.

The Cloudflare website deployment does **not** apply Supabase migrations or deploy Edge Functions. Apply database migrations and deploy/update Edge Functions separately when those files change. Keep Supabase Authentication redirect URLs and the `SITE_URL`/`PORTAL_ORIGIN` Edge Function secrets aligned with the actual production domain. Git-connected Pages deploys on pushes to the production branch; Cloudflare does not allow converting that project to Direct Upload later.

## Active workflows and boundaries

- Super Admin controls executive positions, class appointments, user roles, account access, homepage content and audit viewing.
- Administrators can request password recovery for a user, but cannot view or choose that user’s password.
- Class representatives can publish their class invite URL. Database row-level security limits access to the matching department, level and session, plus NACOS executives and Super Admins.
- Student and external learner accounts submit Academy application details for review by the Academy director or an authorized administrator. Approval is required before course access; denied applicants can update and resubmit.
- Students can submit a one-click Academy application using their saved profile details. Super Admins can grant multiple trusted users access to specific supported tools (Academy applications/courses, learner invitations, promotions, homepage editing, and class representative appointments); grants and removals are recorded in the audit log. Super Admin invitations, account management, audit logs, and global menu visibility remain restricted to Super Admins.
- Super Admins can hide or show portal menus for every account. The Resource Centre, NACOS Archive, notifications, CBT, listed community services and listed student services have workflows after migrations 7 and 8 are applied. Other services remain hidden unless implemented; showing a menu never activates a missing backend.
- New Resource Centre entries use Google Drive, Docs, Sheets, Slides or Forms share links. Portal visibility controls who sees a link in the portal; document access itself must be configured in Google Drive. Previously uploaded private files remain supported. PDF question generation continues to use previously uploaded PDFs, extracts selectable text locally in the browser and creates editable drafts with a free template-based method; it does not use AI. Scanned PDFs require OCR. A Super Admin must review every generated question and publish the assessment. Correct answers stay in a separate table that students cannot read; timed attempts are graded by a database function.
- Forum access and student submissions require an active Student account with a format-valid admission number. Calendar, competition and career entries are published by Super Admins. Complaints are private to the submitter and Super Admins; marketplace entries have no payment processing or in-app messaging.
- Timetables and academic forecasts are personal planning aids. The forecast calculator uses values entered by the learner and is not an official grade report. Admission identities are established through the official student roster and 7-day pending verification workflow, not through a membership card.
- Leaderboard participation is opt-in and displays only a learner’s name and completed Academy lesson count. Turning opt-in off removes the learner from results.
- The Executive Council migration seeds 16 ordered offices with duties. Per-office grants are limited to existing capabilities; the Software and Academic Affairs director offices use the existing `academy.courses.manage` and `academy.enrollments.review` permission keys. Audit-log access, password-reset delegation, finance, welfare and other office-specific permissions are not granted by this seed because the current portal does not implement those authorization workflows.
- Every built-in Academy course is a 24-module, three-week track with eight modules per week and 24 hours of module study estimates, plus three weekly checkpoints. Lessons include objectives, detailed instruction, local practical labs and four scenario-based knowledge-check questions per module. Learners need 70% to record a module or pass a weekly checkpoint; each checkpoint unlocks the following week.
- Academy Directors can create authored courses with 21–30 modules (7–10 per week), totaling 21–30 estimated module-study hours. Publishing requires week and study-time metadata, 3–4 objectives, long-form lesson content, a 30–45 minute lab, key takeaways and at least three complete knowledge-check questions per module. Weekly checkpoints require 70% to progress.
- Class attendance and polls are not included. Services not yet implemented remain inactive even when their menus are shown.
- The Academy’s client-side scores and progress are learning aids, not secure formal examinations or a basis for certificates or official records.
- The browser app has a Supabase URL and public key configured in `js/config.js`. Local tests and static builds do not verify the live project’s schema, migrations, Authentication redirects, RLS, Storage policies, email delivery or Edge Functions. Verify those in the authorized Supabase project before collecting real student information.

