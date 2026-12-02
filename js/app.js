import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { LESSONS, TRACKS } from './data/courses.js';
import { isPortalFeatureVisible, PORTAL_FEATURES, PORTAL_ROLES } from './data/portal.js';
import { PUBLIC_PAGES } from './data/publicSite.js';

const app = document.querySelector('#app');
const quizResults = new Map();
let supabase = null;
let backendProblem = '';
let backendPromise;
let activeCourseCategory = 'all';
let portalMenuVisibility = new Map();

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

const pageUrl = (page, values = {}) => {
  const url = new URL(location.href);
  url.search = '';
  url.searchParams.set('page', page);
  for (const [key, value] of Object.entries(values)) url.searchParams.set(key, String(value));
  url.hash = '';
  return `${url.pathname}${url.search}`;
};

const link = (page, label, className = '', values = {}) =>
  `<a class="${className}" data-route href="${pageUrl(page, values)}">${label}</a>`;

const button = (action, label, className = 'button', attrs = '') =>
  `<button class="${className}" type="button" data-action="${escapeHtml(action)}" ${attrs}>${label}</button>`;

const currentRoute = () => {
  const params = new URLSearchParams(location.search);
  return {
    page: params.get('page') || 'home',
    params,
  };
};

function filterCourses() {
  const query = document.querySelector('#course-search')?.value.trim().toLowerCase() || '';
  document.querySelectorAll('[data-course]').forEach((item) => {
    const matchesCategory = activeCourseCategory === 'all' || item.dataset.category === activeCourseCategory;
    item.hidden = !matchesCategory || !item.dataset.course.includes(query);
  });
}

async function initializeBackend() {
  if (backendPromise) return backendPromise;
  backendPromise = (async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      backendProblem = 'Supabase is not configured. Public pages work, but sign-in and saved progress are unavailable.';
      return;
    }
    try {
      const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.49.1');
      supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { error } = await supabase.auth.getSession();
      if (error) throw error;
    } catch (error) {
      backendProblem = `Supabase could not be initialized: ${error instanceof Error ? error.message : 'Unknown error'}`;
    }
  })();
  return backendPromise;
}

function publicHeader() {
  const navigation = [
    ['about', 'About'], ['departments', 'Departments'], ['events', 'Events'],
    ['announcements', 'Announcements'], ['resources', 'Resources'], ['executives', 'Leadership'],
  ];
  return `
    <header class="site-header">
      <div class="header-row">
        ${link('home', '<img class="brand-logo" src="./public/nacos-logo.png" alt=""><span><span class="brand-name">NACOS <span>UDUS</span></span><span class="brand-subtitle">Digital Campus</span></span>', 'brand')}
        <nav class="top-links" aria-label="Main navigation">
          ${navigation.map(([page, label]) => link(page, label)).join('')}
        </nav>
        <div class="header-actions">${link('login', 'Student sign in', 'button gold')}</div>
      </div>
      <details class="mobile-nav">
        <summary>Explore the campus</summary>
        <nav class="mobile-nav-links" aria-label="Mobile navigation">
          ${[...navigation, ['contact', 'Contact']].map(([page, label]) => link(page, label)).join('')}
        </nav>
      </details>
    </header>`;
}

function publicFooter() {
  return `<footer class="public-footer container">
    <strong>NACOS UDUS Digital Campus</strong>
    <p>For NACOS UDUS learning and student services. Official academic records remain managed through authorized university channels.</p>
    <nav aria-label="Footer navigation">
      ${[['announcements', 'Announcements'], ['events', 'Events'], ['resources', 'Resources'], ['contact', 'Contact']].map(([page, label]) => link(page, label)).join('')}
    </nav>
  </footer>`;
}

async function homePage() {
  const cards = [
    ['N', 'NACOS Academy', 'Structured computing courses with practice modules and checkpoints.'],
    ['S', 'Student services', 'Verified student accounts and cohort-restricted class group links.'],
    ['C', 'NACOS leadership', 'View executive offices and verified office holders.'],
    ['P', 'Privacy by design', 'Private student information should only be available to authorized users.'],
  ];
  let homepage = null;
  let homepageError = '';
  await initializeBackend();
  if (supabase) {
    const { data, error } = await supabase.from('portal_content')
      .select('title, subtitle, body, publish_at')
      .eq('content_type', 'page')
      .eq('slug', 'home')
      .eq('status', 'published')
      .maybeSingle();
    if (error) homepageError = error.message;
    else if (!data?.publish_at || Date.parse(data.publish_at) <= Date.now()) homepage = data;
  }
  const heroTitle = homepage?.title || 'NACOS UDUS Digital Campus';
  const heroSubtitle = homepage?.subtitle || 'A mobile-friendly home for computing courses, student resources and association services at Usmanu Danfodiyo University, Sokoto.';
  const heroBody = homepage?.body || 'Explore NACOS UDUS technology learning, student resources and association services.';
  return `
    ${publicHeader()}
    <main>
      <section class="hero">
        <div class="container hero-content">
          <span class="badge">NACOS UDUS student portal</span>
          <h1>${escapeHtml(heroTitle)}</h1>
          <p>${escapeHtml(heroSubtitle)}</p>
          <p>${escapeHtml(heroBody)}</p>
          <div class="hero-actions">${link('login', 'Student sign in', 'button gold')}${link('about', 'About NACOS Digital Campus', 'button secondary')}</div>
          ${homepageError ? `<p class="form-error" role="status">Published homepage content could not be loaded: ${escapeHtml(homepageError)}</p>` : ''}
        </div>
      </section>
      <section class="section container">
        <div class="section-heading"><p class="eyebrow">One connected workspace</p><h2>Learning and campus life, together</h2></div>
        <div class="grid four">${cards.map(([icon, title, description]) => `<article class="card"><span class="tile-icon">${icon}</span><h3>${title}</h3><p>${description}</p></article>`).join('')}</div>
      </section>
      <section class="section container">
        <div class="section-heading"><p class="eyebrow">Department communities</p><h2>Built for computing students</h2></div>
        <div class="grid three">
          ${[
            ['12101', 'Computer Science', 'Programming, algorithms, databases, data and computing systems.'],
            ['12106', 'Software Engineering', 'Software design, application development, testing and delivery.'],
            ['12107', 'Cybersecurity', 'Networks, security awareness, defensive practice and digital forensics.'],
          ].map(([code, name, description]) => `<article class="card"><span class="department-code">DEPARTMENT CODE ${code}</span><h3>${name}</h3><p>${description}</p></article>`).join('')}
        </div>
        ${link('departments', 'Explore departments →', 'back-link')}
      </section>
    </main>
    ${publicFooter()}`;
}

async function executiveDirectoryPage() {
  const page = PUBLIC_PAGES.executives;
  await initializeBackend();
  if (!supabase) return publicContentPage('executives');

  const { data: executives, error } = await supabase.from('public_executive_directory')
    .select('id, title, holder_full_name, photo_path')
    .order('display_order')
    .order('title');
  if (error) {
    return `${publicHeader()}<main class="page container"><p class="eyebrow">${escapeHtml(page.label)}</p><h1 class="page-title">${escapeHtml(page.title)}</h1><p class="form-error" role="alert">The approved leadership directory could not be loaded: ${escapeHtml(error.message)}</p></main>${publicFooter()}`;
  }
  const cards = (executives ?? []).map((executive) => {
    const photo = executive.photo_path
      ? supabase.storage.from('nacos-executive-photos').getPublicUrl(executive.photo_path).data.publicUrl
      : '';
    return `<article class="card executive-card">
      ${photo ? `<img class="executive-photo" src="${escapeHtml(photo)}" alt="Photo of ${escapeHtml(executive.holder_full_name)}" loading="lazy">` : '<div class="executive-photo executive-photo-empty" aria-hidden="true">NACOS</div>'}
      <h2>${escapeHtml(executive.holder_full_name)}</h2><p class="executive-rank">${escapeHtml(executive.title)}</p>
    </article>`;
  }).join('');
  return `${publicHeader()}<main class="page container">
    <p class="eyebrow">${escapeHtml(page.label)}</p><h1 class="page-title">${escapeHtml(page.title)}</h1>
    <p class="intro">${escapeHtml(page.intro)}</p>
    <div class="grid three">${cards || '<article class="card"><h2>No executive profiles published</h2><p>Verified leadership details will appear here after the Super Admin adds them.</p></article>'}</div>
    ${link('login', 'Student sign in', 'button')}
  </main>${publicFooter()}`;
}

function publicContentPage(page) {
  const content = PUBLIC_PAGES[page];
  if (!content) return notFoundPage();
  return `${publicHeader()}<main class="page container">
    <p class="eyebrow">${escapeHtml(content.label)}</p>
    <h1 class="page-title">${escapeHtml(content.title)}</h1>
    <p class="intro">${escapeHtml(content.intro)}</p>
    <div class="grid">${content.sections.map((section) => `<article class="card"><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.body)}</p></article>`).join('')}</div>
    <div class="notice">Public information is published by authorized NACOS UDUS officers.</div>
    ${link('login', 'Student sign in', 'button')}
  </main>${publicFooter()}`;
}

function notFoundPage() {
  return `${publicHeader()}<main class="page container"><span class="badge muted-badge">404</span><h1 class="page-title">Page not found</h1><p class="intro">That page is not available in the NACOS UDUS portal.</p>${link('home', 'Return home', 'button')}</main>${publicFooter()}`;
}

function backendNotice() {
  return backendProblem ? `<p class="form-error" role="status">${escapeHtml(backendProblem)}</p>` : '';
}

function loginPage(mode = 'signin') {
  const reset = mode === 'reset';
  const signup = mode === 'signup';
  return `${publicHeader()}<main class="auth-wrap"><section class="card auth-card">
    <div class="auth-brand"><img class="brand-logo" src="./public/nacos-logo.png" alt=""><span>NACOS UDUS</span></div>
    <h1>${reset ? 'Reset password' : signup ? 'Create a student account' : 'Student portal sign in'}</h1>
    <p class="intro">${reset
      ? 'Enter the email linked to your portal account.'
      : signup
        ? 'Register for a student learning account. Verify your email if your Supabase project requires it.'
        : 'Sign in to your NACOS UDUS portal account.'}</p>
    ${backendNotice()}
    <form class="form" data-form="${reset ? 'password-reset-request' : signup ? 'signup' : 'login'}">
      ${signup ? '<label>Full name<input class="form-control" name="fullName" type="text" autocomplete="name" minlength="2" maxlength="120" required></label>' : ''}
      <label>Email address<input class="form-control" name="email" type="email" autocomplete="email" required></label>
      ${reset ? '' : `<label>Password<input class="form-control" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="${signup ? '12' : '1'}" required></label>`}
      ${signup ? '<label>Confirm password<input class="form-control" name="confirmation" type="password" autocomplete="new-password" minlength="12" required></label>' : ''}
      <div data-form-message></div>
      <button class="button" type="submit">${reset ? 'Send reset instructions' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    ${reset ? link('login', 'Return to sign in', 'back-link') : signup
      ? link('login', 'Already registered? Sign in', 'back-link')
      : `${button('toggle-reset', 'Forgot your password?', 'back-link')} ${link('login', 'Create an account', 'back-link', { mode: 'signup' })}`}
    <p class="form-hint">${signup
      ? 'Self-registration creates a Student learning account but does not verify admission or create an official academic record. Use an email account you control and never reuse another service’s password.'
      : 'Never share your password. Student accounts can apply for Academy access; a director must approve the application. Admission records and privileged roles require separate verification.'}</p>
  </section></main>${publicFooter()}`;
}

function resetPasswordPage() {
  return `${publicHeader()}<main class="auth-wrap"><section class="card auth-card">
    <div class="auth-brand"><img class="brand-logo" src="./public/nacos-logo.png" alt=""><span>NACOS UDUS</span></div><h1>Choose a new password</h1>
    <p class="intro">Use at least 12 characters. Avoid reusing a password from another service.</p>
    ${backendNotice()}
    <form class="form" data-form="password-update">
      <label>New password<input class="form-control" name="password" type="password" autocomplete="new-password" minlength="12" required></label>
      <label>Confirm password<input class="form-control" name="confirmation" type="password" autocomplete="new-password" minlength="12" required></label>
      <div data-form-message></div>
      <button class="button" type="submit">Update password</button>
    </form>
    ${link('login', 'Back to sign in', 'back-link')}
  </section></main>${publicFooter()}`;
}

async function loadPortalSession() {
  await initializeBackend();
  if (!supabase) throw new Error(backendProblem || 'Supabase is not configured.');
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  if (!authData.user) return null;

  const [profileResult, rolesResult, executiveResult] = await Promise.all([
    supabase.from('profiles')
      .select('id, full_name, admission_number, department, entry_year, current_level, academic_session, account_status, academy_approved')
      .eq('id', authData.user.id).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', authData.user.id),
    supabase.from('executive_positions')
      .select('can_manage_homepage, can_invite_academy_learners, can_appoint_class_reps')
      .eq('holder_user_id', authData.user.id).eq('is_active', true),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (rolesResult.error) throw rolesResult.error;
  if (executiveResult.error) throw executiveResult.error;
  if (!profileResult.data) throw new Error('Your account has no portal profile. Ask an authorized administrator to provision it.');
  if (profileResult.data.account_status !== 'active') throw new Error('Your portal account is not active. Contact an authorized administrator.');
  const assignedRoles = rolesResult.data.map((item) => item.role);
  const executivePositions = executiveResult.data ?? [];
  const executiveRole = ['Super Admin', 'NACOS Executive', 'Software Director', 'Assistant Software Director']
    .find((candidate) => assignedRoles.includes(candidate));
  const role = executiveRole
    || (executivePositions.length ? 'NACOS Executive' : null)
    || (assignedRoles.includes('Class Representative') ? 'Class Representative' : null)
    || (assignedRoles.includes('Student') ? 'Student' : null);
  if (!role) throw new Error('Your portal role has not been assigned.');
  return {
    user: authData.user,
    profile: profileResult.data,
    role,
    roles: assignedRoles,
    capabilities: {
      manageHomepage: assignedRoles.includes('Super Admin') || executivePositions.some((position) => position.can_manage_homepage),
      inviteAcademyLearners: ['Super Admin', 'Software Director', 'Assistant Software Director'].some((assignedRole) => assignedRoles.includes(assignedRole))
        || executivePositions.some((position) => position.can_invite_academy_learners),
      appointClassReps: assignedRoles.includes('Super Admin')
        || executivePositions.some((position) => position.can_appoint_class_reps),
    },
  };
}

function hasFeatureAccess(feature, session) {
  const role = typeof session === 'string' ? session : session.role;
  if (role === 'Super Admin') return true;
  const roleAccess = feature.roles.includes(role)
    || (typeof session !== 'string' && session.roles.some((assignedRole) => feature.roles.includes(assignedRole)));
  if (!roleAccess) return false;
  if (feature.slug === 'content-management') return Boolean(session.capabilities?.manageHomepage);
  if (feature.slug === 'academy-invitations') return Boolean(session.capabilities?.inviteAcademyLearners);
  if (feature.slug === 'class-representatives') return Boolean(session.capabilities?.appointClassReps);
  return true;
}

function hasAnyRole(session, roles) {
  return roles.some((role) => session.roles.includes(role));
}

function isPortalMenuVisible(feature, session) {
  if (feature.slug === 'portal-menu-settings') return hasAnyRole(session, ['Super Admin']);
  return isPortalFeatureVisible(feature, portalMenuVisibility);
}

async function loadPortalMenuVisibility() {
  const { data, error } = await supabase.from('portal_feature_settings').select('feature_slug, is_visible');
  if (error) throw error;
  portalMenuVisibility = new Map((data ?? []).map((item) => [item.feature_slug, item.is_visible]));
}

function portalNav(session, activePage) {
  const features = PORTAL_FEATURES.filter((feature) =>
    hasFeatureAccess(feature, session)
    && isPortalMenuVisible(feature, session)
    && (feature.slug !== 'academy' || hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director']) || (session.roles.includes('Student') && session.profile.academy_approved)),
  );
  const groups = [...new Set(features.map((feature) => feature.group))];
  const featureLink = (feature) => {
    const page = feature.slug === 'academy' ? 'academy' : 'feature';
    const href = pageUrl(page, page === 'feature' ? { slug: feature.slug } : {});
    const current = page === activePage || (activePage === 'feature' && feature.slug === new URLSearchParams(location.search).get('slug'));
    const status = feature.status === 'planned' ? '<span class="nav-status">In development</span>' : '';
    return `<a class="portal-nav-link" data-route href="${href}" ${current ? 'aria-current="page"' : ''}>${escapeHtml(feature.title)}${status}</a>`;
  };
  return `<button class="sidebar-scrim" type="button" data-action="close-sidebar" aria-label="Close navigation"></button>
    <aside class="card portal-sidebar" id="portal-sidebar">
      <div class="sidebar-heading"><strong>Campus menu</strong>${button('close-sidebar', 'Close', 'button secondary sidebar-close')}</div>
      <nav aria-label="Portal navigation">
        <a class="portal-nav-link" data-route href="${pageUrl('portal')}" ${activePage === 'portal' ? 'aria-current="page"' : ''}>Overview</a>
        <a class="portal-nav-link" data-route href="${pageUrl('profile')}" ${activePage === 'profile' ? 'aria-current="page"' : ''}>My profile</a>
        ${groups.map((group) => `<section class="nav-group"><h2>${escapeHtml(group)}</h2>${features.filter((feature) => feature.group === group).map(featureLink).join('')}</section>`).join('')}
      </nav>
    </aside>`;
}

function portalLayout(session, activePage, body) {
  const profile = session.profile;
  return `<header class="site-header">
    <div class="header-row">
      ${link('portal', '<img class="brand-logo" src="./public/nacos-logo.png" alt=""><span><span class="brand-name">NACOS <span>UDUS</span></span><span class="brand-subtitle">Student Digital Campus</span></span>', 'brand')}
      <div class="header-actions">${button('toggle-sidebar', 'Menu', 'button secondary menu-toggle', 'aria-controls="portal-sidebar" aria-expanded="false"')}<span class="meta user-name">${escapeHtml(profile.full_name)} · ${escapeHtml(session.role)}</span>${button('sign-out', 'Sign out', 'button secondary')}</div>
    </div>
  </header>
  <main class="page container"><div class="portal-layout">${portalNav(session, activePage)}<section class="portal-content">${body}<div class="action-message" data-action-message aria-live="polite"></div></section></div></main>`;
}

function academyApplicationForm(session, details = {}) {
  const profile = session.profile;
  const departments = ['Computer Science', 'Software Engineering', 'Cybersecurity', 'External learner'];
  const levels = ['100', '200', '300', '400', '500', 'External learner', 'Not applicable'];
  const applicantType = details.applicantType || (profile.admission_number ? 'nacos-student' : 'external-learner');
  return `<section class="card admin-section">
    <h2>Apply for Academy access</h2>
    <p class="intro">Complete the application below. The NACOS Academy director or an authorized administrator must approve it before you can open courses.</p>
    <form class="form" data-form="request-academy-access">
      <label>Full name<input class="form-control" name="fullName" minlength="2" maxlength="120" value="${escapeHtml(details.fullName || profile.full_name)}" required></label>
      <label>Account email<input class="form-control" name="email" type="email" value="${escapeHtml(session.user.email || details.email || '')}" readonly required></label>
      <label>Applicant type<select class="form-control" name="applicantType" required>
        <option value="nacos-student" ${applicantType === 'nacos-student' ? 'selected' : ''}>NACOS student</option>
        <option value="external-learner" ${applicantType === 'external-learner' ? 'selected' : ''}>External Academy learner</option>
      </select></label>
      <label>Department<select class="form-control" name="department" required><option value="">Select department</option>
        ${departments.map((department) => `<option value="${escapeHtml(department)}" ${(details.department || profile.department) === department ? 'selected' : ''}>${escapeHtml(department)}</option>`).join('')}
      </select></label>
      <label>Admission number (if applicable)<input class="form-control" name="admissionNumber" inputmode="numeric" pattern="[0-9]{10}" maxlength="10" value="${escapeHtml(details.admissionNumber || profile.admission_number || '')}" placeholder="10-digit number; leave blank if external"></label>
      <label>Current level<select class="form-control" name="currentLevel" required><option value="">Select level</option>
        ${levels.map((level) => `<option value="${escapeHtml(level)}" ${(details.currentLevel || profile.current_level) === level ? 'selected' : ''}>${escapeHtml(level)}</option>`).join('')}
      </select></label>
      <label>Academic session<input class="form-control" name="academicSession" maxlength="20" value="${escapeHtml(details.academicSession || profile.academic_session || '')}" placeholder="For example, 2026/2027"></label>
      <label>Why do you want to join the Academy?<textarea class="form-control" name="statement" minlength="20" maxlength="1000" rows="4" required>${escapeHtml(details.statement || '')}</textarea></label>
      <p class="form-hint">Only provide information relevant to this application. Never enter your password or upload sensitive identity documents here.</p>
      <div data-form-message></div><button class="button" type="submit">Submit Academy application</button>
    </form>
  </section>`;
}

async function portalDashboard(session) {
  const profile = session.profile;
  let progressCount = 'Not available';
  let progressError = '';
  const progress = await supabase.from('progress').select('lesson_slug', { count: 'exact', head: true }).eq('user_id', profile.id);
  if (progress.error) progressError = 'Academy progress could not be loaded.';
  else progressCount = `${progress.count ?? 0} lesson records`;

  let requestState = 'none';
  let applicationDetails = {};
  const isStudent = session.roles.includes('Student');
  if (isStudent && !profile.academy_approved) {
    const request = await supabase.from('academy_enrollments').select('status, application_details')
      .eq('user_id', profile.id).eq('track_slug', 'academy-access').maybeSingle();
    if (request.error) requestState = 'error';
    else if (request.data) {
      requestState = request.data.status;
      applicationDetails = request.data.application_details || {};
    }
  }

  let modules = LESSONS.filter((lesson) => lesson.kind !== 'checkpoint').length;
  let courseCount = TRACKS.length;
  const authoredCoursesResult = await supabase.from('academy_author_courses')
    .select('modules')
    .eq('status', 'published');
  if (authoredCoursesResult.error) progressError = 'Academy course totals could not be loaded.';
  else {
    const authoredCourses = authoredCoursesResult.data ?? [];
    courseCount += authoredCourses.length;
    modules += authoredCourses.reduce((total, course) => total + course.modules.length, 0);
  }
  const features = PORTAL_FEATURES.filter((feature) =>
    hasFeatureAccess(feature, session) && isPortalMenuVisible(feature, session));
  const requestPanel = isStudent && !profile.academy_approved
    ? requestState === 'pending'
      ? '<div class="notice"><strong>Your Academy application is pending review.</strong><p>The NACOS Academy director or an authorized administrator will review your details.</p></div>'
      : requestState === 'denied' || requestState === 'revoked'
        ? `<div class="notice"><strong>Your previous Academy application was not approved.</strong><p>You can update your details and submit it again.</p></div>${academyApplicationForm(session, applicationDetails)}`
        : requestState === 'error'
          ? '<div class="notice">Academy application status could not be loaded. Please try again later.</div>'
          : requestState === 'approved'
            ? '<div class="notice">Your application is approved. If Academy access is still unavailable, contact the Academy director.</div>'
            : academyApplicationForm(session)
    : '';

  const cards = features.filter((feature) =>
    feature.slug !== 'academy' || hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director']) || (isStudent && profile.academy_approved),
  )
    .map((feature) => {
      const target = feature.slug === 'academy' ? pageUrl('academy') : pageUrl('feature', { slug: feature.slug });
      return `<a class="card feature-card" data-route href="${target}">
        <span class="tile-icon">${escapeHtml(feature.title.slice(0, 1))}</span>
        ${feature.status === 'planned' ? '<span class="badge muted-badge">In development</span>' : ''}
        <h3>${escapeHtml(feature.title)}</h3><p>${escapeHtml(feature.description)}</p>
        <span class="meta">${feature.status === 'available' ? 'Open service →' : 'View status →'}</span>
      </a>`;
    }).join('');

  return portalLayout(session, 'portal', `
    <section class="portal-banner">
      <p class="eyebrow">${profile.department && profile.entry_year ? `${escapeHtml(profile.department)} · ${escapeHtml(profile.entry_year)} intake` : `${escapeHtml(session.role)} account`}</p>
      <h1>Welcome, ${escapeHtml(profile.full_name)}</h1>
      <p>Find learning, academic resources and student services from one place.</p>
      <span class="role-chip">${escapeHtml(session.role)} access</span>
    </section>
    <div class="grid four" style="margin-top:16px">
      <article class="card stat-card"><span class="stat-label">Admission number</span><span class="stat-value">${escapeHtml(profile.admission_number || 'Not applicable')}</span><span class="stat-note">${profile.admission_number ? 'Original intake identity' : 'No student admission record'}</span></article>
      <article class="card stat-card"><span class="stat-label">Current level</span><span class="stat-value">${escapeHtml(profile.current_level || 'Not recorded')}</span><span class="stat-note">${escapeHtml(profile.academic_session || 'Academic session not recorded')}</span></article>
      <article class="card stat-card"><span class="stat-label">Academy progress</span><span class="stat-value">${escapeHtml(progressCount)}</span><span class="stat-note">${modules} modules across ${courseCount} courses</span></article>
      <article class="card stat-card"><span class="stat-label">Portal status</span><span class="stat-value">Account active</span><span class="stat-note">Role-controlled services</span></article>
    </div>
    ${progressError ? `<p class="form-error" role="status">${progressError}</p>` : ''}
    ${requestPanel}
    <div class="section-heading" style="margin-top:34px"><p class="eyebrow">Your workspace</p><h2>Campus services</h2></div>
    <div class="grid three">${cards}<a class="card feature-card" data-route href="${pageUrl('profile')}"><span class="tile-icon">P</span><h3>My profile</h3><p>Review your portal identity and assigned role.</p><span class="meta">Open profile →</span></a></div>
  `);
}

function profilePage(session) {
  const profile = session.profile;
  const student = session.roles.includes('Student');
  const fields = [
    ['Full name', profile.full_name],
    ['Admission number', profile.admission_number || 'Not applicable'],
    ['Department', profile.department || 'Not applicable'],
    ['Original intake year', profile.entry_year || 'Not applicable'],
    ['Current level', profile.current_level || 'Not recorded'],
    ['Academic session', profile.academic_session || 'Not recorded'],
    ['Portal role', session.role],
    ['Account status', profile.account_status],
  ];
  return portalLayout(session, 'profile', `
    ${link('portal', '← Campus overview', 'back-link')}
    <section class="card">
      <p class="eyebrow">${student ? 'Student identity' : 'Account identity'}</p><h1 class="page-title">My profile</h1>
      <p class="intro">${student ? 'Admission and intake details are identity records and cannot be changed from the portal.' : 'Administrative accounts do not require a student admission number or department.'}</p>
      <dl>${fields.map(([label, value]) => `<div class="split" style="padding:14px 0;border-top:1px solid #edf0f4"><dt class="meta">${escapeHtml(label)}</dt><dd style="margin:0;color:var(--navy);font-size:14px;font-weight:750">${escapeHtml(value)}</dd></div>`).join('')}</dl>
      <div class="notice">Academic identity and official record changes require verification through authorized NACOS and university channels.</div>
    </section>
  `);
}

function studentProvisioningPage(session) {
  if (session.role !== 'Super Admin') return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Your role cannot provision student accounts.</p></div>');
  return portalLayout(session, 'feature', `
    <section class="card">
      <p class="eyebrow">Administrator workflow</p><h1 class="page-title">Provision a student</h1>
      <p class="intro">The Auth account must have a confirmed email. Admission numbers use YY + the five-digit department code + a three-digit serial number; for example, 2512106001 is Software Engineering, serial 001.</p>
      <p class="form-hint">Each number remains tied to the original intake year when the cohort is reviewed for promotion after September, in October.</p>
      <form class="form" data-form="provision-student">
        <label>Auth user ID<input class="form-control" name="userId" autocomplete="off" placeholder="UUID from the invited account" required></label>
        <label>Student full name<input class="form-control" name="fullName" minlength="2" maxlength="120" required></label>
        <div class="grid two">
          <label>Intake year<input class="form-control" name="year" type="number" min="2023" max="2099" value="${new Date().getFullYear()}" required></label>
          <label>Department<select class="form-control" name="department"><option value="12101">Computer Science</option><option value="12106">Software Engineering</option><option value="12107">Cybersecurity</option></select></label>
        </div>
        <label><span><input name="verified" type="checkbox" required> I verified this invitation and the student's department and intake details through an authorized process.</span></label>
        <div data-form-message></div><button class="button" type="submit">Create student profile</button>
      </form>
    </section>
  `);
}

function studentPromotionsPage(session) {
  if (session.role !== 'Super Admin') {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Only a Super Admin may apply cohort promotions.</p></div>');
  }
  const year = new Date().getFullYear();
  return portalLayout(session, 'feature', `
    <section class="card">
      <p class="eyebrow">Annual academic progression</p><h1 class="page-title">October class promotions</h1>
      <p class="intro">The academic section closes in September. After reviewing the official cohort results, the Super Admin applies the next-level promotion in October. Each promotion is recorded in the student history; admission numbers remain tied to the original intake year.</p>
      <form class="form" data-form="promote-student-cohort">
        <div class="grid two">
          <label>Department<select class="form-control" name="department" required><option value="Computer Science">Computer Science</option><option value="Software Engineering">Software Engineering</option><option value="Cybersecurity">Cybersecurity</option></select></label>
          <label>Current level<select class="form-control" name="currentLevel" required><option value="100">100</option><option value="200">200</option><option value="300">300</option><option value="400">400</option></select></label>
          <label>Current academic session<input class="form-control" name="currentSession" placeholder="${year - 1}/${year}" minlength="4" maxlength="20" required></label>
          <label>Next academic session<input class="form-control" name="nextSession" placeholder="${year}/${year + 1}" minlength="4" maxlength="20" required></label>
        </div>
        <label>Official review reason<input class="form-control" name="reason" minlength="8" maxlength="240" required placeholder="Results approved for promotion after September close"></label>
        <label><span><input name="verified" type="checkbox" required> I reviewed the official results and am authorized to promote this cohort.</span></label>
        <div data-form-message></div><button class="button" type="submit">Review and promote cohort</button>
      </form>
    </section>
  `);
}

async function userManagementPage(session) {
  if (session.role !== 'Super Admin') return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1></div>');
  const [profilesResult, rolesResult] = await Promise.all([
    supabase.from('profiles')
      .select('id, full_name, admission_number, department, entry_year, account_status')
      .order('full_name'),
    supabase.from('user_roles').select('user_id, role').order('created_at'),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (rolesResult.error) throw rolesResult.error;

  const profiles = profilesResult.data ?? [];
  const roles = rolesResult.data ?? [];
  const rolesByUser = new Map();
  for (const assignment of roles) {
    const assigned = rolesByUser.get(assignment.user_id) ?? [];
    assigned.push(assignment.role);
    rolesByUser.set(assignment.user_id, assigned);
  }
  const accountRows = profiles.map((profile) => {
    const assignedRoles = rolesByUser.get(profile.id) ?? [];
    const roleControls = assignedRoles.map((role) => `<span class="role-assignment">
      ${escapeHtml(role)}
      <button class="text-button" type="button" data-action="remove-role" data-user-id="${escapeHtml(profile.id)}" data-role="${escapeHtml(role)}" aria-label="Remove ${escapeHtml(role)} from ${escapeHtml(profile.full_name)}">Remove</button>
    </span>`).join('');
    const nextStatus = profile.account_status === 'active' ? 'suspended' : 'active';
    const statusControl = profile.id === session.user.id
      ? '<span class="meta">Current account</span>'
      : button('change-account-status', profile.account_status === 'active' ? 'Suspend account' : 'Activate account', 'button secondary compact-button', `data-user-id="${escapeHtml(profile.id)}" data-next-status="${nextStatus}"`);
    const resetControl = button('send-password-reset', 'Email password reset', 'button secondary compact-button', `data-user-id="${escapeHtml(profile.id)}" data-user-name="${escapeHtml(profile.full_name)}"`);
    return `<tr>
      <td><strong>${escapeHtml(profile.full_name)}</strong><span class="table-subtext">${escapeHtml(profile.admission_number || 'No verified admission record')} · ${escapeHtml(profile.department || 'No department record')}</span><span class="table-subtext">Auth ID: <code>${escapeHtml(profile.id)}</code></span></td>
      <td>${roleControls || '<span class="meta">No role assigned</span>'}</td>
      <td><span class="status-chip ${profile.account_status === 'active' ? 'status-active' : 'status-warning'}">${escapeHtml(profile.account_status)}</span></td>
      <td><div class="account-actions">${statusControl}${resetControl}</div></td>
    </tr>`;
  }).join('');

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>User & role management</h1><p>${profiles.length} portal accounts · role changes are recorded by database audit triggers.</p></section>
    <section class="card admin-section"><h2>Invite another Super Admin</h2>
      <p class="intro">Only this Super Admin workflow can grant the Super Admin role. The new administrator receives an email invitation and must finish account setup.</p>
      <form class="form admin-form" data-form="invite-super-admin">
        <label>Full name<input class="form-control" name="fullName" minlength="2" maxlength="120" required></label>
        <label>Email address<input class="form-control" name="email" type="email" autocomplete="email" required></label>
        <div data-form-message></div><button class="button" type="submit">Invite Super Admin</button>
      </form>
    </section>
    <section class="card admin-section"><h2>Assign a portal role</h2>
      <p class="intro">Only assign roles after verifying the person and their responsibility. Never assign roles from signup metadata.</p>
      ${profiles.length ? `<form class="form admin-form" data-form="assign-role">
        <label>Account<select class="form-control" name="userId" required>${profiles.map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.full_name)} · ${escapeHtml(profile.id.slice(0, 8))}</option>`).join('')}</select></label>
        <label>Role<select class="form-control" name="role" required>${PORTAL_ROLES.map((role) => `<option value="${escapeHtml(role)}">${escapeHtml(role)}</option>`).join('')}</select></label>
        <label>Reason<input class="form-control" name="reason" minlength="8" maxlength="240" required placeholder="Required for the audit record"></label>
        <div data-form-message></div><button class="button" type="submit">Assign role</button>
      </form>` : '<p>No portal profiles exist yet.</p>'}
    </section>
    <section class="card admin-section"><h2>Portal accounts</h2>
      <p class="form-hint">Password reset sends a one-time email link to the account’s confirmed email address. Administrators never see or set the user’s password.</p>
      <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Profile</th><th>Assigned roles</th><th>Status</th><th>Account actions</th></tr></thead><tbody>${accountRows || '<tr><td colspan="4">No accounts found.</td></tr>'}</tbody></table></div>
    </section>
  `);
}

async function academyInvitationsPage(session) {
  if (!session.capabilities.inviteAcademyLearners) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Your assigned executive position cannot invite external Academy learners.</p></div>');
  }
  return portalLayout(session, 'feature', `
    <section class="card">
      <p class="eyebrow">Academy access</p><h1 class="page-title">Invite an external learner</h1>
      <p class="intro">Send an invitation to a person outside NACOS UDUS. They receive a Student Academy account after accepting the email. This does not create an admission number, department record or official student identity.</p>
      <form class="form" data-form="invite-academy-learner">
        <label>Learner full name<input class="form-control" name="fullName" autocomplete="name" minlength="2" maxlength="120" required></label>
        <label>Email address<input class="form-control" name="email" type="email" autocomplete="email" required></label>
        <label><span><input name="verified" type="checkbox" required> I have permission to invite this person and have confirmed the address belongs to them.</span></label>
        <div data-form-message></div><button class="button" type="submit">Send Academy invitation</button>
      </form>
    </section>
  `);
}

function renderExecutivePositionForm(position, profiles) {
  const profileOptions = profiles.map((profile) => `<option value="${escapeHtml(profile.id)}" ${position?.holder_user_id === profile.id ? 'selected' : ''}>${escapeHtml(profile.full_name)} · ${escapeHtml(profile.id.slice(0, 8))}</option>`).join('');
  const checked = (field) => position?.[field] ? 'checked' : '';
  return `<form class="form executive-position-form" data-form="save-executive-position" data-position-id="${escapeHtml(position?.id || '')}">
    <input type="hidden" name="photoPath" value="${escapeHtml(position?.photo_path || '')}">
    <label>Position title<input class="form-control" name="title" value="${escapeHtml(position?.title || '')}" minlength="2" maxlength="100" required></label>
    <label>Office holder<select class="form-control" name="holderUserId" required><option value="">Select an active account</option>${profileOptions}</select></label>
    <label>Public display name<input class="form-control" name="holderFullName" value="${escapeHtml(position?.holder_full_name || '')}" minlength="2" maxlength="120" required></label>
    <label>Display order<input class="form-control" name="displayOrder" type="number" min="0" max="999" value="${escapeHtml(position?.display_order ?? 0)}" required></label>
    <label>Portrait (JPG, PNG or WebP; maximum 5 MB)<input class="form-control" name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <fieldset class="capability-list"><legend>Delegated executive capabilities (Super Admin controlled)</legend>
      <label><input type="checkbox" name="canManageHomepage" ${checked('can_manage_homepage')}> Manage homepage text</label>
      <label><input type="checkbox" name="canInviteAcademyLearners" ${checked('can_invite_academy_learners')}> Invite external Academy learners</label>
      <label><input type="checkbox" name="canAppointClassReps" ${checked('can_appoint_class_reps')}> Appoint class representatives</label>
    </fieldset>
    <div data-form-message></div>
    <div class="split"><button class="button" type="submit">${position ? 'Save position' : 'Create position'}</button>${position ? button('deactivate-executive-position', 'Remove position', 'button secondary compact-button', `data-position-id="${escapeHtml(position.id)}"`) : ''}</div>
  </form>`;
}

async function executivePositionsPage(session) {
  if (session.role !== 'Super Admin') {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Only a Super Admin may create, change or remove NACOS executive positions.</p></div>');
  }
  const [profilesResult, positionsResult] = await Promise.all([
    supabase.from('profiles').select('id, full_name').eq('account_status', 'active').order('full_name'),
    supabase.from('executive_positions')
      .select('id, title, holder_user_id, holder_full_name, photo_path, display_order, is_active, can_manage_homepage, can_invite_academy_learners, can_appoint_class_reps')
      .order('display_order').order('title'),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (positionsResult.error) throw positionsResult.error;

  const profiles = profilesResult.data ?? [];
  const positions = positionsResult.data ?? [];
  const cards = positions.map((position) => `<article class="card admin-section">
    <div class="split"><div><p class="eyebrow">${position.is_active ? 'Active position' : 'Removed position'}</p><h2>${escapeHtml(position.title)}</h2><p>${escapeHtml(position.holder_full_name || 'No current office holder')}</p></div>
      <span class="status-chip ${position.is_active ? 'status-active' : 'status-warning'}">${position.is_active ? 'Active' : 'Inactive'}</span>
    </div>
    ${position.is_active ? renderExecutivePositionForm(position, profiles) : '<p class="form-hint">This position was removed from the active directory and retained for history.</p>'}
  </article>`).join('');

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>Executive positions</h1>
      <p>Create official NACOS UDUS offices, appoint account holders, upload portraits and delegate only the specific capabilities they need.</p>
      <p>These office titles are managed here; creating or removing a position does not change anyone’s student admission record.</p>
    </section>
    <section class="card admin-section"><h2>Add a position</h2>
      ${profiles.length ? renderExecutivePositionForm(null, profiles) : '<p>Create an active portal account before appointing an office holder.</p>'}
    </section>
    <section class="admin-section"><h2>Current and removed positions</h2>
      <div class="request-list">${cards || '<article class="card"><p>No NACOS executive positions have been added.</p></article>'}</div>
    </section>
  `);
}

async function homepageEditorPage(session) {
  if (!session.capabilities.manageHomepage) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>The Super Admin must designate an executive office to manage homepage content.</p></div>');
  }
  const { data: homepage, error } = await supabase.from('portal_content')
    .select('id, title, subtitle, body, status')
    .eq('content_type', 'page').eq('slug', 'home')
    .maybeSingle();
  if (error) throw error;
  return portalLayout(session, 'feature', `
    <section class="card">
      <p class="eyebrow">Public website</p><h1 class="page-title">Homepage editor</h1>
      <p class="intro">Edit the home page title, introduction and supporting message here. Published changes appear on the public homepage; no code changes are needed.</p>
      <form class="form" data-form="save-homepage">
        <input type="hidden" name="contentId" value="${escapeHtml(homepage?.id || '')}">
        <label>Homepage title<input class="form-control" name="title" minlength="2" maxlength="140" value="${escapeHtml(homepage?.title || '')}" required></label>
        <label>Introductory line<input class="form-control" name="subtitle" maxlength="240" value="${escapeHtml(homepage?.subtitle || '')}" required></label>
        <label>Supporting message<textarea class="form-control" name="body" rows="5" maxlength="1200" required>${escapeHtml(homepage?.body || '')}</textarea></label>
        <div data-form-message></div><button class="button" type="submit">Publish homepage changes</button>
      </form>
    </section>
  `);
}

async function classRepresentativesPage(session) {
  if (!session.capabilities.appointClassReps) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>An authorized NACOS executive or Super Admin may appoint class representatives.</p></div>');
  }
  const [candidatesResult, representativesResult] = await Promise.all([
    supabase.from('eligible_class_rep_candidates').select('id, full_name, department, current_level').order('full_name'),
    supabase.from('class_representative_directory')
      .select('id, student_id, full_name, department, academic_level, academic_session, is_active')
      .order('academic_session', { ascending: false }).order('department').order('academic_level'),
  ]);
  if (candidatesResult.error) throw candidatesResult.error;
  if (representativesResult.error) throw representativesResult.error;
  const candidates = candidatesResult.data ?? [];
  const reps = representativesResult.data ?? [];
  const activeReps = reps.filter((rep) => rep.is_active);
  const inactiveReps = reps.filter((rep) => !rep.is_active);
  const candidateOptions = candidates.map((candidate) => `<option value="${escapeHtml(candidate.id)}">${escapeHtml(candidate.full_name)} · ${escapeHtml(candidate.department)} · Level ${escapeHtml(candidate.current_level || 'not recorded')}</option>`).join('');
  const repCard = (rep) => `<article class="card request-card"><div><h3>${escapeHtml(rep.full_name)}</h3><p>${escapeHtml(rep.department)} · Level ${escapeHtml(rep.academic_level)} · ${escapeHtml(rep.academic_session)}</p><span class="status-chip ${rep.is_active ? 'status-active' : 'status-warning'}">${rep.is_active ? 'Active' : 'Removed'}</span></div>
    ${rep.is_active ? button('remove-class-representative', 'Remove appointment', 'button secondary compact-button', `data-representative-id="${escapeHtml(rep.id)}"`) : '<span class="meta">Appointment retained for history</span>'}
  </article>`;
  return portalLayout(session, 'feature', `
    <section class="card"><p class="eyebrow">NACOS governance</p><h1 class="page-title">Class representatives</h1>
      <p class="intro">The Super Admin or executive office specifically designated for class appointments can appoint one verified active student for each department, level and academic session. Past appointments remain visible to authorized staff.</p>
      <form class="form admin-form" data-form="appoint-class-rep">
        <label>Verified student<select class="form-control" name="studentId" required><option value="">Select a student</option>${candidateOptions}</select></label>
        <label>Department<select class="form-control" name="department" required><option value="Computer Science">Computer Science</option><option value="Software Engineering">Software Engineering</option><option value="Cybersecurity">Cybersecurity</option></select></label>
        <label>Class level<select class="form-control" name="level" required><option value="100">100</option><option value="200">200</option><option value="300">300</option><option value="400">400</option><option value="500">500</option></select></label>
        <label>Academic session<input class="form-control" name="academicSession" minlength="4" maxlength="20" placeholder="2026/2027" required></label>
        ${candidateOptions ? '' : '<p class="form-hint">No eligible active student accounts were found. A verified admission record and Student role are required first.</p>'}
        <div data-form-message></div><button class="button" type="submit" ${candidates.length ? '' : 'disabled'}>Appoint class representative</button>
      </form>
    </section>
    <section class="admin-section"><h2>Active appointments</h2><div class="request-list">${activeReps.map(repCard).join('') || '<article class="card"><p>No active class representatives are appointed.</p></article>'}</div></section>
    <details class="admin-section"><summary>Past appointments (${inactiveReps.length})</summary><div class="request-list">${inactiveReps.map(repCard).join('') || '<p>No removed appointments.</p>'}</div></details>
  `);
}

async function classGroupLinksPage(session) {
  const [appointmentsResult, linksResult] = await Promise.all([
    supabase.from('class_representatives')
      .select('id, department, academic_level, academic_session')
      .eq('student_id', session.user.id)
      .eq('is_active', true)
      .order('academic_session', { ascending: false }),
    supabase.from('class_group_links_visible')
      .select('class_representative_id, label, url, updated_at, representative_name, department, academic_level, academic_session')
      .order('department').order('academic_level'),
  ]);
  if (appointmentsResult.error) throw appointmentsResult.error;
  if (linksResult.error) throw linksResult.error;
  const appointments = appointmentsResult.data ?? [];
  const visibleLinks = linksResult.data ?? [];
  const linksByAppointment = new Map(visibleLinks.map((item) => [item.class_representative_id, item]));
  const manageForms = appointments.map((appointment) => {
    const savedLink = linksByAppointment.get(appointment.id);
    return `<article class="card admin-section">
      <p class="eyebrow">Your appointed class</p>
      <h2>${escapeHtml(appointment.department)} · Level ${escapeHtml(appointment.academic_level)}</h2>
      <p class="meta">${escapeHtml(appointment.academic_session)}</p>
      <form class="form" data-form="save-class-group-link" data-representative-id="${escapeHtml(appointment.id)}">
        <label>Group label<input class="form-control" name="label" minlength="2" maxlength="80" value="${escapeHtml(savedLink?.label || 'Class group')}" required></label>
        <label>HTTPS group invite link<input class="form-control" name="url" type="url" inputmode="url" placeholder="https://chat.whatsapp.com/..." value="${escapeHtml(savedLink?.url || '')}" pattern="https://.*" maxlength="2048" required></label>
        <p class="form-hint">Only active students in this exact department, level and session, NACOS executives and Super Admins can view the link.</p>
        <div data-form-message></div><button class="button" type="submit">${savedLink ? 'Update class group link' : 'Publish class group link'}</button>
      </form>
    </article>`;
  }).join('');
  const linkCards = visibleLinks.map((item) => `<article class="card request-card">
    <div><p class="eyebrow">${escapeHtml(item.department)} · Level ${escapeHtml(item.academic_level)} · ${escapeHtml(item.academic_session)}</p>
      <h2>${escapeHtml(item.label)}</h2><p>Class representative: ${escapeHtml(item.representative_name)}</p>
      <p class="meta">Updated ${escapeHtml(new Date(item.updated_at).toLocaleDateString())}</p></div>
    <a class="button" href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">Open class group →</a>
  </article>`).join('');
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Class community</p><h1>Class group links</h1>
      <p>Find the current class group for your academic cohort. Links are limited to that cohort and NACOS leadership.</p>
    </section>
    ${manageForms ? `<section class="admin-section"><h2>Manage your class group</h2>${manageForms}</section>` : ''}
    <section class="admin-section"><h2>Groups available to your account</h2>
      <div class="request-list">${linkCards || '<article class="card"><p>No class group link is available for your account yet.</p></article>'}</div>
    </section>
  `);
}

async function auditLogsPage(session) {
  if (session.role !== 'Super Admin') {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Only Super Admins can review security audit events.</p></div>');
  }
  const { data: events, error } = await supabase.from('security_events')
    .select('id, actor_id, action, target_type, target_id, outcome, metadata, created_at')
    .order('created_at', { ascending: false })
    .limit(150);
  if (error) throw error;
  const actorIds = [...new Set((events ?? []).map((item) => item.actor_id).filter(Boolean))];
  const actorsResult = actorIds.length
    ? await supabase.from('profiles').select('id, full_name').in('id', actorIds)
    : { data: [], error: null };
  if (actorsResult.error) throw actorsResult.error;
  const actorNames = new Map((actorsResult.data ?? []).map((item) => [item.id, item.full_name]));
  const rows = (events ?? []).map((item) => {
    const details = JSON.stringify(item.metadata ?? {}, null, 2);
    const searchable = `${item.action} ${item.target_type || ''} ${item.target_id || ''} ${actorNames.get(item.actor_id) || ''}`.toLowerCase();
    return `<tr class="audit-row" data-search="${escapeHtml(searchable)}">
      <td>${escapeHtml(new Date(item.created_at).toLocaleString())}</td>
      <td>${escapeHtml(actorNames.get(item.actor_id) || (item.actor_id ? item.actor_id.slice(0, 8) : 'System'))}</td>
      <td><strong>${escapeHtml(item.action)}</strong><span class="table-subtext">${escapeHtml(item.target_type || '—')} · ${escapeHtml(item.target_id || '—')}</span></td>
      <td><span class="status-chip ${item.outcome === 'success' ? 'status-active' : 'status-warning'}">${escapeHtml(item.outcome)}</span></td>
      <td><details><summary>Details</summary><pre>${escapeHtml(details)}</pre></details></td>
    </tr>`;
  }).join('');
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>Audit & security logs</h1>
      <p>Review the latest 150 recorded role, governance, invitation, password reset and Academy publishing actions. Audit records are read-only.</p>
    </section>
    <section class="card admin-section"><label class="audit-filter">Filter events<input class="form-control" id="audit-search" type="search" placeholder="Action, actor or target"></label>
      <div class="admin-table-wrap"><table class="admin-table audit-table"><thead><tr><th>Time</th><th>Actor</th><th>Event / target</th><th>Outcome</th><th>Metadata</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="5">No audit events have been recorded.</td></tr>'}</tbody></table></div>
      <p class="form-hint">${events?.length || 0} most recent event(s) shown. Database row-level security restricts this view to Super Admins.</p>
    </section>
  `);
}

async function academyAdminPage(session) {
  if (!hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director'])) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1></div>');
  }
  const { data: requests, error } = await supabase.from('academy_enrollments')
    .select('id, user_id, status, requested_at, decision_reason, application_details')
    .eq('track_slug', 'academy-access')
    .order('requested_at', { ascending: false });
  if (error) throw error;

  const userIds = [...new Set((requests ?? []).map((request) => request.user_id))];
  const profilesResult = userIds.length
    ? await supabase.from('profiles').select('id, full_name, admission_number, department, current_level, academic_session').in('id', userIds)
    : { data: [], error: null };
  if (profilesResult.error) throw profilesResult.error;
  const profiles = new Map((profilesResult.data ?? []).map((profile) => [profile.id, profile]));
  const rows = (requests ?? []).map((request) => {
    const profile = profiles.get(request.user_id);
    const details = request.application_details || {};
    const decisionForm = request.status === 'pending' ? `<form class="inline-decision" data-form="academy-decision" data-enrollment-id="${escapeHtml(request.id)}">
      <select class="form-control" name="status" aria-label="Decision for ${escapeHtml(profile?.full_name || 'student')}"><option value="approved">Approve</option><option value="denied">Deny</option></select>
      <input class="form-control" name="reason" minlength="8" maxlength="240" placeholder="Decision reason" required>
      <button class="button compact-button" type="submit">Save decision</button><div data-form-message></div>
    </form>` : `<span class="status-chip ${request.status === 'approved' ? 'status-active' : 'status-warning'}">${escapeHtml(request.status)}</span>`;
    return `<article class="card request-card"><div><h3>${escapeHtml(details.fullName || profile?.full_name || 'Unknown account')}</h3>
      <p>${escapeHtml(details.email || 'No email provided')} · ${escapeHtml(details.applicantType === 'external-learner' ? 'External learner' : 'NACOS student')}</p>
      <p>${escapeHtml(details.department || profile?.department || 'Department not provided')} · Level ${escapeHtml(details.currentLevel || profile?.current_level || 'Not recorded')} · ${escapeHtml(details.academicSession || profile?.academic_session || 'Session not provided')}</p>
      <p>${escapeHtml(details.admissionNumber || profile?.admission_number || 'No admission number provided')} · Requested ${escapeHtml(new Date(request.requested_at).toLocaleDateString())}</p>
      <p><strong>Application statement:</strong> ${escapeHtml(details.statement || 'No statement was included.')}</p>
      ${request.decision_reason ? `<p>Decision: ${escapeHtml(request.decision_reason)}</p>` : ''}</div>${decisionForm}</article>`;
  }).join('');
  return portalLayout(session, 'feature', `
    <section class="card"><p class="eyebrow">Academy operations</p><h1 class="page-title">Academy applications</h1><p class="intro">Review each applicant’s details and statement. New accounts do not receive Academy access until an authorized director approves an application.</p></section>
    <div class="request-list">${rows || '<div class="card"><p>No Academy access requests yet.</p></div>'}</div>
  `);
}

async function portalMenuSettingsPage(session) {
  if (!hasAnyRole(session, ['Super Admin'])) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Only Super Admins can change portal menu visibility.</p></div>');
  }
  const features = PORTAL_FEATURES.filter((feature) => feature.slug !== 'portal-menu-settings');
  const rows = features.map((feature) => {
    const visible = isPortalMenuVisible(feature, session);
    const status = feature.status === 'available' ? 'Active workflow' : 'Not implemented';
    return `<label class="menu-setting-row">
      <span><strong>${escapeHtml(feature.title)}</strong><small>${escapeHtml(feature.group)} · ${status}</small>
        <small>${escapeHtml(feature.description)}</small></span>
      <input type="checkbox" name="visibleFeature" value="${escapeHtml(feature.slug)}" ${visible ? 'checked' : ''} aria-label="Show ${escapeHtml(feature.title)} menu to everyone">
    </label>`;
  }).join('');
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>Portal Menu Visibility</h1>
      <p>Choose which menus appear for all accounts. Hiding a menu affects navigation only; it does not change role permissions or activate unfinished services.</p>
    </section>
    <form class="card admin-section form" data-form="save-portal-menu-visibility">
      <div class="menu-settings-list">${rows}</div>
      <div data-form-message></div><button class="button" type="submit">Save menu visibility</button>
    </form>
  `);
}

async function portalFeaturePage(session, slug) {
  const feature = PORTAL_FEATURES.find((item) => item.slug === slug);
  if (!feature) return portalLayout(session, 'feature', '<div class="card"><h1>Campus service not found</h1></div>');
  if (!isPortalMenuVisible(feature, session)) {
    return portalLayout(session, 'feature', `<div class="card"><h1>Menu hidden</h1><p>${escapeHtml(feature.title)} is currently hidden by NACOS administration.</p></div>`);
  }
  if (!hasFeatureAccess(feature, session)) return portalLayout(session, 'feature', `<div class="card"><h1>Access is restricted</h1><p>Your assigned role does not include ${escapeHtml(feature.title)}.</p></div>`);
  if (slug === 'student-provisioning') return studentProvisioningPage(session);
  if (slug === 'student-promotions') return studentPromotionsPage(session);
  if (slug === 'academy') return academyHome(session);
  if (slug === 'academy-admin') return academyAdminPage(session);
  if (slug === 'user-management') return userManagementPage(session);
  if (slug === 'academy-invitations') return academyInvitationsPage(session);
  if (slug === 'executive-positions') return executivePositionsPage(session);
  if (slug === 'class-representatives') return classRepresentativesPage(session);
  if (slug === 'class-groups') return classGroupLinksPage(session);
  if (slug === 'audit-logs') return auditLogsPage(session);
  if (slug === 'portal-menu-settings') return portalMenuSettingsPage(session);
  if (slug === 'academy-course-builder') return academyCourseBuilderPage(session);
  if (slug === 'content-management') return homepageEditorPage(session);
  return portalLayout(session, 'feature', `<section class="card">
    <span class="badge">In development</span><p class="eyebrow" style="margin-top:18px">${escapeHtml(feature.group)}</p>
    <h1 class="page-title">${escapeHtml(feature.title)}</h1><p class="intro">${escapeHtml(feature.description)}</p>
    <div class="notice"><strong>Not enabled yet.</strong> This workflow is planned but is not connected to a secure backend. No records are collected or actions simulated here.</div>
    ${link('portal', '← Campus overview', 'back-link')}
  </section>`);
}

function authorCourseModuleEditor(module = {}, index = 0) {
  const options = Array.isArray(module.options) ? module.options : [];
  return `<details class="course-module-editor" data-course-module data-module-index="${index}" ${index === 0 ? 'open' : ''}>
    <summary>Module ${index + 1}: ${escapeHtml(module.title || 'Add a module title')}</summary>
    <div class="course-module-fields">
      <label>Module title<input class="form-control" name="moduleTitle" maxlength="120" value="${escapeHtml(module.title || '')}" placeholder="For example: Variables and Data Types"></label>
      <label>Lesson content<textarea class="form-control" name="moduleContent" rows="7" placeholder="Explain the concepts, show examples and describe the key ideas. At least 120 characters are required before publishing.">${escapeHtml(module.content || '')}</textarea></label>
      <label>Hands-on practice<textarea class="form-control" name="modulePractice" rows="4" placeholder="Give learners a specific task to complete after studying this module.">${escapeHtml(module.practice || '')}</textarea></label>
      <label>Knowledge-check question<input class="form-control" name="moduleQuestion" maxlength="500" value="${escapeHtml(module.question || '')}" placeholder="Write one question about this module"></label>
      <div class="grid two course-options">${[0, 1, 2, 3].map((optionIndex) => `<label>Answer ${String.fromCharCode(65 + optionIndex)}<input class="form-control" name="moduleOption${optionIndex}" maxlength="240" value="${escapeHtml(options[optionIndex] || '')}"></label>`).join('')}</div>
      <label>Correct answer<select class="form-control" name="moduleCorrectIndex">${[0, 1, 2, 3].map((optionIndex) => `<option value="${optionIndex}" ${Number(module.correctIndex) === optionIndex ? 'selected' : ''}>${String.fromCharCode(65 + optionIndex)}</option>`).join('')}</select></label>
      <label>Answer explanation<textarea class="form-control" name="moduleExplanation" rows="2" maxlength="600" placeholder="Explain why the selected answer is correct.">${escapeHtml(module.explanation || '')}</textarea></label>
      <button class="button secondary compact-button" type="button" data-action="remove-course-module">Remove this module</button>
    </div>
  </details>`;
}

function updateCourseModuleIndicators() {
  const list = document.querySelector('#course-module-list');
  if (!list) return;
  const rows = [...list.querySelectorAll('[data-course-module]')];
  rows.forEach((row, index) => {
    row.dataset.moduleIndex = String(index);
    const title = row.querySelector('[name="moduleTitle"]')?.value || 'Add a module title';
    const summary = row.querySelector('summary');
    if (summary) summary.textContent = `Module ${index + 1}: ${title}`;
  });
  const count = document.querySelector('[data-module-count]');
  if (count) count.textContent = String(rows.length);
  const addButton = document.querySelector('[data-action="add-course-module"]');
  if (addButton) addButton.disabled = rows.length >= 30;
}

function authorCourseEditor(course) {
  const modules = course?.modules ?? Array.from({ length: 20 }, () => ({}));
  const departments = ['Computer Science', 'Software Engineering', 'Cybersecurity'];
  const levels = ['Beginner', 'Intermediate', 'Master'];
  return `<section class="card admin-section">
    <div class="split"><div><p class="eyebrow">Course authoring</p><h2>${course ? 'Edit course' : 'Create a new course'}</h2></div>
      ${course ? `<span class="status-chip ${course.status === 'published' ? 'status-active' : 'status-warning'}">${escapeHtml(course.status)}</span>` : ''}
    </div>
    <p class="intro">Build a complete course with 20 to 30 modules. Each module needs detailed lesson content, practical work and a knowledge check before it can be published.</p>
    <form class="form" data-form="save-academy-course" data-course-id="${escapeHtml(course?.id || '')}" data-course-status="${escapeHtml(course?.status || 'draft')}">
      <div class="grid two">
        <label>Course title<input class="form-control" name="title" minlength="3" maxlength="140" value="${escapeHtml(course?.title || '')}" required></label>
        <label>Course code<input class="form-control" name="code" minlength="3" maxlength="32" value="${escapeHtml(course?.code || '')}" placeholder="SE-WEB-201" required></label>
        <label>Course URL key<input class="form-control" name="slug" minlength="3" maxlength="53" pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${escapeHtml(course?.slug?.replace(/^author-/, '') || '')}" placeholder="web-development-intermediate" ${course ? 'readonly' : 'required'}></label>
        <label>Department<select class="form-control" name="department" required>${departments.map((department) => `<option ${course?.department === department ? 'selected' : ''}>${department}</option>`).join('')}</select></label>
        <label>Learning level<select class="form-control" name="level" required>${levels.map((level) => `<option ${course?.level === level ? 'selected' : ''}>${level}</option>`).join('')}</select></label>
      </div>
      <label>Course description<textarea class="form-control" name="description" rows="3" minlength="20" maxlength="800" required>${escapeHtml(course?.description || '')}</textarea></label>
      <div class="split course-module-heading"><h3>Course modules <span class="meta" data-module-count>${modules.length}</span></h3>
        <button class="button secondary compact-button" type="button" data-action="add-course-module" ${modules.length >= 30 ? 'disabled' : ''}>Add module</button>
      </div>
      <p class="form-hint">Learners complete each module’s practice quiz. A checkpoint follows every five modules and requires a score of at least 70% to unlock the next unit.</p>
      <div id="course-module-list">${modules.map((module, index) => authorCourseModuleEditor(module, index)).join('')}</div>
      <div data-form-message></div>
      <div class="course-editor-actions"><button class="button" type="submit">Save as draft</button>
        ${course ? button('publish-academy-course', 'Publish course', 'button gold', `data-course-id="${escapeHtml(course.id)}"`) : ''}
      </div>
      ${course?.status === 'published' ? '<p class="form-hint">Saving edits returns this course to draft. Learners will see it again after it passes the publish checks.</p>' : ''}
    </form>
  </section>`;
}

async function academyCourseBuilderPage(session) {
  if (!hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director'])) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Academy course authoring is limited to the Super Admin and Academy directors.</p></div>');
  }
  const { data: courses, error } = await supabase.from('academy_author_courses')
    .select('id, slug, code, title, department, description, level, modules, status, published_at, updated_at')
    .order('updated_at', { ascending: false });
  if (error) throw error;
  const courseList = courses ?? [];
  const courseId = currentRoute().params.get('courseId');
  const selectedCourse = courseId && courseId !== 'new' ? courseList.find((course) => course.id === courseId) : null;
  const editor = courseId === 'new'
    ? authorCourseEditor(null)
    : selectedCourse
      ? authorCourseEditor(selectedCourse)
      : '';
  const cards = courseList.map((course) => `<article class="card course-admin-card">
    <div class="split"><div><span class="department-code">${escapeHtml(course.department)} · ${escapeHtml(course.code)}</span>
      <h2>${escapeHtml(course.title)}</h2><p>${escapeHtml(course.description)}</p></div>
      <span class="status-chip ${course.status === 'published' ? 'status-active' : 'status-warning'}">${escapeHtml(course.status)}</span>
    </div>
    <p class="meta">${escapeHtml(course.level)} · ${course.modules.length} modules · Updated ${escapeHtml(new Date(course.updated_at).toLocaleDateString())}</p>
    ${link('feature', 'Edit course', 'button secondary compact-button', { slug: 'academy-course-builder', courseId: course.id })}
  </article>`).join('');
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">NACOS Academy</p><h1>Academy Course Studio</h1>
      <p>Write, save and publish complete learning tracks. Drafts remain private to Academy managers until they pass the course checks.</p>
      ${link('feature', 'Create a course', 'button gold', { slug: 'academy-course-builder', courseId: 'new' })}
    </section>
    ${editor}
    ${courseId && !editor ? '<div class="card admin-section"><p class="form-error">That course was not found or is no longer available to your account.</p></div>' : ''}
    <section class="admin-section"><h2>Courses you manage</h2>
      <div class="request-list">${cards || '<article class="card"><p>No authored courses yet. Use Create a course to begin.</p></article>'}</div>
    </section>
  `);
}

function courseCard(track, progress) {
  const lessonCount = track.authorModules
    ? track.modules.length
    : LESSONS.filter((lesson) => lesson.trackSlug === track.slug && lesson.kind !== 'checkpoint').length;
  const completed = progress.filter((item) =>
    item.track_slug === track.slug
    && (!track.authorModules || item.lesson_slug.startsWith(`${track.slug}-author-module-`)),
  ).length;
  return `<article class="card course-card">
    <span class="department-code">${escapeHtml(track.department)} · ${escapeHtml(track.code)}</span>
    <p class="badge">${escapeHtml(track.level || 'Course')}</p>
    <h2>${escapeHtml(track.title)}</h2><p>${escapeHtml(track.description)}</p>
    <div class="course-bottom"><span class="meta">${completed} / ${lessonCount} modules completed</span>${link('track', 'Open course →', 'button', { slug: track.slug })}</div>
  </article>`;
}

async function academyAccess(session) {
  if (!session) {
    navigate('login');
    return false;
  }
  const staffAccess = hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director']);
  const approvedStudent = session.roles.includes('Student') && session.profile.academy_approved;
  if (!staffAccess && !approvedStudent) {
    navigate('portal');
    return false;
  }
  if (session.profile.account_status !== 'active') {
    navigate('portal');
    return false;
  }
  return true;
}

async function loadProgress(userId) {
  const { data, error } = await supabase.from('progress').select('track_slug, lesson_slug, quiz_score').eq('user_id', userId);
  if (error) throw error;
  return data ?? [];
}

async function academyHome() {
  let session;
  try {
    session = await loadPortalSession();
    if (!await academyAccess(session)) return null;
    const progress = await loadProgress(session.profile.id);
    const authoredResult = await supabase.from('academy_author_courses')
      .select('slug, code, title, department, description, level, modules')
      .eq('status', 'published')
      .order('title');
    if (authoredResult.error) throw authoredResult.error;
    const authoredTracks = (authoredResult.data ?? []).map((course) => ({
      ...course,
      category: course.department,
      authorModules: true,
    }));
    const tracks = [...TRACKS, ...authoredTracks];
    activeCourseCategory = 'all';
    const categories = [...new Set(tracks.map((track) => track.department))];
    return portalLayout(session, 'academy', `
      <section class="portal-banner"><p class="eyebrow">NACOS Academy</p><h1>Technology courses for every stage</h1><p>Practice each module, then pass a unit checkpoint to unlock the next unit.</p>
        ${hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director']) ? link('feature', 'Open Academy Course Studio', 'button gold', { slug: 'academy-course-builder' }) : ''}
      </section>
      <div class="toolbar"><input id="course-search" type="search" placeholder="Search courses" aria-label="Search courses"><div class="filter-group">${categories.map((category) => `<button class="button secondary" type="button" data-action="filter" data-filter="${escapeHtml(category)}">${escapeHtml(category)}</button>`).join('')}<button class="button secondary" type="button" data-action="filter" data-filter="all">All</button></div></div>
      <div class="grid three" id="course-grid">${tracks.map((track) => `<div data-course="${escapeHtml(`${track.title} ${track.department} ${track.level} ${track.code}`.toLowerCase())}" data-category="${escapeHtml(track.department)}">${courseCard(track, progress)}</div>`).join('')}</div>
    `);
  } catch (error) {
    return authFailure(error);
  }
}

function authorModuleProgressSlug(courseSlug, index) {
  return `${courseSlug}-author-module-${index + 1}`;
}

function authorCheckpointProgressSlug(courseSlug, unit) {
  return `${courseSlug}-author-checkpoint-${unit}`;
}

function authorCourseTrackPage(session, course, completedSlugs) {
  const rows = [];
  for (let start = 0; start < course.modules.length; start += 5) {
    const unit = Math.floor(start / 5) + 1;
    const unitModules = course.modules.slice(start, start + 5);
    const priorPassed = unit === 1 || completedSlugs.includes(authorCheckpointProgressSlug(course.slug, unit - 1));
    const allModulesDone = unitModules.every((_, offset) => completedSlugs.includes(authorModuleProgressSlug(course.slug, start + offset)));
    unitModules.forEach((module, offset) => {
      const index = start + offset;
      const done = completedSlugs.includes(authorModuleProgressSlug(course.slug, index));
      rows.push(`<article class="card lesson-row ${priorPassed ? '' : 'locked'}">
        <div><span class="eyebrow">Unit ${unit} · Module ${index + 1}</span><h3>${escapeHtml(module.title)}</h3><div class="meta"><span>Practice module</span><span>${done ? 'Completed' : 'Not completed'}</span></div></div>
        ${priorPassed ? link('course-module', done ? 'Review module' : 'Start module', 'button', { slug: course.slug, index }) : '<span class="badge muted-badge">Pass the previous checkpoint</span>'}
      </article>`);
    });
    const checkpointDone = completedSlugs.includes(authorCheckpointProgressSlug(course.slug, unit));
    const checkpointUnlocked = priorPassed && allModulesDone;
    rows.push(`<article class="card lesson-row ${checkpointUnlocked ? '' : 'locked'}">
      <div><span class="eyebrow">Unit ${unit} checkpoint</span><h3>Knowledge check: Unit ${unit}</h3><div class="meta"><span>${unitModules.length} questions</span><span>${checkpointDone ? 'Passed' : '70% required'}</span></div></div>
      ${checkpointUnlocked ? link('course-checkpoint', checkpointDone ? 'Review checkpoint' : 'Take checkpoint', 'button', { slug: course.slug, unit }) : `<span class="badge muted-badge">${allModulesDone ? 'Pass the previous checkpoint' : 'Complete this unit’s modules first'}</span>`}
    </article>`);
  }
  return portalLayout(session, 'academy', `
    ${link('academy', '← Academy courses', 'back-link')}
    <section class="card"><span class="department-code">${escapeHtml(course.department)} · ${escapeHtml(course.code)}</span><p class="badge">${escapeHtml(course.level)}</p>
      <h1 class="page-title">${escapeHtml(course.title)}</h1><p class="intro">${escapeHtml(course.description)}</p>
      <div class="notice">This published course contains ${course.modules.length} modules. Complete the practice questions and pass each five-module checkpoint with at least 70% to continue.</div>
    </section>
    <div class="lesson-list" style="margin-top:16px">${rows.join('')}</div>
  `);
}

async function trackPage(slug) {
  const track = TRACKS.find((item) => item.slug === slug);
  try {
    const session = await loadPortalSession();
    if (!await academyAccess(session)) return null;
    const completed = await loadProgress(session.profile.id);
    const completedSlugs = completed.map((item) => item.lesson_slug);
    if (!track) {
      const { data: course, error } = await supabase.from('academy_author_courses')
        .select('slug, code, title, department, description, level, modules')
        .eq('slug', slug)
        .eq('status', 'published')
        .maybeSingle();
      if (error) throw error;
      return course ? authorCourseTrackPage(session, course, completedSlugs) : notFoundPage();
    }
    const lessons = LESSONS.filter((lesson) => lesson.trackSlug === slug);
    const rows = lessons.map((lesson) => {
      const unit = lesson.unitNumber ?? 1;
      const priorCheckpoint = unit > 1 ? lessons.find((item) => item.kind === 'checkpoint' && item.unitNumber === unit - 1) : null;
      const priorPassed = !priorCheckpoint || completedSlugs.includes(priorCheckpoint.slug);
      const modules = lessons.filter((item) => item.kind !== 'checkpoint' && item.unitNumber === unit);
      const allModulesDone = modules.every((item) => completedSlugs.includes(item.slug));
      const checkpoint = lesson.kind === 'checkpoint';
      const unlocked = priorPassed && (!checkpoint || allModulesDone);
      const done = completedSlugs.includes(lesson.slug);
      const label = checkpoint ? (lesson.module === 'Final Course Assessment' ? 'Final Course Assessment' : `Unit ${unit} Checkpoint`) : lesson.module;
      return `<article class="card lesson-row ${unlocked ? '' : 'locked'}">
        <div><span class="eyebrow">${escapeHtml(label)}</span><h3>${escapeHtml(lesson.title)}</h3><div class="meta"><span>${escapeHtml(lesson.duration)}</span><span>${done ? 'Completed' : checkpoint ? 'Assessment' : 'Practice module'}</span></div></div>
        ${unlocked ? link('lesson', done ? 'Review module' : checkpoint ? 'Take checkpoint' : 'Start module', 'button', { slug: lesson.slug }) : `<span class="badge muted-badge">${checkpoint ? 'Complete unit modules first' : 'Pass previous checkpoint'}</span>`}
      </article>`;
    }).join('');
    return portalLayout(session, 'academy', `${link('academy', '← Academy courses', 'back-link')}<section class="card"><span class="department-code">${escapeHtml(track.department)} · ${escapeHtml(track.code)}</span><p class="badge">${escapeHtml(track.level || 'Course')}</p><h1 class="page-title">${escapeHtml(track.title)}</h1><p class="intro">${escapeHtml(track.description)}</p><div class="notice">Complete the practice modules in each unit, then pass its checkpoint with 70% to continue. Checkpoints are learning UX, not secure formal exams.</div></section><div class="lesson-list" style="margin-top:16px">${rows}</div>`);
  } catch (error) {
    return authFailure(error);
  }
}

async function getPublishedAuthorCourse(slug) {
  const { data, error } = await supabase.from('academy_author_courses')
    .select('slug, code, title, department, description, level, modules')
    .eq('slug', slug)
    .eq('status', 'published')
    .maybeSingle();
  if (error) throw error;
  return data;
}

function authorCourseQuestion(module, questionIndex, namePrefix) {
  return `<fieldset class="question"><legend class="question-title">${questionIndex + 1}. ${escapeHtml(module.question)}</legend>
    <div class="answer-list">${module.options.map((option, optionIndex) => `<label class="answer-option"><input type="radio" name="${namePrefix}" value="${optionIndex}" required>${escapeHtml(option)}</label>`).join('')}</div>
  </fieldset>`;
}

async function authorCourseModulePage(slug, rawIndex) {
  try {
    const session = await loadPortalSession();
    if (!await academyAccess(session)) return null;
    const course = await getPublishedAuthorCourse(slug);
    const index = Number(rawIndex);
    if (!course || !Number.isInteger(index) || index < 0 || index >= course.modules.length) return notFoundPage();
    const progress = await loadProgress(session.profile.id);
    const completedSlugs = progress.map((item) => item.lesson_slug);
    const unit = Math.floor(index / 5) + 1;
    if (unit > 1 && !completedSlugs.includes(authorCheckpointProgressSlug(slug, unit - 1))) {
      return portalLayout(session, 'academy', `<section class="card"><span class="badge muted-badge">Unit locked</span><h1 class="page-title">Pass the previous checkpoint</h1><p class="intro">Complete the prior unit assessment before opening this module.</p>${link('track', 'Return to course syllabus', 'button', { slug })}</section>`);
    }

    const module = course.modules[index];
    const progressSlug = authorModuleProgressSlug(slug, index);
    const isComplete = completedSlugs.includes(progressSlug);
    const canRecordProgress = session.roles.includes('Student') && session.profile.academy_approved;
    const resultKey = `author-course:${slug}:module:${index}`;
    const result = quizResults.get(resultKey);
    const paragraphs = String(module.content).split(/\r?\n/).filter(Boolean)
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
    const quiz = !canRecordProgress
      ? '<div class="notice">Manager preview: an approved Student account is required to record practice and checkpoint progress.</div>'
      : isComplete
      ? `<div class="result-box"><strong>Practice recorded</strong><p>${escapeHtml(module.question)}</p><p>Correct answer: ${escapeHtml(module.options[module.correctIndex])}</p><p>${escapeHtml(module.explanation)}</p></div>`
      : `<section class="card quiz-card"><h2>Knowledge check</h2><p class="intro">Answer the question to record your module practice.</p>
        ${result ? `<div class="result-box"><strong>Last score: ${result.score}%</strong><p>${escapeHtml(module.explanation)}</p></div>` : ''}
        <form data-form="author-course-module-quiz" data-course-slug="${escapeHtml(slug)}" data-module-index="${index}">
          ${authorCourseQuestion(module, 0, 'answer')}
          <div data-form-message></div><button class="button" type="submit">Submit practice answer</button>
        </form>
      </section>`;
    const nextModule = index + 1 < course.modules.length && (index + 1) % 5 !== 0
      ? link('course-module', 'Next module →', 'button', { slug, index: index + 1 })
      : link('course-checkpoint', 'Take unit checkpoint →', 'button', { slug, unit });
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug })}
      <p class="eyebrow">${escapeHtml(course.title)} · Unit ${unit} · Module ${index + 1}</p>
      <h1 class="page-title">${escapeHtml(module.title)}</h1>
      <article class="card lesson-content">
        <section class="lesson-section"><h2>Learn</h2>${paragraphs}</section>
        <section class="lab-box"><h3>Hands-on practice</h3><p>${escapeHtml(module.practice)}</p></section>
      </article>
      ${quiz}
      <div class="split" style="margin-top:16px">${link('track', 'Course syllabus', 'back-link', { slug })}${isComplete ? nextModule : ''}</div>
    `);
  } catch (error) {
    return authFailure(error);
  }
}

async function authorCourseCheckpointPage(slug, rawUnit) {
  try {
    const session = await loadPortalSession();
    if (!await academyAccess(session)) return null;
    const course = await getPublishedAuthorCourse(slug);
    const unit = Number(rawUnit);
    const unitCount = course ? Math.ceil(course.modules.length / 5) : 0;
    if (!course || !Number.isInteger(unit) || unit < 1 || unit > unitCount) return notFoundPage();
    const progress = await loadProgress(session.profile.id);
    const completedSlugs = progress.map((item) => item.lesson_slug);
    const start = (unit - 1) * 5;
    const unitModules = course.modules.slice(start, start + 5);
    const allModulesDone = unitModules.every((_, offset) => completedSlugs.includes(authorModuleProgressSlug(slug, start + offset)));
    if ((unit > 1 && !completedSlugs.includes(authorCheckpointProgressSlug(slug, unit - 1))) || !allModulesDone) {
      return portalLayout(session, 'academy', `<section class="card"><span class="badge muted-badge">Checkpoint locked</span><h1 class="page-title">Complete this unit’s modules first</h1><p class="intro">Practice every module in this unit and pass the previous checkpoint before taking this assessment.</p>${link('track', 'Return to course syllabus', 'button', { slug })}</section>`);
    }
    const checkpointDone = completedSlugs.includes(authorCheckpointProgressSlug(slug, unit));
    const resultKey = `author-course:${slug}:checkpoint:${unit}`;
    const result = quizResults.get(resultKey);
    const passed = result?.score >= 70 || checkpointDone;
    const questions = unitModules.map((module, index) => authorCourseQuestion(module, index, `q${index}`)).join('');
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug })}
      <p class="eyebrow">${escapeHtml(course.title)} · Unit ${unit}</p><h1 class="page-title">Unit checkpoint</h1>
      <p class="intro">Answer every question. You need at least 70% to unlock the next unit.</p>
      ${result ? `<div class="result-box ${result.score >= 70 ? '' : 'failed'}"><strong>Score: ${result.score}% · ${result.score >= 70 ? 'Passed' : 'Not passed yet'}</strong></div>` : ''}
      ${checkpointDone
        ? `<div class="result-box"><strong>Checkpoint passed</strong><p>Your checkpoint is recorded.</p></div>`
        : `<form class="card" data-form="author-course-checkpoint" data-course-slug="${escapeHtml(slug)}" data-unit="${unit}">
            ${questions}<div data-form-message></div><button class="button" type="submit">Submit checkpoint</button>
          </form>`}
      ${passed ? link('track', unit < unitCount ? 'Continue to next unit →' : 'Return to course', 'button', { slug }) : ''}
    `);
  } catch (error) {
    return authFailure(error);
  }
}

async function recordAuthorCourseProgress(userId, courseSlug, lessonSlug, score) {
  const { error } = await supabase.from('progress').insert({
    user_id: userId,
    track_slug: courseSlug,
    lesson_slug: lessonSlug,
    quiz_score: score,
  });
  if (error && error.code !== '23505') throw error;
}

async function handleAuthorCourseModuleQuiz(form) {
  const session = await loadPortalSession();
  if (!await academyAccess(session)) return;
  if (!session.roles.includes('Student') || !session.profile.academy_approved) {
    throw new Error('An approved Student account is required to record course practice.');
  }
  const course = await getPublishedAuthorCourse(form.dataset.courseSlug);
  const index = Number(form.dataset.moduleIndex);
  if (!course || !Number.isInteger(index) || index < 0 || index >= course.modules.length) {
    throw new Error('This course module is no longer available.');
  }
  const module = course.modules[index];
  const answer = new FormData(form).get('answer');
  if (answer === null) return setMessage(form, 'Choose an answer before submitting.', true);
  const correct = Number(answer) === Number(module.correctIndex);
  await recordAuthorCourseProgress(
    session.profile.id,
    course.slug,
    authorModuleProgressSlug(course.slug, index),
    correct ? 100 : 0,
  );
  quizResults.set(`author-course:${course.slug}:module:${index}`, {
    score: correct ? 100 : 0,
    saved: true,
  });
  await render();
}

async function handleAuthorCourseCheckpoint(form) {
  const session = await loadPortalSession();
  if (!await academyAccess(session)) return;
  if (!session.roles.includes('Student') || !session.profile.academy_approved) {
    throw new Error('An approved Student account is required to record checkpoint results.');
  }
  const course = await getPublishedAuthorCourse(form.dataset.courseSlug);
  const unit = Number(form.dataset.unit);
  const start = (unit - 1) * 5;
  const modules = course?.modules.slice(start, start + 5) ?? [];
  if (!course || !Number.isInteger(unit) || unit < 1 || modules.length === 0) {
    throw new Error('This course checkpoint is no longer available.');
  }
  const progress = await loadProgress(session.profile.id);
  const completed = new Set(progress.map((item) => item.lesson_slug));
  if (!modules.every((_, offset) => completed.has(authorModuleProgressSlug(course.slug, start + offset)))) {
    throw new Error('Complete every module in this unit before taking its checkpoint.');
  }
  const values = new FormData(form);
  const answers = modules.map((_, index) => values.get(`q${index}`));
  if (answers.some((answer) => answer === null)) return setMessage(form, 'Answer every question before submitting.', true);
  const correct = answers.reduce((count, answer, index) =>
    count + (Number(answer) === Number(modules[index].correctIndex) ? 1 : 0), 0);
  const score = Math.round(correct / modules.length * 100);
  const passed = score >= 70;
  if (passed) {
    await recordAuthorCourseProgress(
      session.profile.id,
      course.slug,
      authorCheckpointProgressSlug(course.slug, unit),
      score,
    );
  }
  quizResults.set(`author-course:${course.slug}:checkpoint:${unit}`, { score, correct, total: modules.length, saved: passed });
  await render();
}

function diagram(type) {
  if (type === 'execution-flow') return `<div class="card diagram"><h3>Diagram: How Python executes your code</h3><div class="grid three"><p class="notice">Source code</p><p class="notice">Python interpreter</p><p class="notice">Terminal output</p></div></div>`;
  if (type === 'memory-model') return `<div class="card diagram"><h3>Diagram: Variables and object references</h3><div class="grid two"><p class="notice">reg_no → str object</p><p class="notice">level → int object</p></div></div>`;
  return '';
}

function quizView(lesson, completedSlugs) {
  const checkpoint = lesson.kind === 'checkpoint';
  const alreadyCompleted = completedSlugs.includes(lesson.slug);
  const result = quizResults.get(lesson.slug);
  if (result) {
    const passed = !checkpoint || result.score >= 70;
    const next = nextLesson(lesson);
    return `<section class="card quiz-card"><h2>${checkpoint ? 'Unit checkpoint assessment' : 'Module practice quiz'}</h2><div class="result-box ${checkpoint && !passed ? 'failed' : ''}">
      <strong>Score: ${result.score}% (${result.correct}/${lesson.quiz.length}) · ${checkpoint ? passed ? 'Passed' : 'Retry checkpoint' : 'Practice complete'}</strong>
      ${result.saving ? '<p>Saving progress…</p>' : ''}
      ${result.error ? `<p class="form-error" role="alert">${escapeHtml(result.error)}</p>${button('retry-quiz-save', 'Retry saving progress', 'button secondary')}` : ''}
      ${result.saved || alreadyCompleted ? `<p>${checkpoint ? 'Your checkpoint is recorded.' : 'Your practice completion is recorded.'}</p>${passed && next ? link('lesson', 'Continue →', 'button', { slug: next.slug }) : ''}` : ''}
      ${checkpoint && !passed ? button('retry-quiz', 'Retake checkpoint', 'button secondary') : ''}
    </div>${lesson.quiz.map((question, index) => `<div class="question"><p class="question-title">${index + 1}. ${escapeHtml(question.question)}</p><p class="meta">Correct answer: ${escapeHtml(question.options[question.correctIndex])}</p><p class="meta">${escapeHtml(question.explanation)}</p></div>`).join('')}</section>`;
  }
  return `<section class="card quiz-card"><h2>${checkpoint ? 'Unit checkpoint assessment' : 'Module practice quiz'}</h2><p class="intro">${checkpoint ? 'Pass with at least 70% to unlock the next unit.' : 'Practice is encouraged; this quiz does not block the next module.'}</p>
    <form data-form="quiz" data-lesson="${escapeHtml(lesson.slug)}">
      ${lesson.quiz.map((question, index) => `<fieldset class="question"><legend class="question-title">${index + 1}. ${escapeHtml(question.question)}</legend><div class="answer-list">${question.options.map((option, optionIndex) => `<label class="answer-option"><input type="radio" name="q${index}" value="${optionIndex}" required>${escapeHtml(option)}</label>`).join('')}</div></fieldset>`).join('')}
      <button class="button" type="submit">${checkpoint ? 'Submit checkpoint (70% to pass)' : 'Submit practice quiz'}</button>
      ${alreadyCompleted ? '<p class="form-hint">This lesson has already been saved. Repeating the quiz will not create duplicate progress.</p>' : ''}
    </form>
  </section>`;
}

function nextLesson(lesson) {
  const inTrack = LESSONS.filter((item) => item.trackSlug === lesson.trackSlug);
  return inTrack[inTrack.findIndex((item) => item.slug === lesson.slug) + 1] ?? null;
}

async function lessonPage(slug) {
  const lesson = LESSONS.find((item) => item.slug === slug);
  if (!lesson) return notFoundPage();
  try {
    const session = await loadPortalSession();
    if (!await academyAccess(session)) return null;
    const progress = await loadProgress(session.profile.id);
    const completedSlugs = progress.map((item) => item.lesson_slug);
    const inTrack = LESSONS.filter((item) => item.trackSlug === lesson.trackSlug);
    const previousCheckpoint = lesson.unitNumber > 1 ? inTrack.find((item) => item.kind === 'checkpoint' && item.unitNumber === lesson.unitNumber - 1) : null;
    const missingModule = lesson.kind === 'checkpoint' ? inTrack.find((item) => item.kind !== 'checkpoint' && item.unitNumber === lesson.unitNumber && !completedSlugs.includes(item.slug)) : null;
    const lockTarget = previousCheckpoint && !completedSlugs.includes(previousCheckpoint.slug) ? previousCheckpoint : missingModule;
    if (lockTarget) return portalLayout(session, 'academy', `<div class="card"><span class="badge muted-badge">Unit locked</span><h1 class="page-title">Complete the required work first</h1><p class="intro">${lockTarget.kind === 'checkpoint' ? `Pass ${escapeHtml(lockTarget.title)} with at least 70% to unlock this unit.` : `Complete the module ${escapeHtml(lockTarget.title)} before taking this checkpoint.`}</p>${link('lesson', 'Open required lesson →', 'button', { slug: lockTarget.slug })}</div>`);

    const track = TRACKS.find((item) => item.slug === lesson.trackSlug);
    const sectionHtml = lesson.sections.map((section) => `<section class="lesson-section"><h2>${escapeHtml(section.heading)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}${section.code ? `<pre><code>${escapeHtml(section.code)}</code></pre>` : ''}</section>`).join('');
    const objectives = lesson.objectives.map((objective) => `<li>${escapeHtml(objective)}</li>`).join('');
    const summary = lesson.summaryParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
    const next = nextLesson(lesson);
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug: lesson.trackSlug })}
      <p class="eyebrow">${escapeHtml(track?.title || 'Academy')} · ${lesson.kind === 'checkpoint' ? 'Unit checkpoint' : escapeHtml(lesson.module)}</p>
      <h1 class="page-title">${escapeHtml(lesson.title)}</h1><div class="meta" style="margin-bottom:18px">${escapeHtml(lesson.duration)} · XP awards disabled</div>
      <article class="card lesson-content">
        <section class="objective-box"><h3>Learning objectives</h3><ul class="simple-list">${objectives}</ul></section>
        ${sectionHtml}${diagram(lesson.diagram)}
        <section class="lab-box"><h3>Practical hands-on lab</h3><p>${escapeHtml(lesson.labTask)}</p></section>
        <section class="summary-box"><h3>Study summary</h3>${summary}</section>
      </article>
      ${quizView(lesson, completedSlugs)}
      <div class="split" style="margin-top:16px">${link('track', 'Course syllabus', 'back-link', { slug: lesson.trackSlug })}${next && completedSlugs.includes(lesson.slug) ? link('lesson', 'Next lesson →', 'button', { slug: next.slug }) : ''}</div>
    `);
  } catch (error) {
    return authFailure(error);
  }
}

function authFailure(error) {
  if (error instanceof Error && /not signed in|session|auth/i.test(error.message)) {
    navigate('login');
    return null;
  }
  return `<main class="page container"><div class="card"><h1 class="page-title">Portal unavailable</h1><p class="form-error" role="alert">${escapeHtml(error instanceof Error ? error.message : 'The request could not be completed.')}</p>${link('home', 'Return to the public site', 'button')}</div></main>`;
}

function setMessage(form, text, isError = false) {
  const target = form.querySelector('[data-form-message]');
  if (target) target.innerHTML = `<p class="${isError ? 'form-error' : 'form-success'}" role="${isError ? 'alert' : 'status'}">${escapeHtml(text)}</p>`;
}

function setActionMessage(text, isError = false) {
  const target = document.querySelector('[data-action-message]');
  if (target) target.innerHTML = `<p class="${isError ? 'form-error' : 'form-success'}" role="${isError ? 'alert' : 'status'}">${escapeHtml(text)}</p>`;
}

async function handleLogin(form) {
  await initializeBackend();
  if (!supabase) return setMessage(form, backendProblem || 'Supabase is not configured.', true);
  const values = new FormData(form);
  const email = String(values.get('email') || '').trim();
  const password = String(values.get('password') || '');
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    navigate('portal');
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'Sign-in failed.', true);
  } finally {
    submit.disabled = false;
  }
}

async function handleSignup(form) {
  await initializeBackend();
  if (!supabase) return setMessage(form, backendProblem || 'Supabase is not configured.', true);
  const values = new FormData(form);
  const fullName = String(values.get('fullName') || '').trim();
  const email = String(values.get('email') || '').trim();
  const password = String(values.get('password') || '');
  const confirmation = String(values.get('confirmation') || '');
  if (fullName.length < 2 || fullName.length > 120) return setMessage(form, 'Enter a name between 2 and 120 characters.', true);
  if (password.length < 12) return setMessage(form, 'Use a password with at least 12 characters.', true);
  if (password !== confirmation) return setMessage(form, 'The passwords do not match.', true);

  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName, signup_flow: 'student-portal' },
        emailRedirectTo: `${location.origin}${location.pathname}?page=login`,
      },
    });
    if (error) throw error;
    if (data.session) {
      navigate('portal');
      return;
    }
    setMessage(form, 'Account created. Check your email and confirm the address if required by the portal, then sign in.');
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'Account creation failed.', true);
  } finally {
    submit.disabled = false;
  }
}

async function handlePasswordResetRequest(form) {
  await initializeBackend();
  if (!supabase) return setMessage(form, backendProblem || 'Supabase is not configured.', true);
  const email = String(new FormData(form).get('email') || '').trim();
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${location.origin}${location.pathname}?page=reset-password`,
    });
    if (error) throw error;
    setMessage(form, 'If this address belongs to an invited account, reset instructions have been sent.');
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'The request could not be completed.', true);
  }
}

async function handlePasswordUpdate(form) {
  await initializeBackend();
  if (!supabase) return setMessage(form, backendProblem || 'Supabase is not configured.', true);
  const values = new FormData(form);
  const password = String(values.get('password') || '');
  const confirmation = String(values.get('confirmation') || '');
  if (password.length < 12) return setMessage(form, 'Use at least 12 characters.', true);
  if (password !== confirmation) return setMessage(form, 'The passwords do not match.', true);
  try {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    setMessage(form, 'Password updated. Return to sign in.');
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'Password update failed.', true);
  }
}

async function handleProvisionStudent(form) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may provision student profiles.');
  const values = new FormData(form);
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { data, error } = await supabase.rpc('provision_student_profile', {
      target_user_id: String(values.get('userId')).trim(),
      student_full_name: String(values.get('fullName')).trim(),
      requested_intake_year: Number(values.get('year')),
      requested_department_code: String(values.get('department')),
    });
    if (error) throw error;
    setMessage(form, `Student profile created. Admission number: ${data}`);
    form.reset();
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'Student provisioning failed.', true);
  } finally {
    submit.disabled = false;
  }
}

async function handlePortalInvitation(form, inviteType) {
  const session = await loadPortalSession();
  if (inviteType === 'super-admin' && session.role !== 'Super Admin') {
    throw new Error('Only a Super Admin may invite another Super Admin.');
  }
  if (inviteType === 'academy-external' && !session.capabilities.inviteAcademyLearners) {
    throw new Error('Your role is not authorized to invite external Academy learners.');
  }
  const values = new FormData(form);
  if (inviteType === 'academy-external' && values.get('verified') !== 'on') {
    throw new Error('Confirm that you have permission to invite this person.');
  }
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { data, error } = await supabase.functions.invoke('invite-portal-user', {
      body: {
        inviteType,
        fullName: String(values.get('fullName') || '').trim(),
        email: String(values.get('email') || '').trim(),
      },
    });
    if (error) {
      let message = error.message;
      if (error.context && typeof error.context.json === 'function') {
        try {
          const response = await error.context.json();
          if (typeof response.error === 'string') message = response.error;
        } catch {
          message = error.message;
        }
      }
      throw new Error(message);
    }
    setMessage(form, data?.message || 'Invitation sent. Ask the recipient to check their email.');
    form.reset();
  } finally {
    submit.disabled = false;
  }
}

async function handleSaveHomepage(form) {
  const session = await loadPortalSession();
  if (!session.capabilities.manageHomepage) throw new Error('Only the Super Admin or designated homepage editor may publish changes.');
  const values = new FormData(form);
  const homepage = {
    content_type: 'page',
    slug: 'home',
    title: String(values.get('title') || '').trim(),
    subtitle: String(values.get('subtitle') || '').trim(),
    body: String(values.get('body') || '').trim(),
    status: 'published',
    publish_at: null,
    updated_by: session.user.id,
    updated_at: new Date().toISOString(),
  };
  const contentId = String(values.get('contentId') || '');
  const result = contentId
    ? await supabase.from('portal_content').update(homepage).eq('id', contentId).select('id').single()
    : await supabase.from('portal_content').insert({ ...homepage, created_by: session.user.id }).select('id').single();
  if (result.error) throw result.error;
  form.elements.contentId.value = result.data.id;
  setMessage(form, 'Homepage changes are published. Refresh the public home page to see them.');
}

function makeCourseSlug(value) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 53).replace(/-$/g, '');
}

async function handleSaveAcademyCourse(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director'])) {
    throw new Error('Only Academy managers may save authored courses.');
  }
  if (form.dataset.courseStatus === 'published'
      && !window.confirm('Saving changes will move this published course to draft. Learners will not see it until it is published again. Continue?')) {
    return;
  }
  const values = new FormData(form);
  const enteredSlug = makeCourseSlug(String(values.get('slug') || ''));
  const slug = `author-${enteredSlug}`.slice(0, 60).replace(/-$/g, '');
  const code = String(values.get('code') || '').trim().toUpperCase();
  const title = String(values.get('title') || '').trim();
  const description = String(values.get('description') || '').trim();
  const modules = [...form.querySelectorAll('[data-course-module]')].map((row) => ({
    title: row.querySelector('[name="moduleTitle"]').value.trim(),
    content: row.querySelector('[name="moduleContent"]').value.trim(),
    practice: row.querySelector('[name="modulePractice"]').value.trim(),
    question: row.querySelector('[name="moduleQuestion"]').value.trim(),
    options: [0, 1, 2, 3].map((index) => row.querySelector(`[name="moduleOption${index}"]`).value.trim()),
    correctIndex: Number(row.querySelector('[name="moduleCorrectIndex"]').value),
    explanation: row.querySelector('[name="moduleExplanation"]').value.trim(),
  }));
  if (enteredSlug.length < 3 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(enteredSlug)) {
    throw new Error('Use a course URL key with lowercase letters, numbers and single hyphens.');
  }
  if (TRACKS.some((track) => track.slug === slug)) {
    throw new Error('That course URL key is already used by an Academy course.');
  }
  if (TRACKS.some((track) => track.code.toLowerCase() === code.toLowerCase())) {
    throw new Error('That course code is already used by an Academy course.');
  }
  if (modules.length > 30) throw new Error('A course may contain no more than 30 modules.');
  const row = {
    slug,
    code,
    title,
    department: String(values.get('department')),
    description,
    level: String(values.get('level')),
    modules,
    status: 'draft',
    updated_by: session.user.id,
  };
  const courseId = form.dataset.courseId;
  const result = courseId
    ? await supabase.from('academy_author_courses').update(row).eq('id', courseId).select('id').single()
    : await supabase.from('academy_author_courses').insert({ ...row, created_by: session.user.id }).select('id').single();
  if (result.error) throw result.error;
  history.replaceState({}, '', pageUrl('feature', { slug: 'academy-course-builder', courseId: result.data.id }));
  await render();
  setActionMessage('Course draft saved. Complete all 20–30 module lessons, practices and knowledge checks before publishing.');
}

async function publishAcademyCourse(courseId) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director'])) {
    throw new Error('Only Academy managers may publish courses.');
  }
  const { error } = await supabase.rpc('publish_academy_author_course', { requested_course_id: courseId });
  if (error) throw error;
  await render();
  setActionMessage('Course published to the Academy. Learners with Academy access can now open it.');
}

async function handleSaveExecutivePosition(form) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may manage executive positions.');
  const values = new FormData(form);
  const positionId = form.dataset.positionId || crypto.randomUUID();
  const photo = values.get('photo');
  const previousPhotoPath = String(values.get('photoPath') || '');
  let photoPath = previousPhotoPath;
  let uploadedPhotoPath = '';
  if (photo instanceof File && photo.size) {
    if (photo.size > 5 * 1024 * 1024) throw new Error('Executive portraits must be 5 MB or smaller.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(photo.type)) {
      throw new Error('Choose a JPG, PNG or WebP portrait.');
    }
    photoPath = `${positionId}/${crypto.randomUUID()}`;
    const { error } = await supabase.storage.from('nacos-executive-photos').upload(photoPath, photo, {
      contentType: photo.type,
      cacheControl: '3600',
      upsert: false,
    });
    if (error) throw error;
    uploadedPhotoPath = photoPath;
  }

  const row = {
    title: String(values.get('title') || '').trim(),
    holder_user_id: String(values.get('holderUserId') || ''),
    holder_full_name: String(values.get('holderFullName') || '').trim(),
    photo_path: photoPath || null,
    display_order: Number(values.get('displayOrder')),
    is_active: true,
    can_manage_homepage: values.get('canManageHomepage') === 'on',
    can_invite_academy_learners: values.get('canInviteAcademyLearners') === 'on',
    can_appoint_class_reps: values.get('canAppointClassReps') === 'on',
    updated_at: new Date().toISOString(),
  };
  const result = form.dataset.positionId
    ? await supabase.from('executive_positions').update(row).eq('id', positionId).select('id').single()
    : await supabase.from('executive_positions').insert({ ...row, id: positionId, created_by: session.user.id }).select('id').single();
  if (result.error) {
    if (uploadedPhotoPath) {
      const { error: cleanupError } = await supabase.storage.from('nacos-executive-photos').remove([uploadedPhotoPath]);
      if (cleanupError) {
        throw new Error(`${result.error.message}. The new portrait could not be cleaned up: ${cleanupError.message}`);
      }
    }
    throw result.error;
  }
  let cleanupWarning = '';
  if (uploadedPhotoPath && previousPhotoPath && previousPhotoPath !== uploadedPhotoPath) {
    const { error: cleanupError } = await supabase.storage.from('nacos-executive-photos').remove([previousPhotoPath]);
    if (cleanupError) cleanupWarning = ` The previous portrait could not be removed: ${cleanupError.message}`;
  }
  form.dataset.positionId = result.data.id;
  form.elements.photoPath.value = photoPath;
  const submit = form.querySelector('[type="submit"]');
  submit.textContent = 'Save position';
  setMessage(form, `Executive position saved. Refresh this page to see the updated directory list.${cleanupWarning}`);
}

async function deactivateExecutivePosition(positionId) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may remove executive positions.');
  const { error } = await supabase.from('executive_positions')
    .update({ is_active: false, updated_at: new Date().toISOString() })
    .eq('id', positionId);
  if (error) throw error;
  await render();
}

async function handleAppointClassRep(form) {
  const session = await loadPortalSession();
  if (!session.capabilities.appointClassReps) throw new Error('Your role is not authorized to appoint class representatives.');
  const values = new FormData(form);
  const { error } = await supabase.from('class_representatives').insert({
    student_id: String(values.get('studentId')),
    department: String(values.get('department')),
    academic_level: String(values.get('level')),
    academic_session: String(values.get('academicSession')).trim(),
    appointed_by: session.user.id,
  });
  if (error) throw error;
  setMessage(form, 'Class representative appointed. The verified student and cohort are recorded.');
  form.reset();
}

async function handleSaveClassGroupLink(form) {
  const session = await loadPortalSession();
  const representativeId = form.dataset.representativeId;
  const values = new FormData(form);
  const label = String(values.get('label') || '').trim();
  let url;
  try {
    url = new URL(String(values.get('url') || '').trim());
  } catch {
    throw new Error('Enter a valid HTTPS group invite link.');
  }
  if (url.protocol !== 'https:' || label.length < 2 || label.length > 80) {
    throw new Error('Use an HTTPS group invite link and a label between 2 and 80 characters.');
  }
  const { error } = await supabase.from('class_group_links').upsert({
    class_representative_id: representativeId,
    label,
    url: url.toString(),
    updated_by: session.user.id,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'class_representative_id' });
  if (error) throw error;
  await render();
  setActionMessage('Class group link saved. It is visible only to the assigned cohort and NACOS leaders.');
}

async function removeClassRepresentative(representativeId) {
  const session = await loadPortalSession();
  if (!session.capabilities.appointClassReps) throw new Error('Your role is not authorized to remove class representative appointments.');
  const { error } = await supabase.from('class_representatives')
    .update({ is_active: false })
    .eq('id', representativeId);
  if (error) throw error;
  await render();
}

async function handlePromoteStudentCohort(form) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may apply cohort promotions.');
  const values = new FormData(form);
  if (values.get('verified') !== 'on') throw new Error('Review the official results before promoting a cohort.');
  const { data, error } = await supabase.rpc('promote_student_cohort', {
    requested_department: String(values.get('department')),
    requested_current_level: String(values.get('currentLevel')),
    requested_current_session: String(values.get('currentSession')).trim(),
    next_session: String(values.get('nextSession')).trim(),
    promotion_reason: String(values.get('reason')).trim(),
  });
  if (error) throw error;
  setMessage(form, `${data} student${data === 1 ? '' : 's'} promoted. The change and review reason are recorded in promotion history.`);
}

async function handleAssignRole(form) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may assign portal roles.');
  const values = new FormData(form);
  const role = String(values.get('role') || '');
  const reason = String(values.get('reason') || '').trim();
  if (!PORTAL_ROLES.includes(role)) throw new Error('Choose a valid portal role.');
  if (reason.length < 8) throw new Error('Enter an audit reason of at least 8 characters.');
  const { error } = await supabase.from('user_roles').insert({
    user_id: String(values.get('userId')),
    role,
    assigned_by: session.user.id,
    assignment_reason: reason,
  });
  if (error) throw error;
  await render();
}

async function changeAccountStatus(userId, nextStatus) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may change account status.');
  if (!['active', 'suspended'].includes(nextStatus)) throw new Error('Choose a valid account status.');
  const { error } = await supabase.from('profiles').update({ account_status: nextStatus }).eq('id', userId);
  if (error) throw error;
  await render();
}

async function sendPasswordReset(userId) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may request another account’s password reset.');
  const { data, error } = await supabase.functions.invoke('send-password-reset', {
    body: { targetUserId: userId },
  });
  if (error) {
    let message = error.message;
    if (error.context && typeof error.context.json === 'function') {
      try {
        const response = await error.context.json();
        if (typeof response.error === 'string') message = response.error;
      } catch {
        message = error.message;
      }
    }
    throw new Error(message);
  }
  setActionMessage(data?.message || 'Password reset instructions were sent.');
}

async function removeUserRole(userId, role) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may remove portal roles.');
  if (!PORTAL_ROLES.includes(role)) throw new Error('Choose a valid portal role.');
  const { error } = await supabase.from('user_roles').delete().eq('user_id', userId).eq('role', role);
  if (error) throw error;
  await render();
}

async function handleAcademyDecision(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin', 'Software Director', 'Assistant Software Director'])) {
    throw new Error('Your role cannot review Academy access requests.');
  }
  const values = new FormData(form);
  const status = String(values.get('status') || '');
  const reason = String(values.get('reason') || '').trim();
  if (!['approved', 'denied'].includes(status)) throw new Error('Choose approve or deny.');
  if (reason.length < 8) throw new Error('Enter a decision reason of at least 8 characters.');
  const { error } = await supabase.from('academy_enrollments').update({
    status,
    decided_at: new Date().toISOString(),
    decided_by: session.user.id,
    decision_reason: reason,
  }).eq('id', form.dataset.enrollmentId);
  if (error) throw error;
  await render();
}

async function requestAcademyAccess(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student')) throw new Error('Only Student accounts may request Academy access.');
  const values = new FormData(form);
  const applicantType = String(values.get('applicantType') || '');
  const fullName = String(values.get('fullName') || '').trim();
  const email = String(session.user.email || '').trim().toLowerCase();
  const department = String(values.get('department') || '');
  const currentLevel = String(values.get('currentLevel') || '');
  const admissionNumber = String(values.get('admissionNumber') || '').trim();
  const academicSession = String(values.get('academicSession') || '').trim();
  const statement = String(values.get('statement') || '').trim();
  const departments = ['Computer Science', 'Software Engineering', 'Cybersecurity', 'External learner'];
  const levels = ['100', '200', '300', '400', '500', 'External learner', 'Not applicable'];
  if (!['nacos-student', 'external-learner'].includes(applicantType)) throw new Error('Choose a valid applicant type.');
  if (fullName.length < 2 || fullName.length > 120) throw new Error('Enter a name between 2 and 120 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Your account needs a valid email address to apply.');
  if (!departments.includes(department) || !levels.includes(currentLevel)) throw new Error('Choose a valid department and current level.');
  if (applicantType === 'nacos-student'
      && (!['Computer Science', 'Software Engineering', 'Cybersecurity'].includes(department)
        || !['100', '200', '300', '400', '500'].includes(currentLevel))) {
    throw new Error('NACOS student applications require a department and current level.');
  }
  if ((admissionNumber && !/^[0-9]{10}$/.test(admissionNumber)) || academicSession.length > 20) {
    throw new Error('Use the 10-digit NACOS admission format or leave the number blank for external learners.');
  }
  if (statement.length < 20 || statement.length > 1000) throw new Error('Write an application statement between 20 and 1000 characters.');
  const { error } = await supabase.from('academy_enrollments').upsert({
    user_id: session.profile.id,
    track_slug: 'academy-access',
    status: 'pending',
    requested_at: new Date().toISOString(),
    decided_at: null,
    decided_by: null,
    decision_reason: null,
    application_details: {
      fullName,
      email,
      applicantType,
      department,
      admissionNumber,
      currentLevel,
      academicSession,
      statement,
    },
  }, { onConflict: 'user_id,track_slug' });
  if (error) throw error;
  await render();
}

async function savePortalMenuVisibility(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Super Admin')) throw new Error('Only a Super Admin may change portal menu visibility.');
  const visibleSlugs = new Set(new FormData(form).getAll('visibleFeature').map(String));
  const updatedAt = new Date().toISOString();
  const settings = PORTAL_FEATURES
    .filter((feature) => feature.slug !== 'portal-menu-settings')
    .map((feature) => ({
      feature_slug: feature.slug,
      is_visible: visibleSlugs.has(feature.slug),
      updated_by: session.user.id,
      updated_at: updatedAt,
    }));
  const { error } = await supabase.from('portal_feature_settings')
    .upsert(settings, { onConflict: 'feature_slug' });
  if (error) throw error;
  await loadPortalMenuVisibility();
  await render();
  setActionMessage('Global menu visibility saved. Hidden items no longer appear in portal navigation or dashboards.');
}

async function saveQuizResult(lesson, result) {
  if (result.saving) return;
  result.saving = true;
  result.error = '';
  quizResults.set(lesson.slug, result);
  await render();

  try {
    const session = await loadPortalSession();
    const requiresPass = lesson.kind === 'checkpoint';
    if (!requiresPass || result.score >= 70) {
      const { error } = await supabase.from('progress').insert({
        user_id: session.profile.id,
        track_slug: lesson.trackSlug,
        lesson_slug: lesson.slug,
        quiz_score: result.score,
      });
      if (error && error.code !== '23505') result.error = error.message;
      else result.saved = true;
    }
  } catch (error) {
    result.error = error instanceof Error ? error.message : 'Progress could not be saved.';
  }
  result.saving = false;
  quizResults.set(lesson.slug, result);
  await render();
}

async function handleQuiz(form) {
  const lesson = LESSONS.find((item) => item.slug === form.dataset.lesson);
  if (!lesson) throw new Error('This lesson could not be found.');
  const values = new FormData(form);
  const answers = lesson.quiz.map((_, index) => values.get(`q${index}`));
  if (answers.some((answer) => answer === null)) return setMessage(form, 'Answer every question before submitting.', true);
  const correct = answers.reduce((count, answer, index) => count + (Number(answer) === lesson.quiz[index].correctIndex ? 1 : 0), 0);
  const result = { correct, score: Math.round(correct / lesson.quiz.length * 100), saved: false, saving: false, error: '' };
  const session = await loadPortalSession();
  const progress = await loadProgress(session.profile.id);
  if (progress.some((item) => item.lesson_slug === lesson.slug)) result.saved = true;
  quizResults.set(lesson.slug, result);
  if (lesson.kind !== 'checkpoint' || result.score >= 70 || result.saved) await saveQuizResult(lesson, result);
  else await render();
}

async function render() {
  const { page, params } = currentRoute();
  document.title = page === 'home' ? 'NACOS UDUS Digital Campus' : `${page.replaceAll('-', ' ')} · NACOS UDUS`;
  app.innerHTML = '<main class="loading-screen" aria-live="polite">Loading…</main>';

  if (['portal', 'profile', 'feature', 'academy', 'track', 'lesson', 'course-module', 'course-checkpoint'].includes(page)) {
    try {
      const session = await loadPortalSession();
      if (!session) {
        navigate('login');
        return;
      }
      await loadPortalMenuVisibility();
    } catch (error) {
      app.innerHTML = authFailure(error);
      return;
    }
  }

  let html;
  if (page === 'home') html = await homePage();
  else if (page === 'login') html = loginPage(params.get('mode'));
  else if (page === 'reset-password') html = resetPasswordPage();
  else if (page === 'academy') html = await academyHome();
  else if (page === 'track') html = await trackPage(params.get('slug') || '');
  else if (page === 'lesson') html = await lessonPage(params.get('slug') || '');
  else if (page === 'course-module') html = await authorCourseModulePage(params.get('slug') || '', params.get('index') || '');
  else if (page === 'course-checkpoint') html = await authorCourseCheckpointPage(params.get('slug') || '', params.get('unit') || '');
  else if (page === 'portal' || page === 'profile' || page === 'feature') {
    try {
      const session = await loadPortalSession();
      if (!session) {
        navigate('login');
        return;
      }
      if (page === 'portal') html = await portalDashboard(session);
      else if (page === 'profile') html = profilePage(session);
      else html = await portalFeaturePage(session, params.get('slug') || '');
    } catch (error) {
      html = authFailure(error);
    }
  } else if (page === 'executives') html = await executiveDirectoryPage();
  else if (PUBLIC_PAGES[page]) html = publicContentPage(page);
  else html = notFoundPage();

  if (typeof html === 'string') app.innerHTML = html;
}

function navigate(page, values = {}) {
  history.pushState({}, '', pageUrl(page, values));
  void render();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

app.addEventListener('click', async (event) => {
  const anchor = event.target.closest('a[data-route]');
  if (anchor && anchor.origin === location.origin) {
    event.preventDefault();
    history.pushState({}, '', anchor.href);
    await render();
    window.scrollTo({ top: 0, behavior: 'instant' });
    return;
  }

  const action = event.target.closest('[data-action]')?.dataset.action;
  if (!action) return;
  try {
    if (action === 'toggle-sidebar' || action === 'close-sidebar') {
      const sidebar = document.querySelector('#portal-sidebar');
      const open = action === 'toggle-sidebar' && !sidebar?.classList.contains('is-open');
      sidebar?.classList.toggle('is-open', open);
      document.querySelector('.sidebar-scrim')?.classList.toggle('is-open', open);
      document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', String(open));
      return;
    }
    if (action === 'toggle-reset') {
      const reset = currentRoute().params.get('mode') !== 'reset';
      navigate('login', reset ? { mode: 'reset' } : {});
    } else if (action === 'sign-out') {
      await initializeBackend();
      if (!supabase) throw new Error(backendProblem);
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      quizResults.clear();
      navigate('home');
    } else if (action === 'change-account-status') {
      const target = event.target.closest('[data-user-id]');
      const nextStatus = target.dataset.nextStatus;
      if (window.confirm(`Change this account to ${nextStatus}?`)) {
        await changeAccountStatus(target.dataset.userId, nextStatus);
      }
    } else if (action === 'send-password-reset') {
      const target = event.target.closest('[data-user-id]');
      if (target && window.confirm(`Send a password reset email to ${target.dataset.userName}?`)) {
        await sendPasswordReset(target.dataset.userId);
      }
    } else if (action === 'remove-role') {
      const target = event.target.closest('[data-user-id]');
      if (window.confirm(`Remove the ${target.dataset.role} role from this account?`)) {
        await removeUserRole(target.dataset.userId, target.dataset.role);
      }
    } else if (action === 'deactivate-executive-position') {
      const positionId = event.target.closest('[data-position-id]')?.dataset.positionId;
      if (positionId && window.confirm('Remove this position from the active NACOS leadership directory? The history will be retained.')) {
        await deactivateExecutivePosition(positionId);
      }
    } else if (action === 'remove-class-representative') {
      const representativeId = event.target.closest('[data-representative-id]')?.dataset.representativeId;
      if (representativeId && window.confirm('Remove this class representative appointment? The history will be retained.')) {
        await removeClassRepresentative(representativeId);
      }
    } else if (action === 'add-course-module') {
      const list = document.querySelector('#course-module-list');
      const rows = list?.querySelectorAll('[data-course-module]') ?? [];
      if (rows.length >= 30) throw new Error('A course may contain no more than 30 modules.');
      list.insertAdjacentHTML('beforeend', authorCourseModuleEditor({}, rows.length));
      updateCourseModuleIndicators();
    } else if (action === 'remove-course-module') {
      event.target.closest('[data-course-module]')?.remove();
      updateCourseModuleIndicators();
    } else if (action === 'publish-academy-course') {
      const courseId = event.target.closest('[data-course-id]')?.dataset.courseId;
      if (courseId && window.confirm('Publish this course to learners? It must contain 20–30 complete modules with practice and knowledge checks.')) {
        await publishAcademyCourse(courseId);
      }
    } else if (action === 'retry-quiz') {
      const slug = currentRoute().params.get('slug');
      quizResults.delete(slug);
      await render();
    } else if (action === 'retry-quiz-save') {
      const lesson = LESSONS.find((item) => item.slug === currentRoute().params.get('slug'));
      const result = lesson && quizResults.get(lesson.slug);
      if (lesson && result) await saveQuizResult(lesson, result);
    } else if (action === 'filter') {
      activeCourseCategory = event.target.closest('[data-filter]').dataset.filter;
      filterCourses();
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The request could not be completed.';
    const target = document.querySelector('[data-action-message]');
    if (target) target.innerHTML = `<p class="form-error" role="alert">${escapeHtml(message)}</p>`;
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id === 'course-search') {
    filterCourses();
    return;
  }
  if (event.target.id === 'audit-search') {
    const query = event.target.value.trim().toLowerCase();
    document.querySelectorAll('.audit-row').forEach((row) => {
      row.hidden = !row.dataset.search.includes(query);
    });
    return;
  }
  if (event.target.name === 'moduleTitle') {
    const module = event.target.closest('[data-course-module]');
    const summary = module?.querySelector('summary');
    if (summary) summary.textContent = `Module ${Number(module.dataset.moduleIndex) + 1}: ${event.target.value || 'Add a module title'}`;
  }
});

app.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  try {
    const handler = {
      login: handleLogin,
      signup: handleSignup,
      'password-reset-request': handlePasswordResetRequest,
      'password-update': handlePasswordUpdate,
      'provision-student': handleProvisionStudent,
      'promote-student-cohort': handlePromoteStudentCohort,
      'invite-super-admin': (form) => handlePortalInvitation(form, 'super-admin'),
      'invite-academy-learner': (form) => handlePortalInvitation(form, 'academy-external'),
      'assign-role': handleAssignRole,
      'save-executive-position': handleSaveExecutivePosition,
      'save-homepage': handleSaveHomepage,
      'save-academy-course': handleSaveAcademyCourse,
      'appoint-class-rep': handleAppointClassRep,
      'save-class-group-link': handleSaveClassGroupLink,
      'author-course-module-quiz': handleAuthorCourseModuleQuiz,
      'author-course-checkpoint': handleAuthorCourseCheckpoint,
      'academy-decision': handleAcademyDecision,
      'request-academy-access': requestAcademyAccess,
      'save-portal-menu-visibility': savePortalMenuVisibility,
      quiz: handleQuiz,
    }[form.dataset.form];
    if (handler) await handler(form);
  } catch (error) {
    setMessage(form, error instanceof Error ? error.message : 'The request could not be completed.', true);
  }
});

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelector('#portal-sidebar')?.classList.remove('is-open');
  document.querySelector('.sidebar-scrim')?.classList.remove('is-open');
  document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
});

window.addEventListener('popstate', () => void render());
void initializeBackend();
void render();
