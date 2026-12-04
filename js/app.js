import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config.js';
import { parseAdmissionNumber } from './data/admission.js';
import { createQuestionDrafts, extractPdfText, createEnhancedQuestionDrafts, getGenerationMethods, getQuestionTypes, validateQuestionDraft } from './data/pdfQuestions.js';
import { normalizeGoogleDriveShareUrl } from './data/googleDrive.js';
import { normalizeClassInviteUrl, safeInternalHref } from './data/externalUrls.js';
import { ACADEMY_WEEKS, LESSONS, TRACKS } from './data/courses.js';
import { isPortalFeatureVisible, PORTAL_FEATURES, PORTAL_ROLES } from './data/portal.js';
import { PUBLIC_PAGES } from './data/publicSite.js';

const app = document.querySelector('#app');
const quizResults = new Map();
let supabase = null;
let backendProblem = '';
let backendPromise;
let activeCourseCategory = 'all';
let portalMenuVisibility = new Map();
let cbtDraft = null;
let cbtCountdownTimer = null;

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
  let homepage = null;
  let homepageError = '';
  await initializeBackend();
  if (supabase) {
    const { data, error } = await supabase.from('portal_content')
      .select('title, subtitle, body, publish_at, hero_eyebrow, hero_highlight, hero_animation, hero_background_style, hero_background_image, primary_cta_label, primary_cta_page, secondary_cta_label, secondary_cta_page, announcement_notice, visible_sections, featured_tiles, stats_section_enabled, stats, testimonials_section_enabled, testimonials, executive_showcase_enabled, executive_showcase_limit, executive_showcase_layout, featured_courses_section_enabled, featured_courses_limit, four_d_enabled, four_d_intensity')
      .eq('content_type', 'page')
      .eq('slug', 'home')
      .eq('status', 'published')
      .maybeSingle();
    if (error) homepageError = error.message;
    else if (!data?.publish_at || Date.parse(data.publish_at) <= Date.now()) homepage = data;
  }

  const hp = homepage || {};
  const visibleSections = hp.visible_sections || ['highlights', 'departments'];
  const featuredTiles = hp.featured_tiles || [
    { icon: 'N', title: 'NACOS Academy', description: 'Structured computing courses with practice modules and checkpoints.' },
    { icon: 'S', title: 'Student services', description: 'Verified student accounts and cohort-restricted class group links.' },
    { icon: 'C', title: 'NACOS leadership', description: 'View executive offices and verified office holders.' },
    { icon: 'P', title: 'Privacy by design', description: 'Private student information is available only to authorized users.' }
  ];
  const stats = hp.stats || [
    { icon: '👥', label: 'Active Students', value: '2,500+' },
    { icon: '📚', label: 'Courses Available', value: '15+' },
    { icon: '🎓', label: 'Executive Leaders', value: '12' },
    { icon: '🏛️', label: 'Departments', value: '3' }
  ];
  const testimonials = hp.testimonials || [
    { quote: 'The NACOS Digital Campus transformed my learning experience. The structured courses and hands-on labs gave me practical skills I use daily.', author: 'Amina Yusuf', role: 'Software Engineering Student', department: 'Software Engineering', avatar: '' },
    { quote: 'Being part of the NACOS community opened doors to leadership opportunities and industry connections I never imagined.', author: 'Ibrahim Bello', role: 'Cybersecurity Student', department: 'Cybersecurity', avatar: '' },
    { quote: 'The Academy courses are perfectly structured for progressive learning. From beginner to advanced, every module builds on the last.', author: 'Fatima Aliyu', role: 'Computer Science Student', department: 'Computer Science', avatar: '' }
  ];

  const heroTitle = hp.title || 'NACOS UDUS Digital Campus';
  const heroSubtitle = hp.subtitle || 'A mobile-friendly home for computing courses, student resources and association services at Usmanu Danfodiyo University, Sokoto.';
  const heroBody = hp.body || 'Explore NACOS UDUS technology learning, student resources and association services.';
  const heroEyebrow = hp.hero_eyebrow || 'NACOS UDUS Digital Campus';
  const heroHighlight = hp.hero_highlight || 'Digital Campus';
  const heroAnimation = hp.hero_animation || 'float';
  const heroBackgroundStyle = hp.hero_background_style || 'gradient';
  const heroBackgroundImage = hp.hero_background_image || '';
  const primaryCtaLabel = hp.primary_cta_label || 'Student sign in';
  const primaryCtaPage = hp.primary_cta_page || 'login';
  const secondaryCtaLabel = hp.secondary_cta_label || 'Explore the Academy';
  const secondaryCtaPage = hp.secondary_cta_page || 'login';
  const announcementNotice = hp.announcement_notice || '';
  const fourDEnabled = hp.four_d_enabled !== false;
  const fourDIntensity = hp.four_d_intensity || 5;

  // Build hero background styles
  let heroBackgroundStyles = '';
  let heroBgClass = 'hero';
  if (heroBackgroundStyle === 'image' && heroBackgroundImage) {
    heroBackgroundStyles = `background-image: url("${escapeHtml(heroBackgroundImage)}"); background-size: cover; background-position: center;`;
  } else if (heroBackgroundStyle === 'video' && heroBackgroundImage) {
    heroBackgroundStyles = `background: #10243c;`;
  } else if (heroBackgroundStyle === 'particles') {
    heroBgClass += ' hero-particles';
  } else {
    heroBgClass += ' hero-gradient';
  }

  // Build sections based on visibility
  const sectionsHtml = [];

  // Announcement Banner
  if (visibleSections.includes('announcement') && announcementNotice) {
    sectionsHtml.push(`
      <section class="announcement-banner" role="region" aria-label="Announcement">
        <div class="container">${announcementNotice}</div>
      </section>
    `);
  }

  // Hero Section
  const heroContent = `
    <section class="${heroBgClass}" style="${heroBackgroundStyles}" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}" data-animation="${heroAnimation}">
      ${heroBackgroundStyle === 'video' && heroBackgroundImage ? `
        <video class="hero-video" autoplay muted loop playsinline aria-hidden="true">
          <source src="${escapeHtml(heroBackgroundImage)}" type="video/mp4">
        </video>
      ` : ''}
      ${heroBackgroundStyle === 'particles' ? '<div class="hero-particles-canvas" aria-hidden="true"></div>' : ''}
      <div class="container hero-content" data-four-d-card="true">
        <span class="badge">${escapeHtml(heroEyebrow)}</span>
        <h1>${escapeHtml(heroTitle).replace(new RegExp(`(${escapeHtml(heroHighlight)})`, 'i'), '<span class="hero-highlight">$1</span>')}</h1>
        <p>${escapeHtml(heroSubtitle)}</p>
        <p>${escapeHtml(heroBody)}</p>
        <div class="hero-actions">
          ${link(primaryCtaPage, primaryCtaLabel, 'button gold')}
          ${link(secondaryCtaPage, secondaryCtaLabel, 'button secondary')}
        </div>
        ${homepageError ? `<p class="form-error" role="status">Published homepage content could not be loaded: ${escapeHtml(homepageError)}</p>` : ''}
      </div>
    </section>
  `;
  sectionsHtml.push(heroContent);

  // Feature Highlights
  if (visibleSections.includes('highlights')) {
    sectionsHtml.push(renderHighlightsSection(featuredTiles, fourDEnabled, fourDIntensity));
  }

  // Statistics Section
  if (visibleSections.includes('stats') && hp.stats_section_enabled !== false) {
    sectionsHtml.push(renderStatsSection(stats, fourDEnabled, fourDIntensity));
  }

  // Testimonials Section
  if (visibleSections.includes('testimonials') && hp.testimonials_section_enabled !== false) {
    sectionsHtml.push(renderTestimonialsSection(testimonials, fourDEnabled, fourDIntensity));
  }

  // Executive Showcase Section
  if (visibleSections.includes('executives') && hp.executive_showcase_enabled !== false) {
    sectionsHtml.push(await renderExecutivesSection(supabase, hp, fourDEnabled, fourDIntensity));
  }

  // Featured Courses Section
  if (visibleSections.includes('courses') && hp.featured_courses_section_enabled !== false) {
    sectionsHtml.push(await renderCoursesSection(supabase, hp, fourDEnabled, fourDIntensity));
  }

  // Departments Section
  if (visibleSections.includes('departments')) {
    sectionsHtml.push(renderDepartmentsSection(fourDEnabled, fourDIntensity));
  }

  return buildHomepageReturn(publicHeader(), sectionsHtml, publicFooter());
}

function renderHighlightsSection(featuredTiles, fourDEnabled, fourDIntensity) {
  return `
    <section class="section container highlights-section" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow">One connected workspace</p><h2>Learning and campus life, together</h2></div>
      <div class="grid four highlights-grid">
        ${featuredTiles.map(tile => `
          <article class="card highlight-card" data-four-d-card="true" style="--tile-icon: '${escapeHtml(tile.icon)}';">
            <span class="tile-icon">${escapeHtml(tile.icon)}</span>
            <h3>${escapeHtml(tile.title)}</h3>
            <p>${escapeHtml(tile.description)}</p>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

function renderStatsSection(stats, fourDEnabled, fourDIntensity) {
  return `
    <section class="section container stats-section" style="background: var(--navy); color: white;" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow gold">Key Figures</p><h2 style="color: white;">Our impact in numbers</h2></div>
      <div class="grid four stats-grid">
        ${stats.map(stat => `
          <article class="stat-card" data-four-d-card="true">
            <span class="stat-icon" aria-hidden="true">${escapeHtml(stat.icon)}</span>
            <div class="stat-label">${escapeHtml(stat.label)}</div>
            <div class="stat-value">${escapeHtml(stat.value)}</div>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

function renderTestimonialsSection(testimonials, fourDEnabled, fourDIntensity) {
  return `
    <section class="section container testimonials-section" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow">Student voices</p><h2>What our community says</h2></div>
      <div class="grid three testimonials-grid">
        ${testimonials.map(t => `
          <article class="card testimonial-card" data-four-d-card="true">
            <blockquote class="testimonial-quote">"${escapeHtml(t.quote)}"</blockquote>
            <footer class="testimonial-author">
              ${t.avatar ? `<img class="testimonial-avatar" src="${escapeHtml(t.avatar)}" alt="" loading="lazy">` : '<div class="testimonial-avatar placeholder" aria-hidden="true">👤</div>'}
              <div>
                <cite class="testimonial-name">${escapeHtml(t.author)}</cite>
                <p class="testimonial-role">${escapeHtml(t.role)}${t.department ? ` · ${escapeHtml(t.department)}` : ''}</p>
              </div>
            </footer>
          </article>
        `).join('')}
      </div>
    </section>
  `;
}

async function renderExecutivesSection(supabase, hp, fourDEnabled, fourDIntensity) {
  let executivesHtml = '<article class="card"><h3>No executive profiles published</h3><p>Verified leadership details will appear here after the Super Admin adds them.</p></article>';
  if (supabase) {
    try {
      const { data: executives } = await supabase.from('public_executive_directory')
        .select('id, title, holder_full_name, photo_path, duties, rank_order')
        .order('rank_order', { ascending: true })
        .limit(hp.executive_showcase_limit || 4);
      if (executives && executives.length > 0) {
        const layout = hp.executive_showcase_layout || 'grid';
        const gridClass = layout === 'carousel' ? 'executives-carousel' : layout === 'list' ? 'executives-list' : 'executives-grid';
        executivesHtml = executives.map(exec => {
          const photo = exec.photo_path
            ? supabase.storage.from('nacos-executive-photos').getPublicUrl(exec.photo_path).data.publicUrl
            : '';
          return `
            <article class="card executive-showcase-card" data-four-d-card="true">
              ${photo ? `<img class="executive-photo" src="${escapeHtml(photo)}" alt="Photo of ${escapeHtml(exec.holder_full_name)}" loading="lazy">` : '<div class="executive-photo executive-photo-empty" aria-hidden="true">NACOS</div>'}
              <span class="badge">Rank ${Number(exec.rank_order)}</span>
              <h3>${escapeHtml(exec.holder_full_name)}</h3>
              <p class="executive-rank">${escapeHtml(exec.title)}</p>
              ${exec.duties ? `<p>${escapeHtml(exec.duties)}</p>` : ''}
            </article>
          `;
        }).join('');
        executivesHtml = `<div class="${gridClass}">${executivesHtml}</div>`;
      }
    } catch (e) {
      console.warn('Could not load executives for homepage:', e);
    }
  }
  return `
    <section class="section container executives-section" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow">Leadership</p><h2>NACOS Executive Council</h2></div>
      ${executivesHtml}
      <div class="section-footer" style="margin-top: 16px; text-align: center;">
        ${link('executives', 'View full directory →', 'back-link')}
      </div>
    </section>
  `;
}

async function renderCoursesSection(supabase, hp, fourDEnabled, fourDIntensity) {
  let coursesHtml = '<article class="card"><h3>No published courses yet</h3><p>Published Academy courses will appear here automatically.</p></article>';
  if (supabase) {
    try {
      const { data: courses } = await supabase.from('academy_author_courses')
        .select('slug, code, title, description, department, level')
        .eq('status', 'published')
        .order('created_at', { ascending: false })
        .limit(hp.featured_courses_limit || 3);
      if (courses && courses.length > 0) {
        coursesHtml = courses.map(course => `
          <article class="card course-card" data-four-d-card="true">
            <div class="course-content">
              <span class="course-code">${escapeHtml(course.code)}</span>
              <h3>${escapeHtml(course.title)}</h3>
              <p>${escapeHtml(course.description || 'No description available.')}</p>
              <div class="course-meta">
                <span class="course-dept">${escapeHtml(course.department)}</span>
                <span class="course-level">${escapeHtml(course.level)}</span>
              </div>
            </div>
          </article>
        `).join('');
      }
    } catch (e) {
      console.warn('Could not load featured courses:', e);
    }
  }
  return `
    <section class="section container courses-section" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow">Academy</p><h2>Featured Courses</h2></div>
      <div class="grid three courses-grid">${coursesHtml}</div>
      <div class="section-footer" style="margin-top: 16px; text-align: center;">
        ${link('academy', 'Browse all courses →', 'back-link')}
      </div>
    </section>
  `;
}

function renderDepartmentsSection(fourDEnabled, fourDIntensity) {
  return `
    <section class="section container departments-section" data-four-d="${fourDEnabled}" data-intensity="${fourDIntensity}">
      <div class="section-heading"><p class="eyebrow">Department communities</p><h2>Built for computing students</h2></div>
      <div class="grid three">
        ${[
          ['12101', 'Computer Science', 'Programming, algorithms, databases, data and computing systems.'],
          ['12106', 'Software Engineering', 'Software design, application development, testing and delivery.'],
          ['12107', 'Cybersecurity', 'Networks, security awareness, defensive practice and digital forensics.'],
        ].map(([code, name, description]) => `
          <article class="card department-card" data-four-d-card="true">
            <span class="department-code">DEPARTMENT CODE ${code}</span>
            <h3>${name}</h3>
            <p>${description}</p>
          </article>
        `).join('')}
      </div>
      ${link('departments', 'Explore departments →', 'back-link')}
    </section>
  `;
}

function buildHomepageReturn(header, sectionsHtml, footer) {
  return `
    ${header}
    <main>
      ${sectionsHtml.join('')}
    </main>
    ${footer}
  `;
}

async function executiveDirectoryPage() {
  const page = PUBLIC_PAGES.executives;
  await initializeBackend();
  if (!supabase) return publicContentPage('executives');

  const { data: executives, error } = await supabase.from('public_executive_directory')
    .select('id, title, holder_full_name, photo_path, duties, rank_order')
    .order('rank_order', { ascending: true })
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
      <span class="badge">Rank ${Number(executive.rank_order)}</span>
      <h2>${escapeHtml(executive.holder_full_name)}</h2><p class="executive-rank">${escapeHtml(executive.title)}</p>
      ${executive.duties ? `<p>${escapeHtml(executive.duties)}</p>` : ''}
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
      ${signup ? '<label>Full name<input class="form-control" name="fullName" type="text" autocomplete="name" minlength="2" maxlength="120" required></label><label>Admission number<input class="form-control" name="admissionNumber" inputmode="numeric" pattern="[0-9]{2}(12101|12106|12107)[0-9]{3}" maxlength="10" placeholder="YY + department code + serial" required><span class="form-hint" data-admission-hint>Format: YY + 12101, 12106, or 12107 + a 3-digit serial. This only checks the format, not official student identity.</span></label>' : ''}
      <label>Email address<input class="form-control" name="email" type="email" autocomplete="email" required></label>
      ${reset ? '' : `<label>Password<span class="password-control"><input class="form-control" name="password" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" minlength="4" required><button class="button secondary compact-button" type="button" data-action="toggle-password" aria-label="Show password">Show</button></span><span class="form-hint">Use at least 4 characters. A longer, unique password is safer.</span></label>`}
      ${signup ? '<label>Confirm password<span class="password-control"><input class="form-control" name="confirmation" type="password" autocomplete="new-password" minlength="4" required><button class="button secondary compact-button" type="button" data-action="toggle-password" aria-label="Show password">Show</button></span></label>' : ''}
      <div data-form-message></div>
      <button class="button" type="submit">${reset ? 'Send reset instructions' : signup ? 'Create account' : 'Sign in'}</button>
    </form>
    ${reset ? link('login', 'Return to sign in', 'back-link') : signup
      ? link('login', 'Already registered? Sign in', 'back-link')
      : `${button('toggle-reset', 'Forgot your password?', 'back-link')} ${link('login', 'Create an account', 'back-link', { mode: 'signup' })}`}
    <p class="form-hint">${signup
      ? 'Admission numbers are checked for format and department code only; NACOS has not verified the number against official student records. Use an email account you control and never reuse another service’s password.'
      : 'Never share your password. Student accounts can apply for Academy access; a director must approve the application. Admission records and privileged roles require separate verification.'}</p>
  </section></main>${publicFooter()}`;
}

function resetPasswordPage() {
  return `${publicHeader()}<main class="auth-wrap"><section class="card auth-card">
    <div class="auth-brand"><img class="brand-logo" src="./public/nacos-logo.png" alt=""><span>NACOS UDUS</span></div><h1>Choose a new password</h1>
    <p class="intro">Use at least 4 characters. A longer, unique password is safer.</p>
    ${backendNotice()}
    <form class="form" data-form="password-update">
      <label>New password<span class="password-control"><input class="form-control" name="password" type="password" autocomplete="new-password" minlength="4" required><button class="button secondary compact-button" type="button" data-action="toggle-password" aria-label="Show password">Show</button></span></label>
      <label>Confirm password<span class="password-control"><input class="form-control" name="confirmation" type="password" autocomplete="new-password" minlength="4" required><button class="button secondary compact-button" type="button" data-action="toggle-password" aria-label="Show password">Show</button></span></label>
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

  const [profileResult, rolesResult, executiveResult, delegationsResult] = await Promise.all([
    supabase.from('profiles')
      .select('id, full_name, admission_number, department, entry_year, current_level, academic_session, account_status, academy_approved, leaderboard_opt_in')
      .eq('id', authData.user.id).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', authData.user.id),
    supabase.from('executive_positions')
      .select('title, can_manage_homepage, can_invite_academy_learners, can_appoint_class_reps')
      .eq('holder_user_id', authData.user.id).eq('is_active', true),
    supabase.from('role_delegations').select('permission, expires_at')
      .eq('user_id', authData.user.id),
  ]);
  if (profileResult.error) throw profileResult.error;
  if (rolesResult.error) throw rolesResult.error;
  if (executiveResult.error) throw executiveResult.error;
  if (delegationsResult.error) throw delegationsResult.error;
  if (!profileResult.data) throw new Error('Your account has no portal profile. Ask an authorized administrator to provision it.');
  if (profileResult.data.account_status !== 'active') throw new Error('Your portal account is not active. Contact an authorized administrator.');
  const assignedRoles = rolesResult.data.map((item) => item.role);
  const delegatedPermissions = (delegationsResult.data ?? [])
    .filter((item) => !item.expires_at || Date.parse(item.expires_at) > Date.now())
    .map((item) => item.permission);
  const executivePositions = executiveResult.data ?? [];
  const admissionExempt = [
    'Super Admin',
    'NACOS Executive',
    'Software Director',
    'Assistant Software Director',
  ].some((privilegedRole) => assignedRoles.includes(privilegedRole));
  const academyDirectorTitles = [
    'Director of Software / Technical Director',
    'Director of Academic Affairs / Research & Innovation',
  ];
  const hasAcademyDirectorOffice = executivePositions.some((position) => academyDirectorTitles.includes(position.title));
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
    requiresAdmission: assignedRoles.includes('Student')
      && !parseAdmissionNumber(profileResult.data.admission_number)
      && !admissionExempt
      && !['external-learner', 'nacos-administrator'].includes(authData.user.app_metadata?.portal_account_type),
    role,
    roles: assignedRoles,
    capabilities: {
      manageHomepage: assignedRoles.includes('Super Admin') || executivePositions.some((position) => position.can_manage_homepage)
        || delegatedPermissions.includes('manage_homepage'),
      inviteAcademyLearners: ['Super Admin', 'Software Director', 'Assistant Software Director'].some((assignedRole) => assignedRoles.includes(assignedRole))
        || executivePositions.some((position) => position.can_invite_academy_learners)
        || delegatedPermissions.includes('invite_academy_learners'),
      appointClassReps: assignedRoles.includes('Super Admin')
        || executivePositions.some((position) => position.can_appoint_class_reps)
        || delegatedPermissions.includes('appoint_class_reps'),
      manageAcademyCourses: ['Super Admin', 'Software Director', 'Assistant Software Director'].some((assignedRole) => assignedRoles.includes(assignedRole))
        || hasAcademyDirectorOffice || delegatedPermissions.includes('academy.courses.manage'),
      reviewAcademyApplications: ['Super Admin', 'Software Director', 'Assistant Software Director'].some((assignedRole) => assignedRoles.includes(assignedRole))
        || hasAcademyDirectorOffice || delegatedPermissions.includes('academy.enrollments.review'),
      promoteStudents: assignedRoles.includes('Super Admin') || delegatedPermissions.includes('students.promote'),
      delegatedPermissions,
    },
  };
}

function admissionNumberPage(session) {
  return `<main class="auth-wrap"><section class="card auth-card">
    <div class="auth-brand"><img class="brand-logo" src="./public/nacos-logo.png" alt=""><span>NACOS UDUS</span></div>
    <h1>Admission number required</h1>
    <p class="intro">Enter your admission number to continue to the student portal. Only the format and supported department code are checked; this does not verify the number against official records.</p>
    <form class="form" data-form="claim-admission-number">
      <label>Admission number<input class="form-control" name="admissionNumber" inputmode="numeric" pattern="[0-9]{2}(12101|12106|12107)[0-9]{3}" maxlength="10" placeholder="2512106001" required></label>
      <div data-form-message></div><button class="button" type="submit">Continue to portal</button>
    </form>
    <p class="form-hint">Signed in as ${escapeHtml(session.profile.full_name)}.</p>
    ${button('sign-out', 'Sign out', 'button secondary')}
  </section></main>`;
}

function hasFeatureAccess(feature, session) {
  const role = typeof session === 'string' ? session : session.role;
  if (role === 'Super Admin') return true;
  if (typeof session !== 'string') {
    if (feature.slug === 'class-representatives') return Boolean(session.capabilities?.appointClassReps);
    if (feature.slug === 'content-management') return Boolean(session.capabilities?.manageHomepage);
    if (feature.slug === 'academy-invitations') return Boolean(session.capabilities?.inviteAcademyLearners);
    if (feature.slug === 'student-promotions') return Boolean(session.capabilities?.promoteStudents);
    if (feature.slug === 'academy-admin') return Boolean(session.capabilities?.reviewAcademyApplications);
    if (feature.slug === 'academy-course-builder') return Boolean(session.capabilities?.manageAcademyCourses);
    if (feature.slug === 'academy') {
      return Boolean(session.capabilities?.manageAcademyCourses || session.capabilities?.reviewAcademyApplications)
        || session.roles.includes('Student');
    }
  }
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

const ADMIN_FEATURE_SLUGS = new Set([
  'student-provisioning',
  'student-promotions',
  'user-management',
  'executive-positions',
  'class-representatives',
  'content-management',
  'roles-permissions',
  'audit-logs',
  'portal-menu-settings',
  'academy-admin',
  'academy-course-builder',
  'academy-invitations',
]);

function portalNav(session, activePage) {
  const features = PORTAL_FEATURES.filter((feature) =>
    hasFeatureAccess(feature, session)
    && isPortalMenuVisible(feature, session)
    && feature.slug !== 'academy',
  );
  const route = currentRoute();
  const featureLink = (feature) => {
    const page = feature.slug === 'academy' ? 'academy' : 'feature';
    const href = pageUrl(page, page === 'feature' ? { slug: feature.slug } : {});
    const current = route.page === page
      && (page !== 'feature' ? true : route.params.get('slug') === feature.slug)
      || (feature.slug === 'academy' && ['track', 'lesson'].includes(route.page));
    const status = feature.status === 'planned' ? '<span class="nav-status">In development</span>' : '';
    return `<a class="portal-nav-link" data-route href="${href}" ${current ? 'aria-current="page"' : ''}>${escapeHtml(feature.title)}${status}</a>`;
  };

  const adminFeatures = features.filter((feature) => ADMIN_FEATURE_SLUGS.has(feature.slug));
  const campusFeatures = features.filter((feature) => !ADMIN_FEATURE_SLUGS.has(feature.slug));

  const campusGroups = [...new Set(campusFeatures.map((feature) => feature.group))];
  const adminGroups = [...new Set(adminFeatures.map((feature) => feature.group))];

  const renderGroup = (group, groupFeatures) => {
    const isCurrentGroup = groupFeatures.some((feature) => featureLink(feature).includes('aria-current="page"'));
    return `<details class="nav-group" ${isCurrentGroup ? 'open' : ''}>
      <summary><span>${escapeHtml(group)}</span><span class="nav-status">${groupFeatures.length}</span></summary>
      ${groupFeatures.map((feature) => featureLink(feature)).join('')}
    </details>`;
  };

  return `<button class="sidebar-scrim" type="button" data-action="close-sidebar" aria-label="Close navigation"></button>
    <aside class="card portal-sidebar" id="portal-sidebar">
      <div class="sidebar-heading"><strong>Campus menu</strong>${button('close-sidebar', 'Close', 'button secondary sidebar-close')}</div>
      <nav aria-label="Portal navigation">
        <a class="portal-nav-link" data-route href="${pageUrl('portal')}" ${route.page === 'portal' ? 'aria-current="page"' : ''}>Overview</a>
        <a class="portal-nav-link" data-route href="${pageUrl('profile')}" ${route.page === 'profile' ? 'aria-current="page"' : ''}>My profile</a>
        ${campusGroups.map((group) => renderGroup(group, campusFeatures.filter((feature) => feature.group === group))).join('')}
        ${adminGroups.length ? `
          <hr style="border:0;border-top:1px solid var(--border);margin:12px 0;">
          <div class="sidebar-heading"><strong>Administration</strong></div>
          ${adminGroups.map((group) => renderGroup(group, adminFeatures.filter((feature) => feature.group === group))).join('')}
        ` : ''}
      </nav>
    </aside>`;
}

function portalLayout(session, activePage, body) {
  const profile = session.profile;
  const isAcademyApproved = session.roles.includes('Student') && session.profile.academy_approved;
  const hasPendingRequest = session.profile && session.profile.academy_approved === false && session.profile.admission_number;
  return `<header class="site-header">
    <div class="header-row">
      ${link('portal', '<img class="brand-logo" src="./public/nacos-logo.png" alt=""><span><span class="brand-name">NACOS <span>UDUS</span></span><span class="brand-subtitle">Student Digital Campus</span></span>', 'brand')}
      <div class="header-actions">${button('toggle-sidebar', 'Menu', 'button secondary menu-toggle', 'aria-controls="portal-sidebar" aria-expanded="false"')}<span class="meta user-name">${escapeHtml(profile.full_name)} · ${escapeHtml(session.role)}</span>${isAcademyApproved ? link('academy', 'Academy', 'button gold academy-btn', 'data-four-d-card="true"') : button('toggle-academy-form', 'Academy', 'button secondary academy-btn', 'data-action="toggle-academy-form" data-four-d-card="true"')}${button('sign-out', 'Sign out', 'button secondary')}</div>
    </div>
    ${!isAcademyApproved ? `<section id="academy-apply-form" class="hidden" style="padding:0 20px 20px;">
      <form class="form card" data-form="request-academy-access" style="max-width:480px;">
        <p class="eyebrow">Apply for NACOS Academy</p>
        <h2 style="margin-top:6px">Academy Access Application</h2>
        <label>Full name<input class="form-control" name="fullName" type="text" autocomplete="name" minlength="2" maxlength="120" required></label>
        <label>Phone number<input class="form-control" name="phoneNumber" type="tel" autocomplete="tel" placeholder="+234 800 000 0000" minlength="10" maxlength="20" required></label>
        <label>Admission number<input class="form-control" name="admissionNumber" type="text" autocomplete="off" placeholder="YY + department code + serial (e.g. 2512106001)" pattern="[0-9]{10}" maxlength="10" required></label>
        <div data-form-message></div><button class="button gold" type="submit">Submit Application</button>
      </form>
      <p class="form-hint" style="margin-top:12px">Your application will be reviewed by an admin. You will be notified of the decision.</p>
    </section>` : ''}
  </header>
  <main class="page container"><div class="portal-layout">${portalNav(session, activePage)}<section class="portal-content">${body}<div class="action-message" data-action-message aria-live="polite"></div></section></div></main>`;
}

function academyApplicationForm(session) {
  const profile = session.profile;
  const departments = ['Computer Science', 'Software Engineering', 'Cybersecurity'];
  const levels = ['100', '200', '300', '400', '500'];
  const parsedAdmission = parseAdmissionNumber(profile.admission_number);
  const isNacosStudent = departments.includes(profile.department) && parsedAdmission?.department === profile.department;
  const applicantType = isNacosStudent ? 'nacos-student' : 'external-learner';
  const department = isNacosStudent ? profile.department : 'External learner';
  const currentLevel = isNacosStudent && levels.includes(profile.current_level) ? profile.current_level : 'Not applicable';
  const statement = 'I would like to join the NACOS Academy and develop practical technology skills.';
  return `<section class="card admin-section">
    <h2>Apply for Academy access</h2>
    <p class="intro">Apply using your saved account details. The NACOS Academy director or an authorized administrator must approve access before you can open courses.</p>
    <form class="form" data-form="request-academy-access">
      <input type="hidden" name="fullName" value="${escapeHtml(profile.full_name)}">
      <input type="hidden" name="applicantType" value="${applicantType}">
      <input type="hidden" name="department" value="${department}">
      <input type="hidden" name="admissionNumber" value="${escapeHtml(isNacosStudent ? parsedAdmission.admissionNumber : '')}">
      <input type="hidden" name="currentLevel" value="${currentLevel}">
      <input type="hidden" name="academicSession" value="${escapeHtml(profile.academic_session || '')}">
      <input type="hidden" name="statement" value="${statement}">
      <p class="form-hint">Your name, account email, and available student details will be shared with the Academy reviewers. Update your profile first if these details are incorrect.</p>
      <div data-form-message></div><button class="button" type="submit">Apply now</button>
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
  const isStudent = session.roles.includes('Student');
  if (isStudent && !profile.academy_approved) {
    const request = await supabase.from('academy_enrollments').select('status, application_details')
      .eq('user_id', profile.id).eq('track_slug', 'academy-access').maybeSingle();
    if (request.error) requestState = 'error';
    else if (request.data) {
      requestState = request.data.status;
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
  const isSuperAdmin = hasAnyRole(session, ['Super Admin']);
  const requestPanel = isStudent && !profile.academy_approved
    ? requestState === 'pending'
      ? '<div class="notice"><strong>Your Academy application is pending review.</strong><p>The NACOS Academy director or an authorized administrator will review your details.</p></div>'
      : requestState === 'denied' || requestState === 'revoked'
        ? `<div class="notice"><strong>Your previous Academy application was not approved.</strong><p>You can submit a new application using your saved profile details.</p></div>${academyApplicationForm(session)}`
        : requestState === 'error'
          ? '<div class="notice">Academy application status could not be loaded. Please try again later.</div>'
          : requestState === 'approved'
            ? '<div class="notice">Your application is approved. If Academy access is still unavailable, contact the Academy director.</div>'
            : academyApplicationForm(session)
    : '';

  const dashboardFeatures = (isSuperAdmin
    ? features.filter((feature) => !['Academy Management', 'People & Access', 'Campus Operations'].includes(feature.group))
    : features).slice(0, 6);
  const cards = dashboardFeatures.filter((feature) =>
    feature.slug !== 'academy' || session.capabilities.manageAcademyCourses || session.capabilities.reviewAcademyApplications || (isStudent && profile.academy_approved),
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
  const adminShortcuts = isSuperAdmin
    ? ['user-management', 'academy-admin', 'roles-permissions', 'audit-logs']
      .map((slug) => features.find((feature) => feature.slug === slug))
      .filter(Boolean)
      .map((feature) => `<a class="card feature-card" data-route href="${pageUrl('feature', { slug: feature.slug })}">
        <span class="tile-icon">${escapeHtml(feature.title.slice(0, 1))}</span><h3>${escapeHtml(feature.title)}</h3>
        <p>${escapeHtml(feature.description)}</p><span class="meta">Open admin tool →</span>
      </a>`).join('')
    : '';

  return portalLayout(session, 'portal', `
    <section class="portal-banner">
      <p class="eyebrow">${profile.department && profile.entry_year ? `${escapeHtml(profile.department)} · ${escapeHtml(profile.entry_year)} intake` : `${escapeHtml(session.role)} account`}</p>
      <h1>Welcome, ${escapeHtml(profile.full_name)}</h1>
      <p>Find learning, academic resources and student services from one place.</p>
      <span class="role-chip">${escapeHtml(session.role)} access</span>
    </section>
    <div class="grid four" style="margin-top:16px">
      ${hasAnyRole(session, ['Super Admin']) ? `<article class="card stat-card"><span class="stat-label">Admission number</span><span class="stat-value">${escapeHtml(profile.admission_number || 'Not applicable')}</span><span class="stat-note">${profile.admission_number ? 'Original intake identity' : 'No student admission record'}</span></article>` : ''}
      <article class="card stat-card"><span class="stat-label">Current level</span><span class="stat-value">${escapeHtml(profile.current_level || 'Not recorded')}</span><span class="stat-note">${escapeHtml(profile.academic_session || 'Academic session not recorded')}</span></article>
      <article class="card stat-card"><span class="stat-label">Academy progress</span><span class="stat-value">${escapeHtml(progressCount)}</span><span class="stat-note">${modules} modules across ${courseCount} courses</span></article>
      <article class="card stat-card"><span class="stat-label">Portal status</span><span class="stat-value">Account active</span><span class="stat-note">Role-controlled services</span></article>
    </div>
    ${progressError ? `<p class="form-error" role="status">${progressError}</p>` : ''}
    ${requestPanel}
    <div class="section-heading" style="margin-top:34px"><p class="eyebrow">Your workspace</p><h2>Campus services</h2></div>
    <div class="grid three">${cards}<a class="card feature-card" data-route href="${pageUrl('profile')}"><span class="tile-icon">P</span><h3>My profile</h3><p>Review your portal identity and assigned role.</p><span class="meta">Open profile →</span></a></div>
    ${adminShortcuts ? `<div class="section-heading" style="margin-top:30px"><p class="eyebrow">Administration</p><h2>Quick access</h2></div><div class="grid three">${adminShortcuts}</div>` : ''}
  `);
}

function profilePage(session) {
  const profile = session.profile;
  const student = session.roles.includes('Student');
  const fields = [
    ['Full name', profile.full_name],
    ...(hasAnyRole(session, ['Super Admin']) ? [['Admission number', profile.admission_number || 'Not applicable']] : []),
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
  if (!session.capabilities.promoteStudents) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>A Super Admin must grant student-promotion access before you can use this tool.</p></div>');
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
    .select('id, full_name, admission_number, department, entry_year, current_level, academic_session, account_status')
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
      <td><strong>${escapeHtml(profile.full_name)}</strong><span class="table-subtext">${escapeHtml(profile.admission_number || 'No admission number')} · ${escapeHtml(profile.department || 'No department')}</span><span class="table-subtext">Auth ID: <code>${escapeHtml(profile.id)}</code></span>
        <details class="admin-edit-details"><summary>Edit profile details</summary>
          <form class="form" data-form="admin-update-profile" data-user-id="${escapeHtml(profile.id)}">
            <label>Full name<input class="form-control" name="fullName" minlength="2" maxlength="120" value="${escapeHtml(profile.full_name)}" required></label>
            <label>Admission number<input class="form-control" name="admissionNumber" inputmode="numeric" pattern="([0-9]{2}(12101|12106|12107)[0-9]{3})?" maxlength="10" value="${escapeHtml(profile.admission_number || '')}" placeholder="Leave blank if not applicable"></label>
            <label>Current level<select class="form-control" name="currentLevel"><option value="">Not set</option>${['100', '200', '300', '400', '500'].map((level) => `<option value="${level}" ${profile.current_level === level ? 'selected' : ''}>${level}</option>`).join('')}</select></label>
            <label>Academic session<input class="form-control" name="academicSession" maxlength="20" value="${escapeHtml(profile.academic_session || '')}" placeholder="e.g. 2025/2026"></label>
            <label>Reason for change<input class="form-control" name="reason" minlength="8" maxlength="240" required></label>
            <div data-form-message></div><button class="button secondary compact-button" type="submit">Save details</button>
          </form>
        </details>
      </td>
      <td>${roleControls || '<span class="meta">No role assigned</span>'}</td>
      <td><span class="status-chip ${profile.account_status === 'active' ? 'status-active' : 'status-warning'}">${escapeHtml(profile.account_status)}</span></td>
      <td><div class="account-actions">${statusControl}${resetControl}</div></td>
    </tr>`;
  }).join('');

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>User & role management</h1><p>${profiles.length} portal accounts · role changes are recorded by database audit triggers.</p></section>
    <section class="card admin-section"><h2>Invite a new administrator</h2>
      <p class="intro">Only this Super Admin workflow can grant the Super Admin role. The new administrator receives an email invitation and must finish account setup.</p>
      <form class="form admin-form" data-form="invite-super-admin">
        <label>Full name<input class="form-control" name="fullName" minlength="2" maxlength="120" required></label>
        <label>Email address<input class="form-control" name="email" type="email" autocomplete="email" required></label>
        <div data-form-message></div><button class="button" type="submit">Invite administrator</button>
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
      <p class="form-hint">Suspend accounts to remove portal access while preserving account history. Profile edits are audited; email addresses are managed separately by Supabase Auth.</p>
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
    <label>Rank order<input class="form-control" name="rankOrder" type="number" min="1" max="999" value="${escapeHtml(position?.rank_order ?? position?.display_order ?? 1)}" required></label>
    <label>Office duties<textarea class="form-control" name="duties" rows="3" maxlength="1200" required>${escapeHtml(position?.duties || '')}</textarea></label>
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
      .select('id, title, holder_user_id, holder_full_name, photo_path, display_order, rank_order, duties, is_active, can_manage_homepage, can_invite_academy_learners, can_appoint_class_reps')
      .order('rank_order', { ascending: true }).order('title', { ascending: true }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (positionsResult.error) throw positionsResult.error;

  const profiles = profilesResult.data ?? [];
  const positions = positionsResult.data ?? [];
  const cards = positions.map((position) => `<article class="card admin-section">
    <div class="split"><div><p class="eyebrow">${position.is_active ? `Rank ${Number(position.rank_order)}` : 'Removed position'}</p><h2>${escapeHtml(position.title)}</h2><p>${escapeHtml(position.holder_full_name || 'No current office holder')}</p><p>${escapeHtml(position.duties || 'No duties recorded.')}</p></div>
      <span class="status-chip ${position.is_active ? 'status-active' : 'status-warning'}">${position.is_active ? 'Active' : 'Inactive'}</span>
    </div>
    ${position.is_active ? renderExecutivePositionForm(position, profiles) : '<p class="form-hint">This position was removed from the active directory and retained for history.</p>'}
  </article>`).join('');

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>Executive positions</h1>
      <p>Create official NACOS UDUS offices, appoint account holders, upload portraits and delegate only the specific capabilities they need.</p>
      <p>These office titles are managed here; creating or removing a position does not change anyone’s student admission record.</p>
      <p class="form-hint">Only the existing homepage, Academy-invitation, and class-representative capability flags are assignable here. Office duties do not grant audit-log, password-reset, finance, welfare, menu, or Academy Director permissions that the current per-office permission model does not provide.</p>
    </section>
    <section class="card admin-section"><h2>Add a position</h2>
      ${profiles.length ? renderExecutivePositionForm(null, profiles) : '<p>Create an active portal account before appointing an office holder.</p>'}
    </section>
    <section class="admin-section"><h2>Current and removed positions</h2>
      <div class="request-list">${cards || '<article class="card"><p>No NACOS executive positions have been added.</p></article>'}</div>
    </section>
  `);
}

function renderHeroSectionEditor(hp) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">Hero Section</legend>
      
      <label>Eyebrow (small label above title)<input class="form-control" name="hero_eyebrow" maxlength="80" value="${escapeHtml(hp.hero_eyebrow || 'NACOS UDUS Digital Campus')}"></label>
      
      <label>Hero Highlight (colored word in title)<input class="form-control" name="hero_highlight" maxlength="40" value="${escapeHtml(hp.hero_highlight || 'Digital Campus')}"></label>
      
      <label>Main Title<input class="form-control" name="title" minlength="2" maxlength="140" value="${escapeHtml(hp.title || 'NACOS UDUS Digital Campus')}" required></label>
      
      <label>Subtitle / Introductory Line<input class="form-control" name="subtitle" maxlength="240" value="${escapeHtml(hp.subtitle || 'A mobile-friendly home for computing courses, student resources and association services at Usmanu Danfodiyo University, Sokoto.')}"></label>
      
      <label>Supporting Message<textarea class="form-control" name="body" rows="4" maxlength="1200">${escapeHtml(hp.body || 'Explore NACOS UDUS technology learning, student resources and association services.')}</textarea></label>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 16px;">
        <label>Hero Animation
          <select class="form-control" name="hero_animation">
            <option value="none" ${hp.hero_animation === 'none' ? 'selected' : ''}>None</option>
            <option value="float" ${hp.hero_animation === 'float' ? 'selected' : ''}>Float (gentle up/down)</option>
            <option value="parallax" ${hp.hero_animation === 'parallax' ? 'selected' : ''}>Parallax Scroll</option>
            <option value="particles" ${hp.hero_animation === 'particles' ? 'selected' : ''}>Particle Background</option>
          </select>
        </label>
        
        <label>Background Style
          <select class="form-control" name="hero_background_style">
            <option value="gradient" ${hp.hero_background_style === 'gradient' ? 'selected' : ''}>Gradient (default)</option>
            <option value="image" ${hp.hero_background_style === 'image' ? 'selected' : ''}>Custom Image</option>
            <option value="video" ${hp.hero_background_style === 'video' ? 'selected' : ''}>Video Background</option>
            <option value="particles" ${hp.hero_background_style === 'particles' ? 'selected' : ''}>Animated Particles</option>
          </select>
        </label>
      </div>

      <label>Background Image/Video URL (for image/video backgrounds)<input class="form-control" name="hero_background_image" placeholder="https://example.com/image.jpg" value="${escapeHtml(hp.hero_background_image || '')}"></label>

      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 16px;">
        <label>Primary CTA Label<input class="form-control" name="primary_cta_label" maxlength="40" value="${escapeHtml(hp.primary_cta_label || 'Student sign in')}"></label>
        <label>Primary CTA Page
          <select class="form-control" name="primary_cta_page">
            <option value="login" ${hp.primary_cta_page === 'login' ? 'selected' : ''}>Login</option>
            <option value="about" ${hp.primary_cta_page === 'about' ? 'selected' : ''}>About</option>
            <option value="departments" ${hp.primary_cta_page === 'departments' ? 'selected' : ''}>Departments</option>
            <option value="academy" ${hp.primary_cta_page === 'academy' ? 'selected' : ''}>Academy</option>
            <option value="signup" ${hp.primary_cta_page === 'signup' ? 'selected' : ''}>Sign Up</option>
          </select>
        </label>
        <label>Secondary CTA Label<input class="form-control" name="secondary_cta_label" maxlength="40" value="${escapeHtml(hp.secondary_cta_label || 'Explore the Academy')}"></label>
        <label>Secondary CTA Page
          <select class="form-control" name="secondary_cta_page">
            <option value="login" ${hp.secondary_cta_page === 'login' ? 'selected' : ''}>Login</option>
            <option value="about" ${hp.secondary_cta_page === 'about' ? 'selected' : ''}>About</option>
            <option value="departments" ${hp.secondary_cta_page === 'departments' ? 'selected' : ''}>Departments</option>
            <option value="academy" ${hp.secondary_cta_page === 'academy' ? 'selected' : ''}>Academy</option>
            <option value="signup" ${hp.secondary_cta_page === 'signup' ? 'selected' : ''}>Sign Up</option>
          </select>
        </label>
      </div>
    </fieldset>
  `;
}

function renderAnnouncementEditor(hp) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">Announcement Banner</legend>
      <label>Announcement Notice (HTML allowed)<textarea class="form-control" name="announcement_notice" rows="3" maxlength="500" placeholder="e.g., <strong>Applications open!</strong> NACOS Academy 2026 cohort starts January 15.">${escapeHtml(hp.announcement_notice || '')}</textarea></label>
      <p class="form-hint">Leave empty to hide. Supports basic HTML: &lt;strong&gt;, &lt;em&gt;, &lt;a href=\"...\"&gt;, &lt;br&gt;.</p>
    </fieldset>
  `;
}

function renderFeaturedTilesEditor(featuredTiles) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">Feature Highlights (4 Cards)</legend>
      <p class="form-hint">These appear as the 4 icon cards. Max 4 cards.</p>
      <div id="featured-tiles-list" style="display: grid; gap: 12px;">
        ${featuredTiles.map((tile, index) => `
          <div class="tile-editor" data-index="${index}" style="border: 1px solid var(--border); border-radius: 10px; padding: 16px; background: var(--surface);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <span style="font-weight: 700; color: var(--navy);">Card ${index + 1}</span>
              <button type="button" class="button secondary compact-button remove-tile" style="min-height: 32px;" data-index="${index}">Remove</button>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px;">
              <label>Icon (single char)<input class="form-control" name="tile_icon_${index}" maxlength="2" value="${escapeHtml(tile.icon || '')}" required style="text-align: center; font-size: 24px; font-weight: 900;"></label>
              <label>Title<input class="form-control" name="tile_title_${index}" maxlength="50" value="${escapeHtml(tile.title || '')}" required></label>
            </div>
            <label style="margin-top: 8px;">Description<textarea class="form-control" name="tile_description_${index}" rows="2" maxlength="200" required>${escapeHtml(tile.description || '')}</textarea></label>
          </div>
        `).join('')}
      </div>
      <button type="button" class="button secondary" id="add-tile-btn" style="margin-top: 12px; max-width: 200px;" ${featuredTiles.length >= 4 ? 'disabled' : ''}>+ Add Feature Card</button>
    </fieldset>
  `;
}

function renderStatsEditor(stats, enabled) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">
        <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: 700;">
          <input type="checkbox" name="stats_section_enabled" ${enabled ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);"> Statistics Section
        </label>
      </legend>
      <div id="stats-list" style="display: grid; gap: 12px; margin-top: 12px;">
        ${stats.map((stat, index) => `
          <div class="stat-editor" data-index="${index}" style="border: 1px solid var(--border); border-radius: 10px; padding: 16px; background: var(--surface);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <span style="font-weight: 700; color: var(--navy);">Stat ${index + 1}</span>
              <button type="button" class="button secondary compact-button remove-stat" style="min-height: 32px;" data-index="${index}">Remove</button>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px;">
              <label>Icon/Emoji<input class="form-control" name="stat_icon_${index}" maxlength="4" value="${escapeHtml(stat.icon || '')}" style="text-align: center; font-size: 24px;"></label>
              <label>Label<input class="form-control" name="stat_label_${index}" maxlength="50" value="${escapeHtml(stat.label || '')}" required></label>
              <label>Value<input class="form-control" name="stat_value_${index}" maxlength="30" value="${escapeHtml(stat.value || '')}" required></label>
            </div>
          </div>
        `).join('')}
      </div>
      <button type="button" class="button secondary" id="add-stat-btn" style="margin-top: 12px; max-width: 200px;">+ Add Statistic</button>
    </fieldset>
  `;
}

function renderTestimonialsEditor(testimonials, enabled) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">
        <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: 700;">
          <input type="checkbox" name="testimonials_section_enabled" ${enabled ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);"> Testimonials Section
        </label>
      </legend>
      <div id="testimonials-list" style="display: grid; gap: 12px; margin-top: 12px;">
        ${testimonials.map((testimonial, index) => `
          <div class="testimonial-editor" data-index="${index}" style="border: 1px solid var(--border); border-radius: 10px; padding: 16px; background: var(--surface);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
              <span style="font-weight: 700; color: var(--navy);">Testimonial ${index + 1}</span>
              <button type="button" class="button secondary compact-button remove-testimonial" style="min-height: 32px;" data-index="${index}">Remove</button>
            </div>
            <label>Quote<textarea class="form-control" name="testimonial_quote_${index}" rows="3" maxlength="500" required>${escapeHtml(testimonial.quote || '')}</textarea></label>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-top: 12px;">
              <label>Author Name<input class="form-control" name="testimonial_author_${index}" maxlength="80" value="${escapeHtml(testimonial.author || '')}" required></label>
              <label>Role/Title<input class="form-control" name="testimonial_role_${index}" maxlength="80" value="${escapeHtml(testimonial.role || '')}"></label>
              <label>Department
                <select class="form-control" name="testimonial_department_${index}">
                  <option value="">Select department</option>
                  <option value="Computer Science" ${testimonial.department === 'Computer Science' ? 'selected' : ''}>Computer Science</option>
                  <option value="Software Engineering" ${testimonial.department === 'Software Engineering' ? 'selected' : ''}>Software Engineering</option>
                  <option value="Cybersecurity" ${testimonial.department === 'Cybersecurity' ? 'selected' : ''}>Cybersecurity</option>
                  <option value="NACOS Executive" ${testimonial.department === 'NACOS Executive' ? 'selected' : ''}>NACOS Executive</option>
                </select>
              </label>
              <label>Avatar URL (optional)<input class="form-control" name="testimonial_avatar_${index}" placeholder="https://example.com/avatar.jpg" value="${escapeHtml(testimonial.avatar || '')}"></label>
            </div>
          </div>
        `).join('')}
      </div>
      <button type="button" class="button secondary" id="add-testimonial-btn" style="margin-top: 12px; max-width: 200px;">+ Add Testimonial</button>
    </fieldset>
  `;
}

function renderExecutiveShowcaseEditor(hp) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">
        <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: 700;">
          <input type="checkbox" name="executive_showcase_enabled" ${hp.executive_showcase_enabled ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);"> Executive Showcase
        </label>
      </legend>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 16px;">
        <label>Number to Show
          <select class="form-control" name="executive_showcase_limit">
            ${[1,2,3,4,5,6,7,8,9,10,11,12].map(n => `<option value="${n}" ${hp.executive_showcase_limit === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
        <label>Layout Style
          <select class="form-control" name="executive_showcase_layout">
            <option value="grid" ${hp.executive_showcase_layout === 'grid' ? 'selected' : ''}>Grid</option>
            <option value="carousel" ${hp.executive_showcase_layout === 'carousel' ? 'selected' : ''}>Carousel/Slider</option>
            <option value="list" ${hp.executive_showcase_layout === 'list' ? 'selected' : ''}>Vertical List</option>
          </select>
        </label>
      </div>
      <p class="form-hint">Executives are pulled automatically from the Executive Positions page. Only active positions with portraits will display.</p>
    </fieldset>
  `;
}

function renderFeaturedCoursesEditor(hp) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">
        <label style="display: flex; align-items: center; gap: 10px; cursor: pointer; font-weight: 700;">
          <input type="checkbox" name="featured_courses_section_enabled" ${hp.featured_courses_section_enabled ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);"> Featured Courses
        </label>
      </legend>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-top: 16px;">
        <label>Number of Courses
          <select class="form-control" name="featured_courses_limit">
            ${[1,2,3,4,5,6].map(n => `<option value="${n}" ${hp.featured_courses_limit === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select>
        </label>
      </div>
      <p class="form-hint">Shows the latest published Academy courses. Courses must be published in the Academy Course Builder to appear here.</p>
    </fieldset>
  `;
}

function renderFourDEditor(hp) {
  return `
    <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px; background: linear-gradient(135deg, var(--gold-surface), var(--surface));">
      <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">✨ 4D Effects Configuration</legend>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px;">
        <label>
          <input type="checkbox" name="four_d_enabled" ${hp.four_d_enabled !== false ? 'checked' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);">
          Enable 4D Effects (3D tilt, parallax, glow)
        </label>
        <label>Effect Intensity (1-15)
          <input type="range" class="form-control" name="four_d_intensity" min="1" max="15" value="${hp.four_d_intensity || 5}" style="height: 8px;">
          <span id="intensity-value" style="font-weight: 700; color: var(--gold-dark);">${hp.four_d_intensity || 5}</span>
        </label>
      </div>
      <p class="form-hint">4D effects apply mouse-following 3D tilt to cards, hero elements, and interactive components. Respects <code>prefers-reduced-motion</code>.</p>
    </fieldset>
  `;
}

async function homepageEditorPage(session) {
  if (!session.capabilities.manageHomepage) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>The Super Admin must designate an executive office to manage homepage content.</p></div>');
  }
  const { data: homepage, error } = await supabase.from('portal_content')
    .select('id, title, subtitle, body, status, hero_eyebrow, hero_highlight, hero_animation, hero_background_style, hero_background_image, primary_cta_label, primary_cta_page, secondary_cta_label, secondary_cta_page, announcement_notice, visible_sections, featured_tiles, stats_section_enabled, stats, testimonials_section_enabled, testimonials, executive_showcase_enabled, executive_showcase_limit, executive_showcase_layout, featured_courses_section_enabled, featured_courses_limit, four_d_enabled, four_d_intensity')
    .eq('content_type', 'page').eq('slug', 'home')
    .maybeSingle();
  if (error) throw error;

  const hp = homepage || {};
  const featuredTiles = hp.featured_tiles || [];
  const stats = hp.stats || [];
  const testimonials = hp.testimonials || [];
  const visibleSections = hp.visible_sections || ['highlights', 'departments'];

  const sectionOptions = [
    ['hero', 'Hero Section'],
    ['announcement', 'Announcement Banner'],
    ['highlights', 'Feature Highlights'],
    ['stats', 'Statistics'],
    ['testimonials', 'Testimonials'],
    ['executives', 'Executive Showcase'],
    ['courses', 'Featured Courses'],
    ['departments', 'Departments'],
  ];

  return portalLayout(session, 'feature', `
    <section class="card">
      <p class="eyebrow">Public website</p><h1 class="page-title">Homepage Editor</h1>
      <p class="intro">Manage all homepage sections, content, and 4D effects. Changes publish immediately to the public homepage.</p>
      
      <form class="form" data-form="save-homepage" id="homepage-editor-form">
        <input type="hidden" name="contentId" value="${escapeHtml(hp.id || '')}">
        
        <!-- Section Visibility -->
        <fieldset style="margin-bottom: 24px; padding: 16px; border: 1px solid var(--border); border-radius: 10px;">
          <legend style="font-weight: 700; color: var(--navy); padding: 0 8px;">Section Visibility & Order</legend>
          <div class="form-hint" style="margin-bottom: 12px;">Drag to reorder (Hero always first). Uncheck to hide sections.</div>
          <div id="section-visibility-list" style="display: grid; gap: 8px;">
            ${sectionOptions.map(([value, label], index) => `
              <label style="display: flex; align-items: center; gap: 12px; padding: 10px 12px; background: ${index === 0 ? 'var(--gold-surface)' : 'var(--surface)'}; border-radius: 8px; border: 1px solid ${index === 0 ? 'var(--gold-border)' : 'var(--border)'};">
                <input type="checkbox" name="visible_sections" value="${value}" ${visibleSections.includes(value) ? 'checked' : ''} ${value === 'hero' ? 'disabled' : ''} style="width: 18px; height: 18px; accent-color: var(--navy);">
                <span style="flex: 1; font-weight: 600; color: var(--ink);">${label}</span>
                ${value !== 'hero' ? `<span class="drag-handle" style="color: var(--muted); cursor: grab;" title="Drag to reorder">⋮⋮</span>` : ''}
              </label>
            `).join('')}
          </div>
        </fieldset>

        <!-- Hero Section -->
        ${renderHeroSectionEditor(hp)}
        
        <!-- Announcement Banner -->
        ${renderAnnouncementEditor(hp)}
        
        <!-- Feature Highlights -->
        ${renderFeaturedTilesEditor(featuredTiles)}
        
        <!-- Statistics Section -->
        ${renderStatsEditor(stats, hp.stats_section_enabled)}
        
        <!-- Testimonials Section -->
        ${renderTestimonialsEditor(testimonials, hp.testimonials_section_enabled)}
        
        <!-- Executive Showcase Section -->
        ${renderExecutiveShowcaseEditor(hp)}
        
        <!-- Featured Courses Section -->
        ${renderFeaturedCoursesEditor(hp)}
        
        <!-- 4D Effects Configuration -->
        ${renderFourDEditor(hp)}

        <div data-form-message></div>
        <button class="button gold" type="submit">💾 Publish Homepage Changes</button>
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
    ${normalizeClassInviteUrl(item.url) ? `<a class="button" href="${escapeHtml(normalizeClassInviteUrl(item.url))}" target="_blank" rel="noopener noreferrer">Open class group →</a>` : '<span class="form-hint">This invite link is invalid or unavailable.</span>'}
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

async function delegatedToolAccessPage(session) {
  if (!hasAnyRole(session, ['Super Admin'])) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Access restricted</h1><p>Only a Super Admin may assign administrative tool access.</p></div>');
  }
  const [profilesResult, delegationsResult] = await Promise.all([
    supabase.from('profiles').select('id, full_name').eq('account_status', 'active').order('full_name'),
    supabase.from('role_delegations')
      .select('id, user_id, permission, reason, created_at, expires_at')
      .order('created_at', { ascending: false }),
  ]);
  if (profilesResult.error) throw profilesResult.error;
  if (delegationsResult.error) throw delegationsResult.error;

  const profiles = profilesResult.data ?? [];
  const profilesById = new Map(profiles.map((profile) => [profile.id, profile]));
  const delegations = delegationsResult.data ?? [];
  const tools = PORTAL_FEATURES.filter((feature) => feature.permission);
  const cards = tools.map((feature) => {
    const grants = delegations.filter((item) => item.permission === feature.permission);
    const activeGrants = grants.filter((grant) => !grant.expires_at || Date.parse(grant.expires_at) > Date.now());
    const availableProfiles = profiles.filter((profile) => !grants.some((grant) => grant.user_id === profile.id));
    const grantRows = grants.map((grant) => {
      const profile = profilesById.get(grant.user_id);
      const expired = grant.expires_at && Date.parse(grant.expires_at) <= Date.now();
      return `<li class="delegation-row">
        <span><strong>${escapeHtml(profile?.full_name || 'Inactive account')}</strong>
          <small>${expired ? 'Expired' : `Granted ${escapeHtml(new Date(grant.created_at).toLocaleDateString())}`} · ${escapeHtml(grant.reason)}</small></span>
        ${button('revoke-admin-permission', 'Remove access', 'button secondary compact-button', `data-delegation-id="${escapeHtml(grant.id)}" data-delegation-user="${escapeHtml(profile?.full_name || 'this account')}"`)}
      </li>`;
    }).join('');
    return `<article class="card admin-section permission-tool-card">
      <div><p class="eyebrow">${escapeHtml(feature.group)}</p><h2>${escapeHtml(feature.title)}</h2><p>${escapeHtml(feature.description)}</p></div>
      <form class="form admin-form" data-form="grant-admin-permission">
        <input type="hidden" name="permission" value="${escapeHtml(feature.permission)}">
        <label>Give access to<select class="form-control" name="userId" required>
          <option value="" disabled selected>${availableProfiles.length ? 'Select an account' : 'All active accounts already have access'}</option>
          ${availableProfiles.map((profile) => `<option value="${escapeHtml(profile.id)}">${escapeHtml(profile.full_name)} · ${escapeHtml(profile.id.slice(0, 8))}</option>`).join('')}
        </select></label>
        <label>Reason for access<input class="form-control" name="reason" minlength="8" maxlength="240" required placeholder="Required for the audit record"></label>
        <div data-form-message></div><button class="button" type="submit" ${availableProfiles.length ? '' : 'disabled'}>Assign tool access</button>
      </form>
      <h3>People with access (${activeGrants.length})</h3>
      <ul class="delegation-list">${grantRows || '<li class="meta">No additional users assigned.</li>'}</ul>
    </article>`;
  }).join('');

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Super Admin controls</p><h1>Tool access</h1>
      <p>Give trusted accounts access to individual tools without making them Super Admins. Add multiple people to each tool; each grant and removal is recorded.</p>
      <p class="form-hint">Account management, Super Admin invitations, audit logs and portal-wide menu settings remain restricted to Super Admins.</p>
      ${link('feature', 'Review access changes', 'button secondary', { slug: 'audit-logs' })}
    </section>
    <div class="request-list">${cards}</div>
  `);
}

async function academyAdminPage(session) {
  if (!session.capabilities.reviewAcademyApplications) {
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
    </form>` : request.status === 'approved' ? `<div style="display:flex;gap:8px;align-items:center;">
      <span class="status-chip status-active">Approved</span>
      <button class="button secondary compact-button" data-action="revoke-academy-access" data-user-id="${escapeHtml(request.user_id)}" title="Remove from academy">Remove</button>
    </div>` : `<span class="status-chip ${request.status === 'approved' ? 'status-active' : 'status-warning'}">${escapeHtml(request.status)}</span>`;
    return `<article class="card request-card"><div><h3>${escapeHtml(details.fullName || profile?.full_name || 'Unknown account')}</h3>
      <p>${escapeHtml(details.email || 'No email provided')} · ${escapeHtml(details.applicantType === 'external-learner' ? 'External learner' : 'NACOS student')}</p>
      <p>${escapeHtml(details.phoneNumber || 'No phone number provided')}</p>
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

async function resourceCentrePage(session, archiveOnly = false) {
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const isClassRep = hasAnyRole(session, ['Class Representative']);
  const canUpload = isAdmin || isClassRep;
  
  let resourceQuery = supabase.from('campus_resources')
    .select('id, title, description, department, course_code, academic_level, session, category, storage_path, drive_url, visibility, status, created_at, uploaded_by, file_type, version, parent_resource_id, extracted_text, text_extracted_at, file_size, original_filename')
    .order('created_at', { ascending: false });
  if (archiveOnly) resourceQuery = resourceQuery.eq('category', 'NACOS Archive');
  const { data: resources, error } = await resourceQuery;
  if (error) throw error;

  // Fetch uploader names for Super Admin view
  let uploaderNames = new Map();
  if (isAdmin && resources?.length) {
    const uploaderIds = [...new Set(resources.map(r => r.uploaded_by).filter(Boolean))];
    if (uploaderIds.length) {
      const { data: profiles } = await supabase.from('profiles')
        .select('id, full_name, admission_number')
        .in('id', uploaderIds);
      if (profiles) {
        for (const p of profiles) {
          uploaderNames.set(p.id, `${p.full_name || 'Unknown'} (${p.admission_number || 'N/A'})`);
        }
      }
    }
  }

  // Group resources by parent_resource_id for versioning display
  const resourceMap = new Map();
  const rootResources = [];
  for (const resource of resources ?? []) {
    const key = resource.parent_resource_id || resource.id;
    if (!resourceMap.has(key)) {
      resourceMap.set(key, []);
    }
    resourceMap.get(key).push(resource);
  }
  
  // Sort versions within each group (newest first)
  for (const [key, versions] of resourceMap) {
    versions.sort((a, b) => b.version - a.version);
    rootResources.push(versions[0]); // Show latest version by default
  }

  const cards = await Promise.all(rootResources.map(async (resource) => {
    const versions = resourceMap.get(resource.parent_resource_id || resource.id) || [resource];
    let downloadUrl = '';
    let previewUrl = '';
    const isPdf = resource.file_type === 'pdf' || resource.storage_path?.endsWith('.pdf');
    
    if (resource.drive_url && (resource.status === 'published' || isAdmin)) {
      downloadUrl = normalizeGoogleDriveShareUrl(resource.drive_url);
      if (isPdf || resource.drive_url.includes('/file/d/')) {
        const fileIdMatch = resource.drive_url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (fileIdMatch) {
          previewUrl = `https://drive.google.com/file/d/${fileIdMatch[1]}/preview`;
        }
      }
    } else if (resource.storage_path && (resource.status === 'published' || isAdmin)) {
      const { data, error: urlError } = await supabase.storage
        .from('nacos-campus-resources')
        .createSignedUrl(resource.storage_path, 300);
      if (urlError) throw urlError;
      downloadUrl = data.signedUrl;
      if (isPdf) {
        previewUrl = data.signedUrl;
      }
    }
    
    const uploaderInfo = isAdmin && resource.uploaded_by 
      ? `<p class="meta uploader-info">Uploaded by: ${escapeHtml(uploaderNames.get(resource.uploaded_by) || 'Unknown')}</p>`
      : '';
    
    // Version badge
    const versionBadge = versions.length > 1 
      ? `<span class="badge version-badge" data-versions='${JSON.stringify(versions.map(v => ({id: v.id, version: v.version, status: v.status, created_at: v.created_at, file_size: v.file_size, original_filename: v.original_filename}))) }'>v${resource.version} (${versions.length} versions)</span>`
      : `<span class="badge version-badge">v${resource.version}</span>`;
    
    const statusControl = isAdmin
      ? `<div class="account-actions">
          ${resource.status !== 'published' ? button('resource-status', 'Publish', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}" data-next-status="published"`) : ''}
          ${resource.status !== 'archived' ? button('resource-status', 'Archive', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}" data-next-status="archived"`) : ''}
          ${resource.status !== 'draft' ? button('resource-status', 'Return to draft', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}" data-next-status="draft"`) : ''}
          ${resource.status !== 'archived' ? button('resource-delete', 'Delete', 'button danger compact-button', `data-resource-id="${escapeHtml(resource.id)}"`) : ''}
          ${versions.length > 1 ? button('resource-versions', 'Versions', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}"`) : ''}
          ${isPdf && resource.storage_path ? button('resource-extract-text', 'Extract Text', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}"`) : ''}
        </div>`
      : (isClassRep && resource.uploaded_by === session.user.id && resource.status === 'draft'
        ? `<div class="account-actions">
            ${button('resource-status', 'Publish', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}" data-next-status="published"`) }
            ${button('resource-delete', 'Delete', 'button danger compact-button', `data-resource-id="${escapeHtml(resource.id)}"`) }
            ${isPdf && resource.storage_path ? button('resource-extract-text', 'Extract Text', 'button secondary compact-button', `data-resource-id="${escapeHtml(resource.id)}"`) : ''}
          </div>`
        : '');

    const previewButton = previewUrl && (resource.status === 'published' || isAdmin || (isClassRep && resource.uploaded_by === session.user.id))
      ? `<button class="button secondary compact-button preview-btn" data-preview-url="${escapeHtml(previewUrl)}" data-title="${escapeHtml(resource.title)}">Preview PDF</button>`
      : '';

    const textPreviewButton = resource.extracted_text && (resource.status === 'published' || isAdmin || (isClassRep && resource.uploaded_by === session.user.id))
      ? `<button class="button secondary compact-button text-preview-btn" data-resource-id="${escapeHtml(resource.id)}" data-title="${escapeHtml(resource.title)}">View Extracted Text</button>`
      : '';

    const newVersionButton = isAdmin && isPdf && resource.storage_path
      ? `<button class="button primary compact-button new-version-btn" data-resource-id="${escapeHtml(resource.id)}" data-title="${escapeHtml(resource.title)}">New Version</button>`
      : '';

    return `<article class="card request-card" data-resource-id="${escapeHtml(resource.id)}">
      <div class="resource-header">
        ${isAdmin ? `<input type="checkbox" class="resource-checkbox" data-action="resource-checkbox" data-resource-id="${escapeHtml(resource.id)}" aria-label="Select resource for bulk actions">` : ''}
        <p class="eyebrow">${escapeHtml(resource.category)} · ${escapeHtml(resource.status)} ${versionBadge}</p>
        <h2>${escapeHtml(resource.title)}</h2>
      </div>
      <p>${escapeHtml(resource.description || 'No description provided.')}</p>
      <p class="meta">${escapeHtml(resource.department || 'All departments')} · ${escapeHtml(resource.course_code || 'All courses')} · Level ${escapeHtml(resource.academic_level || 'All levels')} · ${escapeHtml(resource.session || 'All sessions')}</p>
      ${uploaderInfo}
      <div class="resource-actions">
        ${downloadUrl ? `<a class="button secondary compact-button" href="${escapeHtml(downloadUrl)}" target="_blank" rel="noopener noreferrer">${resource.drive_url ? 'Open Google Drive' : 'Download file'}</a>` : '<span class="meta">Draft document — not published</span>'}
        ${previewButton}
        ${textPreviewButton}
        ${newVersionButton}
      </div>
      ${statusControl}
    </article>`;
  }));
  
  const title = archiveOnly ? 'NACOS Archive' : 'Resource Centre';
  
  // Build upload form for both Super Admins and Class Reps
  const uploadForm = canUpload ? `<section class="card admin-section"><h2>${isAdmin ? 'Add a resource' : 'Upload a resource'}</h2>
    <p class="form-hint">${isAdmin 
      ? 'Add a Google Drive share link or upload a PDF file. Google Drive sharing settings control document access; portal visibility controls who can see this link here.'
      : 'Upload a PDF file for your class. You can publish it when ready. Super Admins can also delete resources.'
    }</p>
    <form class="form" data-form="save-resource" enctype="multipart/form-data">
      <label>Title<input class="form-control" name="title" minlength="2" maxlength="160" required></label>
      <label>Description<textarea class="form-control" name="description" maxlength="1000" rows="3"></textarea></label>
      <div class="grid two">
        <label>Category<select class="form-control" name="category" required>
          <option value="Lecture notes">Lecture notes</option><option value="Tutorial">Tutorial</option>
          <option value="Practical">Practical</option><option value="Past questions">Past questions</option>
          ${isAdmin ? '<option value="NACOS Archive">NACOS Archive</option>' : ''}
        </select></label>
        <label>Department<select class="form-control" name="department"><option value="">All departments</option>
          <option>Computer Science</option><option>Software Engineering</option><option>Cybersecurity</option>
        </select></label>
        <label>Course code<input class="form-control" name="courseCode" maxlength="30"></label>
        <label>Academic level<select class="form-control" name="academicLevel"><option value="">All levels</option>
          <option>100</option><option>200</option><option>300</option><option>400</option><option>500</option>
        </select></label>
        <label>Academic session<input class="form-control" name="session" maxlength="20"></label>
        <label>Visibility<select class="form-control" name="visibility"><option value="restricted">Active portal users</option><option value="public">Public</option></select></label>
      </div>
      <div class="upload-options">
        <label>Google Drive link (optional)<input class="form-control" name="driveUrl" type="url" inputmode="url" placeholder="https://drive.google.com/file/d/..." maxlength="2048"></label>
        <label>Or upload PDF file<input class="form-control" name="pdfFile" type="file" accept=".pdf"></label>
      </div>
      <p class="form-hint">Provide either a Google Drive link OR upload a PDF file. For CBT question generation, PDF uploads are preferred.</p>
      <div data-form-message></div><button class="button" type="submit">${isAdmin ? 'Save resource link' : 'Upload resource'}</button>
    </form>
  </section>` : '';

  // Bulk actions bar for Super Admins
  const bulkActionsBar = isAdmin ? `<section class="card admin-section bulk-actions-bar hidden" id="bulk-actions-bar">
    <div class="bulk-actions-header">
      <span id="bulk-selected-count">0</span> resources selected
      <button class="button secondary compact-button" id="bulk-clear-selection">Clear selection</button>
    </div>
    <div class="bulk-actions-buttons">
      <button class="button secondary" id="bulk-publish" disabled>Publish selected</button>
      <button class="button secondary" id="bulk-archive" disabled>Archive selected</button>
      <button class="button danger" id="bulk-delete" disabled>Delete selected</button>
    </div>
  </section>` : '';

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Learning resources</p><h1>${title}</h1>
      <p>Browse NACOS learning materials and approved historical documents. Private student data must not be uploaded.</p>
      ${archiveOnly ? link('feature', 'Open Resource Centre', 'button secondary', { slug: 'resources' }) : link('feature', 'Open NACOS Archive', 'button secondary', { slug: 'archive' })}
    </section>
    ${uploadForm}
    ${bulkActionsBar}
    <section class="request-list" id="resource-list">
      ${cards.join('') || `<article class="card"><p>No ${archiveOnly ? 'archive documents' : 'resources'} have been published yet.</p></article>`}
    </section>
    
    <!-- PDF Preview Modal -->
    <div id="pdf-preview-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="pdf-preview-title">
      <div class="modal-backdrop"></div>
      <div class="modal-content pdf-preview-content">
        <header class="modal-header">
          <h2 id="pdf-preview-title">PDF Preview</h2>
          <button class="modal-close" aria-label="Close preview">&times;</button>
        </header>
        <div class="modal-body">
          <iframe id="pdf-preview-frame" src="" frameborder="0" style="width: 100%; height: 70vh; border: none;"></iframe>
        </div>
      </div>
    </div>
    
    <!-- Extracted Text Preview Modal -->
    <div id="text-preview-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="text-preview-title">
      <div class="modal-backdrop"></div>
      <div class="modal-content text-preview-content">
        <header class="modal-header">
          <h2 id="text-preview-title">Extracted Text Preview</h2>
          <button class="modal-close" aria-label="Close preview">&times;</button>
        </header>
        <div class="modal-body">
          <div class="text-preview-toolbar">
            <button class="button secondary compact-button" id="copy-extracted-text">Copy Text</button>
            <button class="button primary compact-button" id="generate-cbt-from-text">Generate CBT Questions</button>
            <span class="text-stats" id="text-stats"></span>
          </div>
          <pre id="extracted-text-content" style="white-space: pre-wrap; max-height: 60vh; overflow: auto; font-family: monospace; font-size: 0.9rem; line-height: 1.6;"></pre>
        </div>
      </div>
    </div>
    
    <!-- Version History Modal -->
    <div id="version-history-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="version-history-title">
      <div class="modal-backdrop"></div>
      <div class="modal-content version-history-content">
        <header class="modal-header">
          <h2 id="version-history-title">Version History</h2>
          <button class="modal-close" aria-label="Close">&times;</button>
        </header>
        <div class="modal-body">
          <table class="version-history-table">
            <thead>
              <tr><th>Version</th><th>Status</th><th>Date</th><th>File</th><th>Size</th><th>Actions</th></tr>
            </thead>
            <tbody id="version-history-body"></tbody>
          </table>
        </div>
      </div>
    </div>
    
    <!-- New Version Upload Modal -->
    <div id="new-version-modal" class="modal hidden" role="dialog" aria-modal="true" aria-labelledby="new-version-title">
      <div class="modal-backdrop"></div>
      <div class="modal-content">
        <header class="modal-header">
          <h2 id="new-version-title">Upload New Version</h2>
          <button class="modal-close" aria-label="Close">&times;</button>
        </header>
        <div class="modal-body">
          <form class="form" id="new-version-form">
            <input type="hidden" name="resourceId" id="new-version-resource-id">
            <p>Upload a new PDF version for <strong id="new-version-resource-title"></strong>. Current version will be preserved.</p>
            <label>New PDF file<input class="form-control" name="pdfFile" type="file" accept=".pdf" required></label>
            <label>Change description (optional)<textarea class="form-control" name="changeDescription" rows="2" placeholder="What changed in this version?"></textarea></label>
            <div data-form-message></div>
            <div class="form-actions">
              <button type="button" class="button secondary modal-close">Cancel</button>
              <button type="submit" class="button primary">Upload New Version</button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `);
}

async function notificationsPage(session) {
  const { data: notifications, error } = await supabase.from('notifications')
    .select('id, category, title, body, href, read_at, created_at')
    .eq('user_id', session.user.id)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  const items = (notifications ?? []).map((notification) => `
    <article class="card request-card ${notification.read_at ? '' : 'notification-unread'}">
      <div><p class="eyebrow">${escapeHtml(notification.category)} · ${escapeHtml(new Date(notification.created_at).toLocaleString())}</p>
        <h2>${escapeHtml(notification.title)}</h2><p>${escapeHtml(notification.body)}</p>
        ${safeInternalHref(notification.href, location.origin) ? `<a data-route href="${escapeHtml(safeInternalHref(notification.href, location.origin))}">Open related page</a>` : ''}
      </div>
      ${notification.read_at ? '<span class="meta">Read</span>' : button('mark-notification-read', 'Mark as read', 'button secondary compact-button', `data-notification-id="${escapeHtml(notification.id)}"`)}
    </article>`).join('');
  const adminForm = hasAnyRole(session, ['Super Admin']) ? `
    <section class="card admin-section"><h2>Send a portal announcement</h2>
      <p class="form-hint">This creates an in-app notification for every active account. It does not send email or SMS.</p>
      <form class="form" data-form="broadcast-notification">
        <label>Title<input class="form-control" name="title" minlength="2" maxlength="120" required></label>
        <label>Message<textarea class="form-control" name="body" minlength="1" maxlength="1000" rows="4" required></textarea></label>
        <div data-form-message></div><button class="button" type="submit">Send to active accounts</button>
      </form>
    </section>` : '';
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Community</p><h1>Notifications</h1>
      <p>Private portal updates and announcements for your account.</p></section>
    ${adminForm}
    <section class="request-list">${items || '<article class="card"><p>You have no notifications yet.</p></article>'}</section>
  `);
}

async function communityForumPage(session) {
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  let postQuery = supabase.from('community_posts')
    .select('id, user_id, title, body, created_at, status')
    .order('created_at', { ascending: false })
    .limit(50);
  if (!isAdmin) postQuery = postQuery.eq('status', 'published');
  const { data: posts, error: postsError } = await postQuery;
  if (postsError) throw postsError;
  const postIds = (posts ?? []).map((post) => post.id);
  const commentsResult = postIds.length
    ? await supabase.from('community_comments')
      .select('id, post_id, user_id, body, created_at')
      .in('post_id', postIds)
      .order('created_at')
      .limit(500)
    : { data: [], error: null };
  if (commentsResult.error) throw commentsResult.error;
  const commentsByPost = new Map();
  for (const comment of commentsResult.data ?? []) {
    const comments = commentsByPost.get(comment.post_id) ?? [];
    comments.push(comment);
    commentsByPost.set(comment.post_id, comments);
  }
  const cards = (posts ?? []).map((post) => {
    const comments = (commentsByPost.get(post.id) ?? []).map((comment) => `
      <article class="notice"><p>${escapeHtml(comment.body)}</p>
        <small>${comment.user_id === session.user.id ? 'You' : 'NACOS student'} · ${escapeHtml(new Date(comment.created_at).toLocaleString())}</small>
      </article>`).join('');
    return `<article class="card admin-section">
      <p class="eyebrow">${post.user_id === session.user.id ? 'Your post' : 'Student discussion'} · ${escapeHtml(new Date(post.created_at).toLocaleString())}</p>
      <h2>${escapeHtml(post.title)}</h2><p>${escapeHtml(post.body)}</p>
      <div class="request-list">${comments || '<p class="meta">No replies yet.</p>'}</div>
      ${session.roles.includes('Student') && session.profile.admission_number ? `<form class="form" data-form="community-comment" data-post-id="${escapeHtml(post.id)}">
        <label>Reply<textarea class="form-control" name="body" minlength="2" maxlength="2000" rows="2" required></textarea></label>
        <div data-form-message></div><button class="button secondary compact-button" type="submit">Post reply</button>
      </form>` : ''}${isAdmin ? button('remove-community-post', 'Remove post', 'button secondary compact-button', `data-post-id="${escapeHtml(post.id)}"`) : ''}
    </article>`;
  }).join('');
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Community</p><h1>Student Forum</h1>
      <p>Discuss computing and campus life respectfully. Do not post private information, passwords, or allegations about identifiable people.</p></section>
    <section class="card admin-section"><h2>Start a discussion</h2>
      <form class="form" data-form="community-post">
        <label>Title<input class="form-control" name="title" minlength="5" maxlength="160" required></label>
        <label>Message<textarea class="form-control" name="body" minlength="10" maxlength="5000" rows="4" required></textarea></label>
        <div data-form-message></div><button class="button" type="submit">Publish discussion</button>
      </form>
    </section>
    <section class="request-list">${cards || '<article class="card"><p>No discussions yet. Start the first one.</p></article>'}</section>
  `);
}

async function studentServiceItemsPage(session, slug) {
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const canRegister = session.roles.includes('Student') && Boolean(session.profile.admission_number);
  const labels = {
    'lost-found': ['Lost & Found', 'Report a lost item or help reunite a found item with its owner. Do not post phone numbers or sensitive personal details.'],
    complaints: ['Complaints & Support', 'Submit a private concern. Only you and authorized Super Admins can read it. Do not use this form for emergencies.'],
    marketplace: ['Student Marketplace', 'Post a student listing for moderator review. No payments, escrow, or in-app messaging are provided. Meet safely and independently verify items.'],
    calendar: ['Campus Calendar', 'Review published academic and association dates.'],
    competitions: ['Competitions & Hackathons', 'Discover approved competitions and register before their start time.'],
    careers: ['Careers & Opportunities', 'Browse opportunities reviewed and published by NACOS administrators. Verify details with the provider before applying.'],
  };
  const [title, description] = labels[slug];
  const { data: items, error } = await supabase.from('student_service_items')
    .select('id, service_slug, created_by, title, body, category, location, starts_at, ends_at, status, created_at')
    .eq('service_slug', slug)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;

  let registrations = new Set();
  if (slug === 'competitions') {
    const { data: rows, error: registrationError } = await supabase.from('competition_registrations')
      .select('item_id')
      .eq('user_id', session.user.id);
    if (registrationError) throw registrationError;
    registrations = new Set((rows ?? []).map((row) => row.item_id));
  }
  const cards = (items ?? []).map((item) => {
    let action = '';
    if (isAdmin) {
      const options = slug === 'complaints'
        ? [['resolved', 'Mark resolved'], ['closed', 'Close']]
        : slug === 'lost-found'
          ? [['published', 'Publish'], ['resolved', 'Mark resolved'], ['closed', 'Close']]
          : [['published', 'Publish'], ['archived', 'Archive']];
      action = `<div class="account-actions">${options.filter(([status]) => status !== item.status)
        .map(([status, label]) => button('service-item-status', label, 'button secondary compact-button',
          `data-item-id="${escapeHtml(item.id)}" data-next-status="${status}"`)).join('')}</div>`;
    } else if (canRegister && slug === 'competitions' && item.status === 'published' && (!item.starts_at || new Date(item.starts_at) > new Date())) {
      action = registrations.has(item.id)
        ? '<span class="status-chip status-active">Registered</span>'
        : button('register-competition', 'Register', 'button secondary compact-button', `data-item-id="${escapeHtml(item.id)}"`);
    }
    return `<article class="card request-card"><div>
      <p class="eyebrow">${escapeHtml(item.category || title)} · ${escapeHtml(item.status)}</p>
      <h2>${escapeHtml(item.title)}</h2><p>${escapeHtml(item.body)}</p>
      ${item.starts_at ? `<p class="meta">${escapeHtml(new Date(item.starts_at).toLocaleString())}${item.ends_at ? ` – ${escapeHtml(new Date(item.ends_at).toLocaleString())}` : ''}${item.location ? ` · ${escapeHtml(item.location)}` : ''}</p>` : ''}
      ${['complaints', 'lost-found', 'marketplace'].includes(slug) ? `<p class="meta">${item.created_by === session.user.id ? 'Submitted by you' : 'Student submission'} · ${escapeHtml(new Date(item.created_at).toLocaleDateString())}</p>` : ''}
    </div>${action}</article>`;
  }).join('');

  const eventAdminForm = isAdmin && ['calendar', 'competitions', 'careers'].includes(slug) ? `
    <section class="card admin-section"><h2>Publish an item</h2>
      <form class="form" data-form="create-service-item" data-service-slug="${slug}">
        <label>Title<input class="form-control" name="title" minlength="3" maxlength="160" required></label>
        <label>Description<textarea class="form-control" name="body" minlength="10" maxlength="3000" rows="4" required></textarea></label>
        <label>Category<input class="form-control" name="category" maxlength="100" placeholder="${slug === 'careers' ? 'Internship, scholarship, entry-level role…' : 'Optional category'}"></label>
        ${slug !== 'careers' ? `<label>Location<input class="form-control" name="location" maxlength="120"></label>
          <div class="grid two"><label>Start date and time<input class="form-control" name="startsAt" type="datetime-local"></label>
          <label>End date and time<input class="form-control" name="endsAt" type="datetime-local"></label></div>` : ''}
        <div data-form-message></div><button class="button" type="submit">Publish</button>
      </form>
    </section>` : '';
  const requestForm = !isAdmin && ['lost-found', 'complaints', 'marketplace'].includes(slug) ? `
    <section class="card admin-section"><h2>${slug === 'complaints' ? 'Submit a private concern' : slug === 'lost-found' ? 'Submit a report' : 'Create a listing'}</h2>
      <form class="form" data-form="create-service-item" data-service-slug="${slug}">
        <label>Title<input class="form-control" name="title" minlength="3" maxlength="160" required></label>
        <label>${slug === 'complaints' ? 'Private details' : 'Description'}<textarea class="form-control" name="body" minlength="10" maxlength="3000" rows="5" required></textarea></label>
        <label>Category<input class="form-control" name="category" maxlength="100" placeholder="${slug === 'lost-found' ? 'Lost or found' : 'Optional'}"></label>
        ${slug === 'lost-found' ? '<label>General location (do not enter a home address)<input class="form-control" name="location" maxlength="120"></label>' : ''}
        <div data-form-message></div><button class="button" type="submit">Submit for review</button>
      </form>
    </section>` : '';
  const note = slug === 'complaints' ? '<p class="form-hint">Only you and authorized Super Admins can view a complaint. Admins may contact you through the portal if follow-up is needed.</p>' : '';
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Student services</p><h1>${title}</h1><p>${description}</p>${note}</section>
    ${eventAdminForm}${requestForm}
    <section class="request-list">${cards || `<article class="card"><p>No ${escapeHtml(title.toLowerCase())} entries are available yet.</p></article>`}</section>
  `);
}

async function studentTimetablePage(session) {
  const { data: entries, error } = await supabase.from('student_timetable_entries')
    .select('id, course_code, course_title, weekday, starts_at, ends_at, venue, academic_session')
    .eq('user_id', session.user.id)
    .order('weekday')
    .order('starts_at');
  if (error) throw error;
  const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const conflicts = new Set();
  for (let first = 0; first < (entries ?? []).length; first += 1) {
    for (let second = first + 1; second < entries.length; second += 1) {
      const current = entries[first];
      const other = entries[second];
      if (current.weekday === other.weekday
          && current.starts_at < other.ends_at
          && other.starts_at < current.ends_at) {
        conflicts.add(current.id);
        conflicts.add(other.id);
      }
    }
  }
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Student services</p><h1>Smart Timetable</h1>
      <p>Organize your own classes and identify scheduling conflicts. This is a personal planner, not an official UDUS timetable.</p></section>
    <section class="card admin-section"><h2>Add a class</h2>
      <form class="form" data-form="save-timetable-entry">
        <label>Course code<input class="form-control" name="courseCode" minlength="2" maxlength="30" required></label>
        <label>Course title<input class="form-control" name="courseTitle" minlength="2" maxlength="160" required></label>
        <div class="grid two"><label>Day<select class="form-control" name="weekday">${weekdays.map((day, index) => `<option value="${index + 1}">${day}</option>`).join('')}</select></label>
          <label>Venue<input class="form-control" name="venue" maxlength="120"></label>
          <label>Starts<input class="form-control" name="startsAt" type="time" required></label>
          <label>Ends<input class="form-control" name="endsAt" type="time" required></label></div>
        <label>Academic session<input class="form-control" name="academicSession" minlength="4" maxlength="20" required></label>
        <div data-form-message></div><button class="button" type="submit">Add to timetable</button>
      </form>
    </section>
    <section class="request-list">${(entries ?? []).map((entry) => `<article class="card request-card">
      <div><p class="eyebrow">${weekdays[Number(entry.weekday) - 1]} · ${escapeHtml(entry.academic_session)}</p>
        <h2>${escapeHtml(entry.course_code)} — ${escapeHtml(entry.course_title)}</h2>
        <p>${escapeHtml(entry.starts_at.slice(0, 5))}–${escapeHtml(entry.ends_at.slice(0, 5))} · ${escapeHtml(entry.venue || 'Venue not set')}</p>
        ${conflicts.has(entry.id) ? '<p class="form-error">This time overlaps another class in your timetable.</p>' : ''}</div>
      ${button('delete-timetable-entry', 'Remove', 'button secondary compact-button', `data-entry-id="${escapeHtml(entry.id)}"`)}
    </article>`).join('') || '<article class="card"><p>Your timetable is empty.</p></article>'}</section>
  `);
}

function academicForecastPage(session) {
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Student services</p><h1>Academic Forecast</h1>
      <p>Estimate a GPA from results you enter. This calculator does not read or change official academic records.</p></section>
    <form class="card admin-section form" data-form="calculate-gpa">
      <div class="grid two">${Array.from({ length: 8 }, (_, index) => `<fieldset class="card">
        <legend>Course ${index + 1}</legend>
        <label>Credit units<input class="form-control" name="units-${index}" type="number" min="0" max="30" step="1" value="0"></label>
        <label>Grade point<input class="form-control" name="points-${index}" type="number" min="0" max="5" step="0.01" value="0"></label>
      </fieldset>`).join('')}</div>
      <p class="intro">Estimated GPA: <strong data-gpa-result>0.00</strong></p>
      <div data-form-message></div><button class="button" type="submit">Calculate estimate</button>
    </form>
  `);
}

async function leaderboardPage(session) {
  const { data: leaderboard, error } = await supabase.rpc('get_opt_in_leaderboard', { requested_limit: 20 });
  if (error) throw error;
  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Community</p><h1>Learning Leaderboard</h1>
      <p>Ranks completed Academy lessons only for approved learners who opt in. No admission number or email is shown.</p></section>
    <section class="card admin-section"><form class="form" data-form="save-leaderboard-preference">
      <label><span><input type="checkbox" name="optIn" ${session.profile.leaderboard_opt_in ? 'checked' : ''}> Show my name and Academy lesson count on the leaderboard</span></label>
      <div data-form-message></div><button class="button secondary" type="submit">Save privacy choice</button>
    </form></section>
    <div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Rank</th><th>Student (opted in)</th><th>Completed Academy lessons</th></tr></thead>
      <tbody>${(leaderboard ?? []).map((row) => `<tr><td>${Number(row.rank)}</td><td>${escapeHtml(row.display_name)}</td><td>${Number(row.completed_lessons)}</td></tr>`).join('')
        || '<tr><td colspan="3">No opted-in learners are listed yet.</td></tr>'}</tbody></table></div>
  `);
}

function cbtDraftEditor() {
  if (!cbtDraft) return '';
  const questions = cbtDraft.questions.map((question, questionIndex) => {
    const tags = question.tags || {};
    const qualityScore = question.qualityScore || 0;
    const qualityPercent = Math.round(qualityScore * 100);
    const qualityClass = qualityPercent >= 70 ? 'quality-high' : qualityPercent >= 40 ? 'quality-medium' : 'quality-low';
    
    return `
    <fieldset class="card admin-section" data-cbt-question>
      <legend>
        Question ${questionIndex + 1}
        <span class="question-meta">
          ${tags.topic ? `<span class="badge badge-topic">${escapeHtml(tags.topic)}</span>` : ''}
          ${tags.difficulty ? `<span class="badge badge-difficulty badge-${tags.difficulty}">${escapeHtml(tags.difficulty)}</span>` : ''}
          ${tags.bloomLevel ? `<span class="badge badge-bloom">${escapeHtml(tags.bloomLevel)}</span>` : ''}
          <span class="badge badge-quality ${qualityClass}">Quality: ${qualityPercent}%</span>
        </span>
      </legend>
      <label>Question text<textarea class="form-control" name="prompt-${questionIndex}" minlength="10" maxlength="1000" rows="3" required>${escapeHtml(question.prompt)}</textarea></label>
      <div class="grid two">${question.options.map((option, optionIndex) => `
        <label>Option ${optionIndex + 1}<input class="form-control" name="option-${questionIndex}-${optionIndex}" maxlength="240" value="${escapeHtml(option)}" required></label>
      `).join('')}</div>
      <label>Correct answer<select class="form-control" name="correct-${questionIndex}" required>
        ${question.options.map((option, optionIndex) => `<option value="${optionIndex}" ${question.correctOption === optionIndex ? 'selected' : ''}>Option ${optionIndex + 1}: ${escapeHtml(option)}</option>`).join('')}
      </select></label>
      ${tags.learningObjective ? `<label>Learning Objective<textarea class="form-control" name="learningObjective-${questionIndex}" maxlength="500" rows="2" readonly>${escapeHtml(tags.learningObjective)}</textarea></label>` : ''}
      <details><summary>Review source text</summary><p>${escapeHtml(question.sourceExcerpt || '')}</p></details>
      ${question.distractorQuality ? `<details><summary>Distractor Quality Analysis</summary><pre>${escapeHtml(JSON.stringify(question.distractorQuality, null, 2))}</pre></details>` : ''}
      ${question.distractorMethod ? `<p class="form-hint">Distractor method: ${escapeHtml(question.distractorMethod)}</p>` : ''}
      <input type="hidden" name="generationMethod-${questionIndex}" value="${escapeHtml(question.generationMethod || 'template')}">
      <input type="hidden" name="generationModel-${questionIndex}" value="${escapeHtml(question.generationModel || 'template')}">
      <input type="hidden" name="qualityScore-${questionIndex}" value="${qualityScore}">
      <input type="hidden" name="topic-${questionIndex}" value="${escapeHtml(tags.topic || '')}">
      <input type="hidden" name="topicCategory-${questionIndex}" value="${escapeHtml(tags.topicCategory || '')}">
      <input type="hidden" name="difficulty-${questionIndex}" value="${escapeHtml(tags.difficulty || '')}">
      <input type="hidden" name="bloomLevel-${questionIndex}" value="${escapeHtml(tags.bloomLevel || '')}">
      <input type="hidden" name="learningObjective-${questionIndex}" value="${escapeHtml(tags.learningObjective || '')}">
    </fieldset>
  `;
  }).join('');
  
  const generationMethods = getGenerationMethods();
  const questionTypes = getQuestionTypes();
  
  return `<section class="card admin-section"><h2>Review generated question draft</h2>
    <p class="notice">Questions were generated using <strong>${escapeHtml(cbtDraft.generationMethod || 'template')}</strong> method. Review every question and answer before saving or publishing.</p>
    <form class="form" data-form="save-cbt-assessment">
      <label>Assessment title<input class="form-control" name="title" minlength="3" maxlength="160" value="${escapeHtml(cbtDraft.title)}" required></label>
      <label>Description<textarea class="form-control" name="description" maxlength="1000" rows="3">${escapeHtml(cbtDraft.description)}</textarea></label>
      <label>Duration in minutes<input class="form-control" name="duration" type="number" min="5" max="180" value="${escapeHtml(cbtDraft.duration)}" required></label>
      <input type="hidden" name="generationMethod" value="${escapeHtml(cbtDraft.generationMethod || 'template')}">
      <input type="hidden" name="questionType" value="${escapeHtml(cbtDraft.questionType || 'mcq')}">
      ${questions}
      <div data-form-message></div><button class="button" type="submit">Save as unpublished draft</button>
    </form>
  </section>`;
}

async function cbtPage(session, attemptId = '') {
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  if (attemptId) {
    const { data: attempt, error: attemptError } = await supabase.from('cbt_attempts')
      .select('id, assessment_id, started_at, submitted_at, score, total_questions')
      .eq('id', attemptId)
      .maybeSingle();
    if (attemptError) throw attemptError;
    if (!attempt) return portalLayout(session, 'feature', '<div class="card"><h1>Attempt not found</h1></div>');
    const { data: assessment, error: assessmentError } = await supabase.from('cbt_assessments')
      .select('title, duration_minutes')
      .eq('id', attempt.assessment_id)
      .maybeSingle();
    if (assessmentError) throw assessmentError;
    if (!assessment) return portalLayout(session, 'feature', '<div class="card"><h1>Assessment is no longer available</h1></div>');
    if (attempt.submitted_at) {
      return portalLayout(session, 'feature', `<section class="card"><p class="eyebrow">Assessment complete</p>
        <h1>${escapeHtml(assessment.title)}</h1>
        <p class="intro">Your score: <strong>${Number(attempt.score)} / ${Number(attempt.total_questions)}</strong>.</p>
        ${link('feature', 'Back to CBT assessments', 'button', { slug: 'cbt' })}
      </section>`);
    }

    const { data: questions, error: questionError } = await supabase.from('cbt_questions')
      .select('id, position, prompt, options')
      .eq('assessment_id', attempt.assessment_id)
      .order('position');
    if (questionError) throw questionError;
    if (!questions?.length) throw new Error('No questions are available for this attempt.');
    const deadline = new Date(new Date(attempt.started_at).getTime() + Number(assessment.duration_minutes) * 60000).toISOString();
    return portalLayout(session, 'feature', `
      <section class="portal-banner"><p class="eyebrow">Timed assessment</p><h1>${escapeHtml(assessment.title)}</h1>
        <p>Time remaining: <strong data-cbt-deadline="${escapeHtml(deadline)}">Calculating…</strong>. The server enforces the deadline.</p>
      </section>
      <form class="form" data-form="submit-cbt-attempt" data-attempt-id="${escapeHtml(attempt.id)}">
        ${questions.map((question) => `<fieldset class="card admin-section"><legend>Question ${Number(question.position)}</legend>
          <p>${escapeHtml(question.prompt)}</p>
          ${(question.options || []).map((option, optionIndex) => `<label><span><input type="radio" name="answer-${escapeHtml(question.id)}" value="${optionIndex}" required> ${escapeHtml(option)}</span></label>`).join('')}
        </fieldset>`).join('')}
        <div data-form-message></div><button class="button" type="submit">Submit assessment</button>
      </form>
    `);
  }

  const { data: assessments, error: assessmentsError } = await supabase.from('cbt_assessments')
    .select('id, title, description, duration_minutes, status, created_at')
    .order('created_at', { ascending: false });
  if (assessmentsError) throw assessmentsError;
  const cards = (assessments ?? []).map((assessment) => `<article class="card request-card">
    <div><p class="eyebrow">${escapeHtml(assessment.status)} · ${Number(assessment.duration_minutes)} minutes</p>
      <h2>${escapeHtml(assessment.title)}</h2><p>${escapeHtml(assessment.description || 'No description provided.')}</p>
    </div>
    ${assessment.status === 'published'
      ? button('start-cbt-attempt', 'Start test', 'button', `data-assessment-id="${escapeHtml(assessment.id)}"`)
      : `<div class="account-actions">
          ${button('cbt-status', 'Publish', 'button secondary compact-button', `data-assessment-id="${escapeHtml(assessment.id)}" data-next-status="published"`)}
          ${button('cbt-status', assessment.status === 'archived' ? 'Return to draft' : 'Archive', 'button secondary compact-button', `data-assessment-id="${escapeHtml(assessment.id)}" data-next-status="${assessment.status === 'archived' ? 'draft' : 'archived'}"`)}
        </div>`}
  </article>`).join('');

  let sourceForm = '';
  if (isAdmin) {
    const { data: pdfResources, error: pdfError } = await supabase.from('campus_resources')
      .select('id, title, storage_path, status')
      .ilike('storage_path', '%.pdf')
      .in('status', ['draft', 'published'])
      .order('created_at', { ascending: false });
    if (pdfError) throw pdfError;
    
      const generationMethods = getGenerationMethods();
      const questionTypes = getQuestionTypes();
    
    sourceForm = `<section class="card admin-section"><h2>Generate a CBT draft from a PDF</h2>
        <p class="form-hint">The browser extracts selectable PDF text and creates editable question drafts. LLM-based generation requires configured AI providers. Scanned images require OCR. A Super Admin must review and publish every test.</p>
      ${pdfResources?.length ? `<form class="form" data-form="generate-cbt-draft">
        <label>PDF source<select class="form-control" name="resourceId" required>${pdfResources.map((resource) => `<option value="${escapeHtml(resource.id)}">${escapeHtml(resource.title)} · ${escapeHtml(resource.status)}</option>`).join('')}</select></label>
        <label>Assessment title<input class="form-control" name="title" minlength="3" maxlength="160" required></label>
        <label>Description<textarea class="form-control" name="description" maxlength="1000" rows="3"></textarea></label>
        <label>Duration in minutes<input class="form-control" name="duration" type="number" min="5" max="180" value="30" required></label>
        
          <fieldset class="admin-section">
            <legend>Generation Options</legend>
            <div class="grid two">
              <label>Generation Method<select class="form-control" name="generationMethod" required>
                ${generationMethods.map(m => `<option value="${m.value}">${escapeHtml(m.label)}</option>`).join('')}
              </select></label>
              <label>Question Type<select class="form-control" name="questionType" required>
                ${questionTypes.map(t => `<option value="${t.value}">${escapeHtml(t.label)}</option>`).join('')}
              </select></label>
            </div>
            <div class="grid two">
              <label>Max Questions<input class="form-control" name="maxQuestions" type="number" min="5" max="50" value="20"></label>
              <label>
                <input type="checkbox" name="useSemanticDistractors" checked>
                Use semantic distractors (better quality)
              </label>
            </div>
            <label>
              <input type="checkbox" name="autoTag" checked>
              Auto-tag questions with topic, difficulty, and learning objectives
            </label>
          </fieldset>
        
        <div data-form-message></div><button class="button" type="submit">Extract PDF and generate draft</button>
      </form>` : '<p>Upload a PDF in the Resource Centre first.</p>'}
    </section>`;
  }

  return portalLayout(session, 'feature', `
    <section class="portal-banner"><p class="eyebrow">Learning</p><h1>Computer-Based Tests</h1>
      <p>Timed assessments with server-side answer protection and grading.</p></section>
    ${sourceForm}${cbtDraftEditor()}
    <section class="request-list">${cards || '<article class="card"><p>No published assessments are available yet.</p></article>'}</section>
  `);
}

async function portalFeaturePage(session, slug) {
  const feature = PORTAL_FEATURES.find((item) => item.slug === slug);
  if (!feature) return portalLayout(session, 'feature', '<div class="card"><h1>Campus service not found</h1></div>');
  if (!isPortalMenuVisible(feature, session)) {
    return portalLayout(session, 'feature', `<div class="card"><h1>Menu hidden</h1><p>${escapeHtml(feature.title)} is currently hidden by NACOS administration.</p></div>`);
  }
  if (!hasFeatureAccess(feature, session)) return portalLayout(session, 'feature', `<div class="card"><h1>Access is restricted</h1><p>Your assigned role does not include ${escapeHtml(feature.title)}.</p></div>`);
  const studentOnlyServices = ['timetable'];
  const admissionRequiredServices = ['forum', 'leaderboard', 'lost-found', 'complaints', 'marketplace'];
  if (studentOnlyServices.includes(slug)
      && (!session.roles.includes('Student') || !session.profile.admission_number)) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Student account required</h1><p>This personal service requires an active student account with an admission number.</p></div>');
  }
  if (admissionRequiredServices.includes(slug)
      && (!session.roles.includes('Student') || !session.profile.admission_number)
      && !hasAnyRole(session, ['Super Admin'])) {
    return portalLayout(session, 'feature', '<div class="card"><h1>Student account required</h1><p>This service requires an active student account with an admission number.</p></div>');
  }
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
  if (slug === 'roles-permissions') return delegatedToolAccessPage(session);
  if (slug === 'portal-menu-settings') return portalMenuSettingsPage(session);
  if (slug === 'resources') return resourceCentrePage(session);
  if (slug === 'notifications') return notificationsPage(session);
  if (slug === 'archive') return resourceCentrePage(session, true);
  if (slug === 'cbt') return cbtPage(session, new URLSearchParams(location.search).get('attempt') || '');
  if (slug === 'forum') return communityForumPage(session);
  if (slug === 'leaderboard') return leaderboardPage(session);
  if (slug === 'timetable') return studentTimetablePage(session);
  if (slug === 'academic-forecast') return academicForecastPage(session);
  if (['lost-found', 'complaints', 'marketplace', 'calendar', 'competitions', 'careers'].includes(slug)) {
    return studentServiceItemsPage(session, slug);
  }
  if (slug === 'academy-course-builder') return academyCourseBuilderPage(session);
  if (slug === 'content-management') return homepageEditorPage(session);
  return portalLayout(session, 'feature', `<section class="card">
    <span class="badge">In development</span><p class="eyebrow" style="margin-top:18px">${escapeHtml(feature.group)}</p>
    <h1 class="page-title">${escapeHtml(feature.title)}</h1><p class="intro">${escapeHtml(feature.description)}</p>
    <div class="notice"><strong>Not enabled yet.</strong> This workflow is planned but is not connected to a secure backend. No records are collected or actions simulated here.</div>
    ${link('portal', '← Campus overview', 'back-link')}
  </section>`);
}

function authorCourseWeek(module, index) {
  const savedWeek = Number(module.week);
  return savedWeek >= 1 && savedWeek <= 3 ? savedWeek : Math.min(3, Math.floor(index / 7) + 1);
}

function authorCourseQuiz(module) {
  if (Array.isArray(module.quiz)) return module.quiz;
  return module.question
    ? [{
        question: module.question,
        options: module.options || [],
        correctIndex: module.correctIndex,
        explanation: module.explanation || '',
      }]
    : [];
}

function authorCourseQuestionEditor(question = {}, questionIndex = 0) {
  const options = Array.isArray(question.options) ? question.options : [];
  return `<fieldset class="course-question-editor" data-course-question>
    <legend>Scenario question ${questionIndex + 1}</legend>
    <label>Question<textarea class="form-control" name="quizQuestion${questionIndex}" rows="2" maxlength="1000" placeholder="Describe a realistic scenario and ask learners to choose the best response.">${escapeHtml(question.question || '')}</textarea></label>
    <div class="grid two course-options">${[0, 1, 2, 3].map((optionIndex) => `<label>Answer ${String.fromCharCode(65 + optionIndex)}<input class="form-control" name="quizOption${questionIndex}_${optionIndex}" maxlength="240" value="${escapeHtml(options[optionIndex] || '')}"></label>`).join('')}</div>
    <label>Correct answer<select class="form-control" name="quizCorrectIndex${questionIndex}">${[0, 1, 2, 3].map((optionIndex) => `<option value="${optionIndex}" ${Number(question.correctIndex) === optionIndex ? 'selected' : ''}>${String.fromCharCode(65 + optionIndex)}</option>`).join('')}</select></label>
    <label>Answer explanation<textarea class="form-control" name="quizExplanation${questionIndex}" rows="2" maxlength="600" placeholder="Explain the reasoning and why the alternatives are less suitable.">${escapeHtml(question.explanation || '')}</textarea></label>
  </fieldset>`;
}

function authorCourseModuleEditor(module = {}, index = 0) {
  const legacyQuiz = authorCourseQuiz(module);
  const quiz = Array.from({ length: 3 }, (_, questionIndex) => legacyQuiz[questionIndex] || {});
  const objectives = Array.isArray(module.objectives) ? module.objectives.join('\n') : '';
  return `<details class="course-module-editor" data-course-module data-module-index="${index}" ${index === 0 ? 'open' : ''}>
    <summary>Week ${authorCourseWeek(module, index)} · Module ${index + 1}: ${escapeHtml(module.title || 'Add a module title')}</summary>
    <div class="course-module-fields">
      <label>Week<select class="form-control" name="moduleWeek" required>${[1, 2, 3].map((week) => `<option value="${week}" ${authorCourseWeek(module, index) === week ? 'selected' : ''}>Week ${week}: ${escapeHtml(ACADEMY_WEEKS[week - 1].title)}</option>`).join('')}</select></label>
      <label>Estimated study time (60-90 minutes)<input class="form-control" name="moduleEstimatedMinutes" type="number" min="60" max="90" value="${escapeHtml(module.estimatedMinutes || 75)}" required></label>
      <label>Module title<input class="form-control" name="moduleTitle" maxlength="120" value="${escapeHtml(module.title || '')}" placeholder="For example: Variables and Data Types" required></label>
      <label>Learning objectives (one per line; 3-4 required)<textarea class="form-control" name="moduleObjectives" rows="4" placeholder="State observable outcomes learners can demonstrate.">${escapeHtml(objectives)}</textarea></label>
      <label>Lesson content (at least four paragraphs, 600 characters and one fenced code/CLI example)<textarea class="form-control" name="moduleContent" rows="12" placeholder="Use blank lines between sections. Explain the model, assumptions, worked example, failure cases, and common pitfalls; include a realistic fenced code or CLI block.">${escapeHtml(module.content || '')}</textarea></label>
      <label>Hands-on practice (30-45 minute local lab)<textarea class="form-control" name="modulePractice" rows="6" placeholder="Give ordered build, test, troubleshoot, and evidence steps; use synthetic data or an authorized local lab.">${escapeHtml(module.practice || '')}</textarea></label>
      <label>Key takeaways (at least two paragraphs)<textarea class="form-control" name="moduleSummary" rows="4" placeholder="Summarize the concepts learners should retain and the limitations they should remember.">${escapeHtml(module.summary || '')}</textarea></label>
      <div class="course-quiz-editors"><h4>Knowledge checks (three required; each with four options)</h4>${quiz.map((question, questionIndex) => authorCourseQuestionEditor(question, questionIndex)).join('')}</div>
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
    const week = row.querySelector('[name="moduleWeek"]')?.value || authorCourseWeek({}, index);
    const summary = row.querySelector('summary');
    if (summary) summary.textContent = `Week ${week} · Module ${index + 1}: ${title}`;
  });
  const count = document.querySelector('[data-module-count]');
  if (count) count.textContent = String(rows.length);
  const weekCounts = [1, 2, 3].map((week) =>
    rows.filter((row, index) => Number(row.querySelector('[name="moduleWeek"]')?.value) === week).length);
  const weekCountHint = document.querySelector('[data-week-counts]');
  if (weekCountHint) weekCountHint.textContent = weekCounts.map((weekCount, index) =>
    `Week ${index + 1}: ${weekCount}/7-10 modules`).join(' · ');
  const totalMinutes = rows.reduce((total, row) =>
    total + (Number(row.querySelector('[name="moduleEstimatedMinutes"]')?.value) || 0), 0);
  const totalTimeHint = document.querySelector('[data-total-time]');
  if (totalTimeHint) totalTimeHint.textContent =
    `Estimated module study time: ${(totalMinutes / 60).toFixed(1)} hours (21-30 hour target)`;
  const addButton = document.querySelector('[data-action="add-course-module"]');
  if (addButton) addButton.disabled = rows.length >= 30;
}

function authorCourseEditor(course) {
  const modules = course?.modules ?? Array.from({ length: 21 }, (_, index) => ({
    week: Math.floor(index / 7) + 1,
    estimatedMinutes: 75,
  }));
  const weekCounts = [1, 2, 3].map((week) => modules.filter((module, index) => authorCourseWeek(module, index) === week).length);
  const totalMinutes = modules.reduce((total, module) => total + (Number(module.estimatedMinutes) || 75), 0);
  const departments = ['Computer Science', 'Software Engineering', 'Cybersecurity'];
  const levels = ['Beginner', 'Intermediate', 'Master'];
  return `<section class="card admin-section">
    <div class="split"><div><p class="eyebrow">Course authoring</p><h2>${course ? 'Edit course' : 'Create a new course'}</h2></div>
      ${course ? `<span class="status-chip ${course.status === 'published' ? 'status-active' : 'status-warning'}">${escapeHtml(course.status)}</span>` : ''}
    </div>
    <p class="intro">Build a rigorous three-week course with 21-30 modules (7-10 per week). Every module needs 3-4 objectives, a long-form lesson with at least four paragraphs, a 30-45 minute lab, key takeaways, a 60-90 minute estimate, and three scenario-based questions.</p>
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
      <p class="form-hint">Keep 7-10 modules in each week. Quizzes and checkpoints are instant-feedback self-checks and never lock later course content.</p>
      <p class="meta" data-week-counts>${weekCounts.map((count, index) => `Week ${index + 1}: ${count}/7-10 modules`).join(' · ')}</p>
      <p class="meta" data-total-time>Estimated module study time: ${(totalMinutes / 60).toFixed(1)} hours (21-30 hour target)</p>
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
  if (!session.capabilities.manageAcademyCourses) {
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
  const moduleLessons = track.authorModules
    ? track.modules
    : LESSONS.filter((lesson) => lesson.trackSlug === track.slug && lesson.kind !== 'checkpoint');
  const lessonCount = moduleLessons.length;
  const estimatedHours = Math.round(moduleLessons.reduce((total, module) =>
    total + (Number(module.estimatedMinutes) || 75), 0) / 60);
  const completed = progress.filter((item) =>
    item.track_slug === track.slug
    && (!track.authorModules || item.lesson_slug.startsWith(`${track.slug}-author-module-`)),
  ).length;
  return `<article class="card course-card">
    <span class="department-code">${escapeHtml(track.department)} · ${escapeHtml(track.code)}</span>
    <p class="badge">${escapeHtml(track.level || 'Course')}</p>
    <h2>${escapeHtml(track.title)}</h2><p>${escapeHtml(track.description)}</p>
    <div class="meta"><span>${lessonCount} modules · ${estimatedHours} estimated module-study hours · ${escapeHtml(track.duration || 'Self-paced')}</span></div>
    <div class="course-bottom"><span class="meta">${completed} / ${lessonCount} modules completed</span>${link('track', 'Open course →', 'button', { slug: track.slug })}</div>
  </article>`;
}

async function academyAccess(session) {
  if (!session) {
    navigate('login');
    return false;
  }
  const staffAccess = session.capabilities.manageAcademyCourses || session.capabilities.reviewAcademyApplications;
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
      <section class="portal-banner"><p class="eyebrow">NACOS Academy</p><h1>Technology courses for every stage</h1><p>Once approved, explore every course and module in any order. Quizzes are instant-feedback self-checks, not access gates.</p>
        ${session.capabilities.manageAcademyCourses ? link('feature', 'Open Academy Course Studio', 'button gold', { slug: 'academy-course-builder' }) : ''}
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
  return `${courseSlug}-author-week-${unit}-checkpoint`;
}

function authorCourseTrackPage(session, course, completedSlugs) {
  const totalMinutes = course.modules.reduce((total, module) => total + (Number(module.estimatedMinutes) || 75), 0);
  const weekSections = ACADEMY_WEEKS.map(({ week, title }) => {
    const weekModules = course.modules
      .map((module, index) => ({ module, index }))
      .filter(({ module, index }) => authorCourseWeek(module, index) === week);
    if (!weekModules.length) return '';
    const moduleRows = weekModules.map(({ module, index }) => {
      const done = completedSlugs.includes(authorModuleProgressSlug(course.slug, index));
      return `<article class="card lesson-row">
        <div><span class="eyebrow">Week ${week} · Module ${index + 1} · ${Number(module.estimatedMinutes) || 75} min</span><h3>${escapeHtml(module.title)}</h3><div class="meta"><span>Scenario-based knowledge check</span><span>${done ? 'Completed' : 'Not completed'}</span></div></div>
        ${link('course-module', done ? 'Review module' : 'Start module', 'button', { slug: course.slug, index })}
      </article>`;
    }).join('');
    const checkpointDone = completedSlugs.includes(authorCheckpointProgressSlug(course.slug, week));
    const weekTitle = week === 3 ? 'Final Week 3 Capstone Checkpoint' : `End-of-Week ${week} Checkpoint`;
    return `<details class="course-week" open>
      <summary><span class="badge">Week ${week}</span><strong>${escapeHtml(title)}</strong></summary>
      <div class="course-week-content"><header class="card">
        <p>${weekModules.length} modules · ${Math.round(weekModules.reduce((sum, item) => sum + (Number(item.module.estimatedMinutes) || 75), 0) / 60)} estimated module-study hours</p>
      </header>
      <div class="lesson-list">${moduleRows}
        <article class="card lesson-row">
          <div><span class="eyebrow">Week ${week} self-check</span><h3>${weekTitle}</h3><div class="meta"><span>${weekModules.reduce((count, item) => count + Math.min(2, authorCourseQuiz(item.module).length), 0)} scenario questions</span><span>${checkpointDone ? 'Completed' : 'Optional'}</span></div></div>
          ${link('course-checkpoint', checkpointDone ? 'Review checkpoint' : 'Open self-check', 'button', { slug: course.slug, unit: week })}
        </article>
      </div></div>
    </details>`;
  }).join('');
  return portalLayout(session, 'academy', `
    ${link('academy', '← Academy courses', 'back-link')}
    <section class="card"><span class="department-code">${escapeHtml(course.department)} · ${escapeHtml(course.code)}</span><p class="badge">${escapeHtml(course.level)}</p>
      <h1 class="page-title">${escapeHtml(course.title)}</h1><p class="intro">${escapeHtml(course.description)}</p>
      <div class="notice">This published three-week course contains ${course.modules.length} modules and about ${Math.round(totalMinutes / 60)} module-study hours. Every module and self-check is open; quiz scores do not lock content.</div>
    </section>
    ${weekSections}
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
    const weekSections = ACADEMY_WEEKS.map(({ week, title }) => {
      const weekLessons = lessons.filter((lesson) => lesson.week === week);
      const weekModules = weekLessons.filter((lesson) => lesson.kind !== 'checkpoint');
      const estimatedMinutes = weekModules.reduce((total, lesson) => total + lesson.estimatedMinutes, 0);
      const rows = weekLessons.map((lesson) => {
        const checkpoint = lesson.kind === 'checkpoint';
        const done = completedSlugs.includes(lesson.slug);
        const label = checkpoint ? lesson.module : lesson.title;
        return `<article class="card lesson-row">
          <div><span class="eyebrow">Week ${week} · ${escapeHtml(label)}</span><h3>${escapeHtml(lesson.title)}</h3><div class="meta"><span>${Number(lesson.estimatedMinutes)} min study time</span><span>${done ? 'Completed' : checkpoint ? 'Optional self-check' : 'Practice module'}</span></div></div>
          ${link('lesson', done ? 'Review module' : checkpoint ? 'Open self-check' : 'Start module', 'button', { slug: lesson.slug })}
        </article>`;
      }).join('');
      return `<details class="course-week" open>
        <summary><span class="badge">Week ${week}</span><strong>${escapeHtml(title)}</strong></summary>
        <div class="course-week-content"><header class="card">
          <p>${weekModules.length} modules · ${Math.round(estimatedMinutes / 60)} estimated study hours</p>
        </header>
        <div class="lesson-list">${rows}</div></div>
      </details>`;
    }).join('');
    const metadata = `<div class="course-metadata-strip"><div><strong>Level</strong><span>${escapeHtml(track.level || 'Course')}</span></div><div><strong>Duration</strong><span>${escapeHtml(track.duration || 'Self-paced')}</span></div><div><strong>Physical practicals</strong><span>${Number(track.physicalPracticalSessions || 0)} sessions</span></div><div><strong>Progression</strong><span>Open access</span></div></div>`;
    const deliverables = track.physicalDeliverables?.length
      ? `<section class="practical-readiness"><h2>Physical Practical Readiness</h2><p>Bring working copies of these <code>.py</code> files to qualify for a practical seat:</p><ul>${track.physicalDeliverables.map((file) => `<li><code>${escapeHtml(file)}</code></li>`).join('')}</ul>${track.slug === 'python-foundations' ? '<p><strong>Fast-Track Placement:</strong> experienced students may skip Course 1 and request placement directly into CSC-PY102 or a higher course.</p>' : ''}<h3>Volunteer Instructor Verification Checklist</h3><ul class="checklist"><li>Each required file opens and runs on the learner’s own Android Pydroid 3 or laptop VS Code setup.</li><li>The learner explains the code in their own words and demonstrates one test case.</li><li>The learner can identify and correct a simple error without copying a finished answer.</li></ul></section>`
      : '';
    const courseTopics = track.topics?.length ? `<section class="card course-outline"><h2>Course topics</h2><div class="topic-list">${track.topics.map((topic) => `<span>${escapeHtml(topic)}</span>`).join('')}</div>${track.practiceDrills ? `<p>${Number(track.practiceDrills)} guided practice drills</p>` : ''}${track.workshops?.length ? `<h3>Guided workshops</h3><ul>${track.workshops.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}${track.gradedLabs?.length ? `<h3>Graded labs</h3><ul>${track.gradedLabs.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}${track.projects?.length ? `<h3>Certification projects</h3><ul>${track.projects.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}</section>` : '';
    return portalLayout(session, 'academy', `${link('academy', '← Academy courses', 'back-link')}<section class="card"><span class="department-code">${escapeHtml(track.department)} · ${escapeHtml(track.code)}</span><h1 class="page-title">${escapeHtml(track.title)}</h1><p class="intro">${escapeHtml(track.description)}</p>${metadata}<div class="notice">All course modules and self-checks are available as soon as your Academy application is approved. Move at your own pace; scores never lock later content.</div></section>${deliverables}${courseTopics}${weekSections}`);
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

function authorCourseQuestion(question, questionIndex, namePrefix) {
  return `<fieldset class="question"><legend class="question-title">${questionIndex + 1}. ${escapeHtml(question.question)}</legend>
    <div class="answer-list">${question.options.map((option, optionIndex) => `<label class="answer-option"><input type="radio" name="${namePrefix}" value="${optionIndex}" required>${escapeHtml(option)}</label>`).join('')}</div>
  </fieldset>`;
}

function renderAuthorLessonContent(content) {
  const parts = String(content || '').split(/```([^\r\n]*)\r?\n([\s\S]*?)```/g);
  return parts.map((part, index) => {
    if (index % 3 === 1) return '';
    if (index % 3 === 2) return `<pre><code>${escapeHtml(part.trim())}</code></pre>`;
    return part.split(/\r?\n/).filter(Boolean).map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
  }).join('');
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
    const module = course.modules[index];
    const unit = authorCourseWeek(module, index);

    const progressSlug = authorModuleProgressSlug(slug, index);
    const isComplete = completedSlugs.includes(progressSlug);
    const canRecordProgress = session.roles.includes('Student') && session.profile.academy_approved;
    const resultKey = `author-course:${slug}:module:${index}`;
    const result = quizResults.get(resultKey);
    const moduleQuiz = authorCourseQuiz(module);
    const objectives = Array.isArray(module.objectives) ? module.objectives : [];
    const summary = String(module.summary || '').split(/\r?\n/).filter(Boolean)
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
    const quiz = !canRecordProgress
      ? '<div class="notice">Manager preview: an approved Student account is required to record practice and checkpoint progress.</div>'
      : isComplete
      ? `<div class="result-box"><strong>Module knowledge check passed</strong>${moduleQuiz.map((question) => `<p>${escapeHtml(question.question)}</p><p>Correct answer: ${escapeHtml(question.options[question.correctIndex])}</p><p>${escapeHtml(question.explanation)}</p>`).join('')}</div>`
      : `<section class="card quiz-card"><h2>Instant-feedback self-check</h2><p class="intro">Try the questions, check the explanations, and revisit anything you want to practise. Your score never locks content.</p>
          ${result ? `<div class="result-box"><strong>Last score: ${result.score}% · Self-check</strong>${moduleQuiz.map((question) => `<p>${escapeHtml(question.explanation)}</p>`).join('')}</div>` : ''}
        <form data-form="author-course-module-quiz" data-course-slug="${escapeHtml(slug)}" data-module-index="${index}">
          ${moduleQuiz.map((question, questionIndex) => authorCourseQuestion(question, questionIndex, `q${questionIndex}`)).join('')}
          <div data-form-message></div><button class="button" type="submit">Submit module knowledge check</button>
        </form>
      </section>`;
    const nextModule = index + 1 < course.modules.length && authorCourseWeek(course.modules[index + 1], index + 1) === unit
      ? link('course-module', 'Next module →', 'button', { slug, index: index + 1 })
      : link('course-checkpoint', 'Take weekly checkpoint →', 'button', { slug, unit });
    const paragraphs = renderAuthorLessonContent(module.content);
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug })}
      <p class="eyebrow">${escapeHtml(course.title)} · Week ${unit}: ${escapeHtml(ACADEMY_WEEKS[unit - 1].title)} · Module ${index + 1}</p>
      <h1 class="page-title">${escapeHtml(module.title)}</h1>
      <div class="meta" style="margin-bottom:18px">Estimated study time: ${Number(module.estimatedMinutes) || 75} minutes</div>
      <article class="card lesson-content">
        ${objectives.length ? `<section class="objective-box"><h3>Learning objectives</h3><ul class="simple-list">${objectives.map((objective) => `<li>${escapeHtml(objective)}</li>`).join('')}</ul></section>` : ''}
        <section class="lesson-section"><h2>In-depth lesson</h2>${paragraphs}</section>
        <section class="lab-box"><h3>Hands-on practice</h3><p>${escapeHtml(module.practice)}</p><details class="hint-drawer"><summary>Stuck? View step-by-step hint / solution</summary><ol><li>Underline the inputs and expected result in the practice brief.</li><li>Build a small version first, then add one requirement at a time.</li><li>Test a normal case, an edge case, and an invalid value; read errors from the first line.</li><li>Compare actual and expected output, then explain the fix in your own words.</li></ol><p><strong>Solution outline:</strong> use clear names, keep each step small, validate values before using them, and print a labelled result. Keep the tests with your <code>.py</code> file so you can demonstrate how you checked it.</p></details></section>
        ${summary ? `<section class="summary-box"><h3>Key takeaways</h3>${summary}</section>` : ''}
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
    if (!course || !Number.isInteger(unit) || unit < 1 || unit > 3) return notFoundPage();
    const progress = await loadProgress(session.profile.id);
    const completedSlugs = progress.map((item) => item.lesson_slug);
    const unitModules = course.modules
      .map((module, index) => ({ module, index }))
      .filter(({ module, index }) => authorCourseWeek(module, index) === unit);
    const checkpointDone = completedSlugs.includes(authorCheckpointProgressSlug(slug, unit));
    const resultKey = `author-course:${slug}:checkpoint:${unit}`;
    const result = quizResults.get(resultKey);
    const completed = Boolean(result || checkpointDone);
    const questions = unitModules.flatMap(({ module }) => authorCourseQuiz(module).slice(0, 2))
      .map((question, index) => authorCourseQuestion(question, index, `q${index}`)).join('');
    const weekTitle = ACADEMY_WEEKS[unit - 1].title;
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug })}
      <p class="eyebrow">${escapeHtml(course.title)} · Week ${unit}: ${escapeHtml(weekTitle)}</p><h1 class="page-title">${unit === 3 ? 'Final Week 3 Capstone Checkpoint' : `End-of-Week ${unit} Checkpoint`}</h1>
      <p class="intro">This is an optional self-check with immediate feedback. It does not gate any course content.</p>
      ${result ? `<div class="result-box"><strong>Score: ${result.score}% · Self-check complete</strong></div>` : ''}
      ${checkpointDone
        ? `<div class="result-box"><strong>Self-check completed</strong><p>Your practice result is recorded. Course access remains open.</p></div>`
        : `<form class="card" data-form="author-course-checkpoint" data-course-slug="${escapeHtml(slug)}" data-unit="${unit}">
            ${questions}<div data-form-message></div><button class="button" type="submit">Submit weekly checkpoint</button>
          </form>`}
      ${completed ? link('track', 'Return to course', 'button', { slug }) : ''}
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
  const questions = authorCourseQuiz(module);
  const values = new FormData(form);
  const answers = questions.map((_, questionIndex) => values.get(`q${questionIndex}`));
  if (!questions.length || answers.some((answer) => answer === null)) {
    return setMessage(form, 'Answer every knowledge-check question before submitting.', true);
  }
  const correct = answers.reduce((count, answer, questionIndex) =>
    count + (Number(answer) === Number(questions[questionIndex].correctIndex) ? 1 : 0), 0);
  const score = Math.round(correct / questions.length * 100);
  await recordAuthorCourseProgress(session.profile.id, course.slug, authorModuleProgressSlug(course.slug, index), score);
  quizResults.set(`author-course:${course.slug}:module:${index}`, {
    score,
    correct,
    total: questions.length,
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
  if (!course || !Number.isInteger(unit) || unit < 1 || unit > 3) {
    throw new Error('This course checkpoint is no longer available.');
  }
  const modules = course.modules
    .map((module, index) => ({ module, index }))
    .filter(({ module, index }) => authorCourseWeek(module, index) === unit);
  const questions = modules.flatMap(({ module }) => authorCourseQuiz(module).slice(0, 2));
  if (!modules.length || !questions.length) throw new Error('This course checkpoint has no valid weekly questions.');
  const progress = await loadProgress(session.profile.id);
  const completed = new Set(progress.map((item) => item.lesson_slug));
  const values = new FormData(form);
  const answers = questions.map((_, index) => values.get(`q${index}`));
  if (answers.some((answer) => answer === null)) return setMessage(form, 'Answer every question before submitting.', true);
  const correct = answers.reduce((count, answer, index) =>
    count + (Number(answer) === Number(questions[index].correctIndex) ? 1 : 0), 0);
  const score = Math.round(correct / questions.length * 100);
  await recordAuthorCourseProgress(session.profile.id, course.slug, authorCheckpointProgressSlug(course.slug, unit), score);
  quizResults.set(`author-course:${course.slug}:checkpoint:${unit}`, { score, correct, total: questions.length, saved: true });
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
    const next = nextLesson(lesson);
    return `<section class="card quiz-card"><h2>${checkpoint ? 'Weekly self-check' : 'Module self-check'}</h2><div class="result-box">
      <strong>Score: ${result.score}% (${result.correct}/${lesson.quiz.length}) · Self-check complete</strong>
      ${result.saving ? '<p>Saving progress…</p>' : ''}
      ${result.error ? `<p class="form-error" role="alert">${escapeHtml(result.error)}</p>${button('retry-quiz-save', 'Retry saving progress', 'button secondary')}` : ''}
      ${result.saved || alreadyCompleted ? `<p>Your practice result is recorded for your own progress. It does not gate any content.</p>${next ? link('lesson', 'Continue →', 'button', { slug: next.slug }) : ''}` : ''}
      ${button('retry-quiz', 'Try again', 'button secondary')}
    </div>${lesson.quiz.map((question, index) => `<div class="question"><p class="question-title">${index + 1}. ${escapeHtml(question.question)}</p><p class="meta">Correct answer: ${escapeHtml(question.options[question.correctIndex])}</p><p class="meta">${escapeHtml(question.explanation)}</p></div>`).join('')}</section>`;
  }
  return `<section class="card quiz-card"><h2>${checkpoint ? 'Weekly self-check' : 'Instant-feedback self-check'}</h2><p class="intro">Answer the questions to see immediate feedback. All lessons remain open regardless of your score.</p>
    <form data-form="quiz" data-lesson="${escapeHtml(lesson.slug)}">
      ${lesson.quiz.map((question, index) => `<fieldset class="question"><legend class="question-title">${index + 1}. ${escapeHtml(question.question)}</legend><div class="answer-list">${question.options.map((option, optionIndex) => `<label class="answer-option"><input type="radio" name="q${index}" value="${optionIndex}" required>${escapeHtml(option)}</label>`).join('')}</div></fieldset>`).join('')}
      <button class="button" type="submit">Check my answers</button>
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
    const track = TRACKS.find((item) => item.slug === lesson.trackSlug);
    const sectionHtml = lesson.sections.map((section) => `<section class="lesson-section"><h2>${escapeHtml(section.heading)}</h2>${section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}${section.code ? `<pre><code>${escapeHtml(section.code)}</code></pre>` : ''}</section>`).join('');
    const objectives = lesson.objectives.map((objective) => `<li>${escapeHtml(objective)}</li>`).join('');
    const summary = lesson.summaryParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('');
    const next = nextLesson(lesson);
    return portalLayout(session, 'academy', `
      ${link('track', '← Back to course', 'back-link', { slug: lesson.trackSlug })}
      <p class="eyebrow">${escapeHtml(track?.title || 'Academy')} · Week ${Number(lesson.week)}: ${escapeHtml(ACADEMY_WEEKS[lesson.week - 1]?.title || '')} · ${lesson.kind === 'checkpoint' ? 'Weekly checkpoint' : escapeHtml(lesson.module)}</p>
      <h1 class="page-title">${escapeHtml(lesson.title)}</h1><div class="meta" style="margin-bottom:18px">Estimated study time: ${Number(lesson.estimatedMinutes)} minutes · XP awards disabled</div>
      <article class="card lesson-content">
        <section class="objective-box"><h3>Learning objectives</h3><ul class="simple-list">${objectives}</ul></section>
        ${sectionHtml}${diagram(lesson.diagram)}
        <section class="lab-box"><h3>Practical hands-on lab</h3><p>${escapeHtml(lesson.labTask)}</p><details class="hint-drawer"><summary>Stuck? View step-by-step hint / solution</summary><ol><li>Write down the inputs your program needs and the result it should show.</li><li>Build one small step at a time: read or set values, calculate, then display the result.</li><li>Run the file with a normal example, a boundary value, and an invalid value. Read the first error line if it fails.</li><li>Compare the output with your expected result and explain what each line does.</li></ol><p><strong>Solution outline:</strong> keep the calculation in a clearly named function where appropriate, validate user input before using it, and print a labelled result. For a campus task, test realistic values such as a student name, course list, market total, or route map.</p></details></section>
        <aside class="analogy-callout"><strong>Analogy:</strong> Treat your program like a campus form desk: collect the information, check it, follow a clear rule, and give the student a useful result.</aside>
        <aside class="expected-output"><strong>Expected output:</strong> A labelled result that matches your test inputs, with invalid input explained safely instead of causing an unhandled crash.</aside>
        <section class="card instructor-checklist"><h3>Volunteer Instructor Verification Checklist</h3><ul><li>Confirm the learner can open and run the <code>.py</code> file on their chosen device.</li><li>Ask them to explain the main steps and demonstrate a normal and edge-case test.</li><li>Record any follow-up practice needed before confirming practical readiness.</li></ul></section>
        <section class="summary-box"><h3>Key takeaways</h3>${summary}</section>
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
  const admissionIdentity = parseAdmissionNumber(values.get('admissionNumber'));
  const email = String(values.get('email') || '').trim();
  const password = String(values.get('password') || '');
  const confirmation = String(values.get('confirmation') || '');
  if (fullName.length < 2 || fullName.length > 120) return setMessage(form, 'Enter a name between 2 and 120 characters.', true);
  if (!admissionIdentity) return setMessage(form, 'Enter a 10-digit admission number with a supported department code.', true);
  if (password.length < 4) return setMessage(form, 'Use a password with at least 4 characters.', true);
  if (password !== confirmation) return setMessage(form, 'The passwords do not match.', true);

  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
          signup_flow: 'student-portal',
          admission_number: admissionIdentity.admissionNumber,
        },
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

async function handleClaimAdmissionNumber(form) {
  const admissionIdentity = parseAdmissionNumber(new FormData(form).get('admissionNumber'));
  if (!admissionIdentity) throw new Error('Enter a 10-digit admission number with a supported department code.');
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  try {
    const { error } = await supabase.rpc('claim_student_admission_number', {
      requested_admission_number: admissionIdentity.admissionNumber,
    });
    if (error) throw error;
    await render();
  } finally {
    submit.disabled = false;
  }
}

async function handleAdminUpdateProfile(form) {
  const session = await loadPortalSession();
  if (session.role !== 'Super Admin') throw new Error('Only a Super Admin may edit portal profile details.');
  const values = new FormData(form);
  const fullName = String(values.get('fullName') || '').trim();
  const admissionValue = String(values.get('admissionNumber') || '').trim();
  const admissionIdentity = admissionValue ? parseAdmissionNumber(admissionValue) : null;
  const currentLevel = String(values.get('currentLevel') || '');
  const academicSession = String(values.get('academicSession') || '').trim();
  const reason = String(values.get('reason') || '').trim();
  if (fullName.length < 2 || fullName.length > 120) throw new Error('Enter a name between 2 and 120 characters.');
  if (admissionValue && !admissionIdentity) throw new Error('Enter a valid admission number or leave it blank.');
  if (currentLevel && !['100', '200', '300', '400', '500'].includes(currentLevel)) throw new Error('Choose a valid student level.');
  if (academicSession.length > 20) throw new Error('Academic session must be 20 characters or fewer.');
  if (reason.length < 8 || reason.length > 240) throw new Error('Enter an audit reason between 8 and 240 characters.');

  const { error } = await supabase.rpc('admin_update_portal_profile', {
    target_user_id: form.dataset.userId,
    new_full_name: fullName,
    new_admission_number: admissionIdentity?.admissionNumber || null,
    new_current_level: currentLevel || null,
    new_academic_session: academicSession || null,
    change_reason: reason,
  });
  if (error) throw error;
  await render();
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
  if (password.length < 4) return setMessage(form, 'Use at least 4 characters.', true);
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
  
  // Parse visible sections (checkboxes with same name)
  const visibleSections = [...form.querySelectorAll('input[name="visible_sections"]:checked')].map(el => el.value);
  
  // Parse featured tiles
  const featuredTiles = [];
  const tileIndices = new Set();
  for (const [key, value] of values.entries()) {
    const match = key.match(/^tile_(icon|title|description)_(\d+)$/);
    if (match) tileIndices.add(match[2]);
  }
  for (const index of tileIndices) {
    const icon = String(values.get(`tile_icon_${index}`) || '').trim();
    const title = String(values.get(`tile_title_${index}`) || '').trim();
    const description = String(values.get(`tile_description_${index}`) || '').trim();
    if (icon && title && description) {
      featuredTiles.push({ icon, title, description });
    }
  }
  
  // Parse stats
  const stats = [];
  const statIndices = new Set();
  for (const [key, value] of values.entries()) {
    const match = key.match(/^stat_(icon|label|value)_(\d+)$/);
    if (match) statIndices.add(match[2]);
  }
  for (const index of statIndices) {
    const icon = String(values.get(`stat_icon_${index}`) || '').trim();
    const label = String(values.get(`stat_label_${index}`) || '').trim();
    const value = String(values.get(`stat_value_${index}`) || '').trim();
    if (label && value) {
      stats.push({ icon, label, value });
    }
  }
  
  // Parse testimonials
  const testimonials = [];
  const testimonialIndices = new Set();
  for (const [key, value] of values.entries()) {
    const match = key.match(/^testimonial_(quote|author|role|department|avatar)_(\d+)$/);
    if (match) testimonialIndices.add(match[2]);
  }
  for (const index of testimonialIndices) {
    const quote = String(values.get(`testimonial_quote_${index}`) || '').trim();
    const author = String(values.get(`testimonial_author_${index}`) || '').trim();
    const role = String(values.get(`testimonial_role_${index}`) || '').trim();
    const department = String(values.get(`testimonial_department_${index}`) || '').trim();
    const avatar = String(values.get(`testimonial_avatar_${index}`) || '').trim();
    if (quote && author) {
      testimonials.push({ quote, author, role, department, avatar });
    }
  }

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
    // Hero fields
    hero_eyebrow: String(values.get('hero_eyebrow') || 'NACOS UDUS Digital Campus').trim(),
    hero_highlight: String(values.get('hero_highlight') || 'Digital Campus').trim(),
    hero_animation: String(values.get('hero_animation') || 'float'),
    hero_background_style: String(values.get('hero_background_style') || 'gradient'),
    hero_background_image: String(values.get('hero_background_image') || '').trim(),
    primary_cta_label: String(values.get('primary_cta_label') || 'Student sign in').trim(),
    primary_cta_page: String(values.get('primary_cta_page') || 'login'),
    secondary_cta_label: String(values.get('secondary_cta_label') || 'Explore the Academy').trim(),
    secondary_cta_page: String(values.get('secondary_cta_page') || 'login'),
    announcement_notice: String(values.get('announcement_notice') || '').trim(),
    visible_sections: visibleSections.length ? visibleSections : ['highlights', 'departments'],
    featured_tiles: featuredTiles.length ? featuredTiles : null,
    // New sections
    stats_section_enabled: values.has('stats_section_enabled'),
    stats: stats.length ? stats : null,
    testimonials_section_enabled: values.has('testimonials_section_enabled'),
    testimonials: testimonials.length ? testimonials : null,
    executive_showcase_enabled: values.has('executive_showcase_enabled'),
    executive_showcase_limit: Number(values.get('executive_showcase_limit') || 4),
    executive_showcase_layout: String(values.get('executive_showcase_layout') || 'carousel'),
    featured_courses_section_enabled: values.has('featured_courses_section_enabled'),
    featured_courses_limit: Number(values.get('featured_courses_limit') || 3),
    // 4D Effects
    four_d_enabled: values.has('four_d_enabled'),
    four_d_intensity: Number(values.get('four_d_intensity') || 5),
  };
  
  // Remove null values for optional fields to use database defaults
  if (!homepage.featured_tiles) delete homepage.featured_tiles;
  if (!homepage.stats) delete homepage.stats;
  if (!homepage.testimonials) delete homepage.testimonials;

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
  if (!session.capabilities.manageAcademyCourses) {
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
  const modules = [...form.querySelectorAll('[data-course-module]')].map((moduleRow, index) => {
    const quiz = [...moduleRow.querySelectorAll('[data-course-question]')].map((questionRow, questionIndex) => ({
      question: questionRow.querySelector(`[name="quizQuestion${questionIndex}"]`).value.trim(),
      options: [0, 1, 2, 3].map((optionIndex) =>
        questionRow.querySelector(`[name="quizOption${questionIndex}_${optionIndex}"]`).value.trim()),
      correctIndex: Number(questionRow.querySelector(`[name="quizCorrectIndex${questionIndex}"]`).value),
      explanation: questionRow.querySelector(`[name="quizExplanation${questionIndex}"]`).value.trim(),
    }));
    return {
      week: Number(moduleRow.querySelector('[name="moduleWeek"]').value),
      estimatedMinutes: Number(moduleRow.querySelector('[name="moduleEstimatedMinutes"]').value),
      title: moduleRow.querySelector('[name="moduleTitle"]').value.trim(),
      objectives: moduleRow.querySelector('[name="moduleObjectives"]').value.split(/\r?\n/).map((objective) => objective.trim()).filter(Boolean),
      content: moduleRow.querySelector('[name="moduleContent"]').value.trim(),
      practice: moduleRow.querySelector('[name="modulePractice"]').value.trim(),
      summary: moduleRow.querySelector('[name="moduleSummary"]').value.trim(),
      quiz,
      index,
    };
  });
  if (enteredSlug.length < 3 || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(enteredSlug)) {
    throw new Error('Use a course URL key with lowercase letters, numbers and single hyphens.');
  }
  if (TRACKS.some((track) => track.slug === slug)) {
    throw new Error('That course URL key is already used by an Academy course.');
  }
  if (TRACKS.some((track) => track.code.toLowerCase() === code.toLowerCase())) {
    throw new Error('That course code is already used by an Academy course.');
  }
  if (modules.length < 21 || modules.length > 30) {
    throw new Error('A three-week course must contain 21-30 modules.');
  }
  const weekCounts = [1, 2, 3].map((week) => modules.filter((module) => module.week === week).length);
  if (weekCounts.some((count) => count < 7 || count > 10)) {
    throw new Error('Each of the three weeks must contain 7-10 modules.');
  }
  const totalStudyMinutes = modules.reduce((total, module) => total + module.estimatedMinutes, 0);
  if (totalStudyMinutes < 21 * 60 || totalStudyMinutes > 30 * 60) {
    throw new Error('The combined module estimates must total 21-30 study hours across the three weeks.');
  }
  for (const module of modules) {
    if (!Number.isInteger(module.estimatedMinutes) || module.estimatedMinutes < 60 || module.estimatedMinutes > 90) {
      throw new Error(`Module ${module.index + 1} needs a study estimate between 60 and 90 minutes.`);
    }
    if (module.objectives.length < 3 || module.objectives.length > 4) {
      throw new Error(`Module ${module.index + 1} needs 3-4 learning objectives, one per line.`);
    }
    if (module.content.length < 600 || module.content.split(/\r?\n\s*\r?\n/).filter(Boolean).length < 4) {
      throw new Error(`Module ${module.index + 1} needs at least four lesson paragraphs and 600 characters.`);
    }
    if (!/```[^\r\n]*\r?\n[\s\S]+?```/.test(module.content)) {
      throw new Error(`Module ${module.index + 1} needs an annotated fenced code or command example.`);
    }
    if (module.practice.length < 200) {
      throw new Error(`Module ${module.index + 1} needs a detailed 30-45 minute hands-on lab.`);
    }
    if (module.summary.length < 200 || module.summary.split(/\r?\n\s*\r?\n/).filter(Boolean).length < 2) {
      throw new Error(`Module ${module.index + 1} needs key takeaways of at least 200 characters.`);
    }
    if (module.quiz.length < 3 || module.quiz.length > 5 || module.quiz.some((question) =>
      question.question.length < 20
      || question.explanation.length < 20
      || question.options.some((option) => option.length < 2))) {
      throw new Error(`Module ${module.index + 1} needs three complete scenario-based questions with four options and explanations.`);
    }
    delete module.index;
  }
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
  setActionMessage('Course draft saved. Courses must meet the 21-30 module, three-week standard and pass the server-side publishing checks.');
}

async function publishAcademyCourse(courseId) {
  const session = await loadPortalSession();
  if (!session.capabilities.manageAcademyCourses) {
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
    duties: String(values.get('duties') || '').trim(),
    holder_user_id: String(values.get('holderUserId') || ''),
    holder_full_name: String(values.get('holderFullName') || '').trim(),
    photo_path: photoPath || null,
    rank_order: Number(values.get('rankOrder')),
    display_order: Number(values.get('rankOrder')),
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
  const url = normalizeClassInviteUrl(values.get('url'));
  if (!url || label.length < 2 || label.length > 80) {
    throw new Error('Use a valid HTTPS WhatsApp or Telegram invite link and a label between 2 and 80 characters.');
  }
  const { error } = await supabase.from('class_group_links').upsert({
    class_representative_id: representativeId,
    label,
    url,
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
  if (!session.capabilities.promoteStudents) throw new Error('Your account is not authorized to apply cohort promotions.');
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

async function grantAdminPermission(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may assign administrative tool access.');
  const values = new FormData(form);
  const permission = String(values.get('permission') || '');
  const userId = String(values.get('userId') || '');
  const reason = String(values.get('reason') || '').trim();
  if (!PORTAL_FEATURES.some((feature) => feature.permission === permission)) {
    throw new Error('Choose a supported administrative tool.');
  }
  if (!userId || reason.length < 8) throw new Error('Select an account and enter an audit reason of at least 8 characters.');
  const { error } = await supabase.from('role_delegations').insert({
    user_id: userId,
    permission,
    granted_by: session.user.id,
    reason,
  });
  if (error) throw error;
  await render();
}

async function revokeAdminPermission(delegationId) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may remove administrative tool access.');
  const { error } = await supabase.from('role_delegations').delete().eq('id', delegationId);
  if (error) throw error;
  await render();
}

async function handleSaveResource(form) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const isClassRep = hasAnyRole(session, ['Class Representative']);
  
  if (!isAdmin && !isClassRep) throw new Error('Only Super Admins and Class Representatives may add campus resources.');
  
  const values = new FormData(form);
  const title = String(values.get('title') || '').trim();
  const description = String(values.get('description') || '').trim();
  const driveUrl = normalizeGoogleDriveShareUrl(values.get('driveUrl'));
  const pdfFile = values.get('pdfFile');
  const category = String(values.get('category') || '');
  
  if (title.length < 2 || title.length > 160) throw new Error('Enter a title between 2 and 160 characters.');
  
  // Validate category based on role
  const validCategories = isAdmin 
    ? ['Lecture notes', 'Tutorial', 'Practical', 'Past questions', 'NACOS Archive']
    : ['Lecture notes', 'Tutorial', 'Practical', 'Past questions'];
  if (!validCategories.includes(category)) {
    throw new Error('Choose a valid resource category.');
  }
  
  // Must have either drive URL or PDF file
  const hasDriveUrl = driveUrl && driveUrl.length > 0 && driveUrl.length <= 2048;
  const hasPdfFile = pdfFile && pdfFile.size > 0;
  
  if (!hasDriveUrl && !hasPdfFile) {
    throw new Error('Provide either a Google Drive link or upload a PDF file.');
  }
  
  if (hasDriveUrl && hasPdfFile) {
    throw new Error('Provide either a Google Drive link OR a PDF file, not both.');
  }
  
  if (hasPdfFile) {
    // Validate PDF file
    if (pdfFile.type !== 'application/pdf' && !pdfFile.name.toLowerCase().endsWith('.pdf')) {
      throw new Error('Only PDF files are allowed for upload.');
    }
    if (pdfFile.size > 50 * 1024 * 1024) { // 50MB limit
      throw new Error('PDF file must be smaller than 50MB.');
    }
  }
  
  let storagePath = null;
  let fileType = null;
  
  // Upload PDF to Supabase Storage if provided
  if (hasPdfFile) {
    const fileExt = 'pdf';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.${fileExt}`;
    const storagePathFull = `uploads/${session.user.id}/${fileName}`;
    
    const { error: uploadError } = await supabase.storage
      .from('nacos-campus-resources')
      .upload(storagePathFull, pdfFile, {
        contentType: 'application/pdf',
        upsert: false
      });
    
    if (uploadError) throw uploadError;
    
    storagePath = storagePathFull;
    fileType = 'pdf';
  }
  
  const { error: recordError } = await supabase.from('campus_resources').insert({
    title,
    description,
    department: String(values.get('department') || '') || null,
    course_code: String(values.get('courseCode') || '').trim() || null,
    academic_level: String(values.get('academicLevel') || '') || null,
    session: String(values.get('session') || '').trim() || null,
    category,
    storage_path: storagePath,
    drive_url: hasDriveUrl ? driveUrl : null,
    visibility: String(values.get('visibility') || 'restricted'),
    status: 'draft',
    uploaded_by: session.user.id,
    file_type: fileType,
  });
  if (recordError) throw recordError;
  await render();
  setActionMessage(`${hasPdfFile ? 'PDF resource uploaded' : 'Google Drive resource link saved'} as a draft. Publish it when it is ready for students.`);
}

async function updateResourceStatus(resourceId, nextStatus) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const isClassRep = hasAnyRole(session, ['Class Representative']);
  
  if (!['draft', 'published', 'archived'].includes(nextStatus)) throw new Error('Choose a valid resource status.');
  
  // Check permissions
  let query = supabase.from('campus_resources').select('id, uploaded_by, status').eq('id', resourceId).maybeSingle();
  const { data: resource, error: fetchError } = await query;
  if (fetchError) throw fetchError;
  if (!resource) throw new Error('The resource was not found.');
  
  // Super Admin can do anything, Class Rep can only publish their own drafts
  if (!isAdmin) {
    if (!isClassRep) throw new Error('Only Super Admins and Class Representatives may change resource publication.');
    if (resource.uploaded_by !== session.user.id) throw new Error('You can only modify resources you uploaded.');
    if (resource.status !== 'draft' || nextStatus !== 'published') {
      throw new Error('Class Representatives can only publish their own draft resources.');
    }
  }
  
  const { data, error } = await supabase.from('campus_resources')
    .update({ status: nextStatus })
    .eq('id', resourceId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The resource was not found or could not be updated.');
  await render();
  setActionMessage(`Resource status changed to ${nextStatus}.`);
}

async function deleteResource(resourceId) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const isClassRep = hasAnyRole(session, ['Class Representative']);
  
  if (!isAdmin && !isClassRep) throw new Error('Only Super Admins and Class Representatives may delete resources.');
  
  // Check permissions
  const { data: resource, error: fetchError } = await supabase.from('campus_resources')
    .select('id, uploaded_by, storage_path, status')
    .eq('id', resourceId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!resource) throw new Error('The resource was not found.');
  
  // Super Admin can delete anything, Class Rep can only delete their own drafts
  if (!isAdmin) {
    if (resource.uploaded_by !== session.user.id) throw new Error('You can only delete resources you uploaded.');
    if (resource.status !== 'draft') throw new Error('Class Representatives can only delete their own draft resources.');
  }
  
  // Delete from storage if there's a file
  if (resource.storage_path) {
    const { error: storageError } = await supabase.storage
      .from('nacos-campus-resources')
      .remove([resource.storage_path]);
    if (storageError) console.warn('Failed to delete storage file:', storageError);
  }
  
  // Delete from database
  const { error } = await supabase.from('campus_resources').delete().eq('id', resourceId);
  if (error) throw error;
  
  await render();
  setActionMessage('Resource deleted successfully.');
}

// PDF text extraction using PDF.js
async function extractResourceText(resourceId) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  const isClassRep = hasAnyRole(session, ['Class Representative']);
  
  const { data: resource, error: fetchError } = await supabase.from('campus_resources')
    .select('id, storage_path, file_type, extracted_text')
    .eq('id', resourceId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!resource) throw new Error('Resource not found.');
  
  if (!resource.storage_path || resource.file_type !== 'pdf') {
    throw new Error('Text extraction is only available for uploaded PDF files.');
  }
  
  // Check if already extracted
  if (resource.extracted_text) {
    if (!window.confirm('Text has already been extracted. Re-extract?')) {
      return;
    }
  }
  
  setActionMessage('Extracting text from PDF...', false);
  
  try {
    // Get signed URL for the PDF
    const { data: urlData, error: urlError } = await supabase.storage
      .from('nacos-campus-resources')
      .createSignedUrl(resource.storage_path, 300);
    if (urlError) throw urlError;
    
    // Fetch PDF and extract text using PDF.js
    const response = await fetch(urlData.signedUrl);
    const arrayBuffer = await response.arrayBuffer();
    
    // Load PDF.js dynamically
    const pdfjsLib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.5.136/build/pdf.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.5.136/build/pdf.worker.mjs';
    
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map(item => item.str).join(' ');
      fullText += `\n--- Page ${i} ---\n${pageText}`;
    }
    
    // Update resource with extracted text
    const { error: updateError } = await supabase.from('campus_resources')
      .update({ 
        extracted_text: fullText.trim(),
        text_extracted_at: new Date().toISOString()
      })
      .eq('id', resourceId);
    if (updateError) throw updateError;
    
    await render();
    setActionMessage(`Text extracted successfully (${fullText.length} characters).`);
  } catch (error) {
    console.error('Text extraction failed:', error);
    throw new Error(`Text extraction failed: ${error.message}`);
  }
}

async function showVersionHistory(resourceId) {
  const { data: versions, error } = await supabase.rpc('get_resource_versions', { p_resource_id: resourceId });
  if (error) throw error;
  
  const modal = document.getElementById('version-history-modal');
  const tbody = document.getElementById('version-history-body');
  const titleEl = document.getElementById('version-history-title');
  
  if (!versions || versions.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6">No versions found</td></tr>';
  } else {
    titleEl.textContent = `Version History: ${escapeHtml(versions[0].title)}`;
    tbody.innerHTML = versions.map(v => `
      <tr>
        <td>v${v.version}</td>
        <td><span class="badge status-${v.status}">${escapeHtml(v.status)}</span></td>
        <td>${new Date(v.created_at).toLocaleString()}</td>
        <td>${escapeHtml(v.original_filename || (v.storage_path ? 'Uploaded file' : 'Google Drive link'))}</td>
        <td>${v.file_size ? formatFileSize(v.file_size) : 'N/A'}</td>
        <td>
          ${v.id !== versions[0].id ? `<button class="button secondary compact-button restore-version-btn" data-version-id="${v.id}" data-current-id="${versions[0].id}">Restore</button>` : ''}
          ${v.extracted_text ? `<button class="button secondary compact-button view-version-text-btn" data-version-id="${v.id}">View Text</button>` : ''}
        </td>
      </tr>
    `).join('');
  }
  
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

async function showTextPreview(resourceId, title) {
  const { data: resource, error } = await supabase.from('campus_resources')
    .select('extracted_text, text_extracted_at')
    .eq('id', resourceId)
    .maybeSingle();
  if (error) throw error;
  if (!resource || !resource.extracted_text) {
    throw new Error('No extracted text available for this resource.');
  }
  
  const modal = document.getElementById('text-preview-modal');
  const titleEl = document.getElementById('text-preview-title');
  const contentEl = document.getElementById('extracted-text-content');
  const statsEl = document.getElementById('text-stats');
  
  titleEl.textContent = `Extracted Text: ${escapeHtml(title)}`;
  contentEl.textContent = resource.extracted_text;
  statsEl.textContent = `${resource.extracted_text.length} characters · Extracted ${new Date(resource.text_extracted_at).toLocaleString()}`;
  
  // Store resource ID for CBT generation
  contentEl.dataset.resourceId = resourceId;
  
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function showPdfPreview(url, title) {
  const modal = document.getElementById('pdf-preview-modal');
  const frame = document.getElementById('pdf-preview-frame');
  const titleEl = document.getElementById('pdf-preview-title');
  
  titleEl.textContent = `PDF Preview: ${escapeHtml(title)}`;
  frame.src = url;
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function showNewVersionModal(resourceId, title) {
  const modal = document.getElementById('new-version-modal');
  const resourceIdInput = document.getElementById('new-version-resource-id');
  const titleEl = document.getElementById('new-version-resource-title');
  
  resourceIdInput.value = resourceId;
  titleEl.textContent = title;
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

async function handleNewVersionUpload(form) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  
  if (!isAdmin) throw new Error('Only Super Admins can create new versions.');
  
  const formData = new FormData(form);
  const resourceId = formData.get('resourceId');
  const pdfFile = formData.get('pdfFile');
  const changeDescription = formData.get('changeDescription') || '';
  
  if (!pdfFile || pdfFile.size === 0) throw new Error('Please select a PDF file.');
  if (pdfFile.type !== 'application/pdf' && !pdfFile.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Only PDF files are allowed.');
  }
  if (pdfFile.size > 50 * 1024 * 1024) throw new Error('PDF file must be smaller than 50MB.');
  
  // Upload new file to storage
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}.pdf`;
  const storagePath = `uploads/${session.user.id}/${fileName}`;
  
  const { error: uploadError } = await supabase.storage
    .from('nacos-campus-resources')
    .upload(storagePath, pdfFile, { contentType: 'application/pdf', upsert: false });
  if (uploadError) throw uploadError;
  
  // Extract text from new PDF
  let extractedText = null;
  try {
    const { data: urlData } = await supabase.storage
      .from('nacos-campus-resources')
      .createSignedUrl(storagePath, 300);
    const response = await fetch(urlData.signedUrl);
    const arrayBuffer = await response.arrayBuffer();
    
    const pdfjsLib = await import('https://cdn.jsdelivr.net/npm/pdfjs-dist@4.5.136/build/pdf.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.5.136/build/pdf.worker.mjs';
    
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      fullText += `\n--- Page ${i} ---\n${textContent.items.map(item => item.str).join(' ')}`;
    }
    extractedText = fullText.trim();
  } catch (e) {
    console.warn('Failed to extract text from new version:', e);
  }
  
  // Create new version using RPC
  const { data: newVersion, error: versionError } = await supabase.rpc('create_resource_version', {
    p_original_id: resourceId,
    p_new_storage_path: storagePath,
    p_new_file_type: 'pdf',
    p_new_file_size: pdfFile.size,
    p_new_original_filename: pdfFile.name,
    p_extracted_text: extractedText
  });
  if (versionError) throw versionError;
  
  // Close modal and refresh
  document.getElementById('new-version-modal').classList.add('hidden');
  document.body.style.overflow = '';
  form.reset();
  
  await render();
  setActionMessage(`New version (v${newVersion.version}) created successfully.`);
}

async function generateCbtFromExtractedText(resourceId) {
  // Navigate to CBT generation with this resource pre-selected
  navigate('cbt', { resourceId });
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Bulk operations
function handleResourceCheckbox(checkbox) {
  const bulkBar = document.getElementById('bulk-actions-bar');
  const selectedCountEl = document.getElementById('bulk-selected-count');
  const bulkPublish = document.getElementById('bulk-publish');
  const bulkArchive = document.getElementById('bulk-archive');
  const bulkDelete = document.getElementById('bulk-delete');
  
  // Get all checkboxes
  const checkboxes = document.querySelectorAll('[data-action="resource-checkbox"]');
  const selected = Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.dataset.resourceId);
  
  if (selected.length > 0) {
    bulkBar.classList.remove('hidden');
    selectedCountEl.textContent = `${selected.length} selected`;
    bulkPublish.disabled = false;
    bulkArchive.disabled = false;
    bulkDelete.disabled = false;
  } else {
    bulkBar.classList.add('hidden');
    bulkPublish.disabled = true;
    bulkArchive.disabled = true;
    bulkDelete.disabled = true;
  }
}

function clearBulkSelection() {
  const checkboxes = document.querySelectorAll('[data-action="resource-checkbox"]');
  checkboxes.forEach(cb => cb.checked = false);
  document.getElementById('bulk-actions-bar').classList.add('hidden');
  const selectedCountEl = document.getElementById('bulk-selected-count');
  if (selectedCountEl) selectedCountEl.textContent = '0';
}

async function bulkUpdateResources(newStatus) {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  
  if (!isAdmin) throw new Error('Only Super Admins can perform bulk operations.');
  
  const checkboxes = document.querySelectorAll('[data-action="resource-checkbox"]:checked');
  const resourceIds = Array.from(checkboxes).map(cb => cb.dataset.resourceId);
  
  if (resourceIds.length === 0) throw new Error('No resources selected.');
  
  if (!window.confirm(`Change status of ${resourceIds.length} resource(s) to ${newStatus}?`)) {
    return;
  }
  
  const { error } = await supabase.from('campus_resources')
    .update({ status: newStatus })
    .in('id', resourceIds);
  if (error) throw error;
  
  clearBulkSelection();
  await render();
  setActionMessage(`${resourceIds.length} resource(s) updated to ${newStatus}.`);
}

async function bulkDeleteResources() {
  const session = await loadPortalSession();
  const isAdmin = hasAnyRole(session, ['Super Admin']);
  
  if (!isAdmin) throw new Error('Only Super Admins can perform bulk operations.');
  
  const checkboxes = document.querySelectorAll('[data-action="resource-checkbox"]:checked');
  const resourceIds = Array.from(checkboxes).map(cb => cb.dataset.resourceId);
  
  if (resourceIds.length === 0) throw new Error('No resources selected.');
  
  if (!window.confirm(`Permanently delete ${resourceIds.length} resource(s)? This cannot be undone.`)) {
    return;
  }
  
  // Get storage paths first
  const { data: resources, error: fetchError } = await supabase.from('campus_resources')
    .select('id, storage_path')
    .in('id', resourceIds);
  if (fetchError) throw fetchError;
  
  // Delete from storage
  const storagePaths = resources.filter(r => r.storage_path).map(r => r.storage_path);
  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from('nacos-campus-resources')
      .remove(storagePaths);
    if (storageError) console.warn('Some storage files could not be deleted:', storageError);
  }
  
  // Delete from database
  const { error } = await supabase.from('campus_resources').delete().in('id', resourceIds);
  if (error) throw error;
  
  clearBulkSelection();
  await render();
  setActionMessage(`${resourceIds.length} resource(s) deleted.`);
}

async function restoreResourceVersion(versionId, currentId) {
  if (!window.confirm('Restore this version as the current version? This will create a new version.')) {
    return;
  }
  
  // Get the version data
  const { data: version, error: fetchError } = await supabase.from('campus_resources')
    .select('*')
    .eq('id', versionId)
    .maybeSingle();
  if (fetchError) throw fetchError;
  if (!version) throw new Error('Version not found.');
  
  // Create new version with the old version's data
  const { data: newVersion, error: versionError } = await supabase.rpc('create_resource_version', {
    p_original_id: currentId,
    p_new_storage_path: version.storage_path,
    p_new_file_type: version.file_type,
    p_new_file_size: version.file_size,
    p_new_original_filename: version.original_filename,
    p_extracted_text: version.extracted_text
  });
  if (versionError) throw versionError;
  
  await render();
  setActionMessage(`Version restored as v${newVersion.version}.`);
}

async function showVersionText(versionId) {
  const { data: version, error } = await supabase.from('campus_resources')
    .select('extracted_text, text_extracted_at, title')
    .eq('id', versionId)
    .maybeSingle();
  if (error) throw error;
  if (!version || !version.extracted_text) {
    throw new Error('No extracted text available for this version.');
  }
  
  const modal = document.getElementById('text-preview-modal');
  const titleEl = document.getElementById('text-preview-title');
  const contentEl = document.getElementById('extracted-text-content');
  const statsEl = document.getElementById('text-stats');
  
  titleEl.textContent = `Extracted Text (Version): ${escapeHtml(version.title)}`;
  contentEl.textContent = version.extracted_text;
  statsEl.textContent = `${version.extracted_text.length} characters · Extracted ${new Date(version.text_extracted_at).toLocaleString()}`;
  contentEl.dataset.resourceId = versionId;
  
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function copyExtractedText() {
  const contentEl = document.getElementById('extracted-text-content');
  if (!contentEl) return;
  
  navigator.clipboard.writeText(contentEl.textContent).then(() => {
    setActionMessage('Text copied to clipboard.');
  }).catch(() => {
    setActionMessage('Failed to copy text.', true);
  });
}

function closeAllModals() {
  document.querySelectorAll('.modal-overlay').forEach(modal => modal.classList.add('hidden'));
  document.body.style.overflow = '';
}

async function broadcastNotification(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may send portal announcements.');
  const values = new FormData(form);
  const title = String(values.get('title') || '').trim();
  const body = String(values.get('body') || '').trim();
  if (title.length < 2 || title.length > 120) throw new Error('Enter a title between 2 and 120 characters.');
  if (!body.length || body.length > 1000) throw new Error('Enter a message up to 1000 characters.');
  const { data, error } = await supabase.rpc('admin_broadcast_notification', {
    notification_title: title,
    notification_body: body,
    notification_href: null,
  });
  if (error) throw error;
  await render();
  setActionMessage(`Notification sent to ${data} active accounts.`);
}

async function markNotificationRead(notificationId) {
  const session = await loadPortalSession();
  const { data, error } = await supabase.from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId)
    .eq('user_id', session.user.id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The notification was not found or does not belong to your account.');
  await render();
}

async function createServiceItem(form) {
  const session = await loadPortalSession();
  const slug = form.dataset.serviceSlug;
  const values = new FormData(form);
  const title = String(values.get('title') || '').trim();
  const body = String(values.get('body') || '').trim();
  const category = String(values.get('category') || '').trim();
  if (title.length < 3 || title.length > 160) throw new Error('Enter a title between 3 and 160 characters.');
  if (body.length < 10 || body.length > 3000) throw new Error('Enter details between 10 and 3000 characters.');

  const staffManaged = ['calendar', 'competitions', 'careers'].includes(slug);
  if (staffManaged && !hasAnyRole(session, ['Super Admin'])) {
    throw new Error('Only a Super Admin may publish official service items.');
  }
  if (!staffManaged && (!session.roles.includes('Student') || !session.profile.admission_number)) {
    throw new Error('An active student account with an admission number is required.');
  }
  const startsAtValue = String(values.get('startsAt') || '');
  const endsAtValue = String(values.get('endsAt') || '');
  const startsAt = startsAtValue ? new Date(startsAtValue) : null;
  const endsAt = endsAtValue ? new Date(endsAtValue) : null;
  if (startsAtValue && Number.isNaN(startsAt.getTime())) throw new Error('Enter a valid start date and time.');
  if (endsAtValue && Number.isNaN(endsAt.getTime())) throw new Error('Enter a valid end date and time.');
  if (startsAt && endsAt && endsAt <= startsAt) throw new Error('The end date must be after the start date.');

  const { error } = await supabase.from('student_service_items').insert({
    service_slug: slug,
    created_by: session.user.id,
    title,
    body,
    category,
    location: String(values.get('location') || '').trim() || null,
    starts_at: startsAt?.toISOString() || null,
    ends_at: endsAt?.toISOString() || null,
    status: staffManaged ? 'published' : 'pending',
  });
  if (error) throw error;
  await render();
  setActionMessage(staffManaged ? 'Service item published.' : 'Your submission was sent to NACOS administrators for review.');
}

async function updateServiceItemStatus(itemId, nextStatus) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may moderate service items.');
  if (!['published', 'resolved', 'closed', 'archived'].includes(nextStatus)) throw new Error('Choose a valid item status.');
  const { data, error } = await supabase.from('student_service_items')
    .update({ status: nextStatus, updated_at: new Date().toISOString() })
    .eq('id', itemId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The service item was not found or could not be updated.');
  await render();
  setActionMessage(`Service item marked ${nextStatus}.`);
}

async function createCommunityPost(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student') || !session.profile.admission_number) {
    throw new Error('An active student account with an admission number is required to post.');
  }
  const values = new FormData(form);
  const title = String(values.get('title') || '').trim();
  const body = String(values.get('body') || '').trim();
  if (title.length < 5 || title.length > 160) throw new Error('Enter a discussion title between 5 and 160 characters.');
  if (body.length < 10 || body.length > 5000) throw new Error('Enter a message between 10 and 5000 characters.');
  const { error } = await supabase.from('community_posts').insert({
    user_id: session.user.id,
    title,
    body,
    status: 'published',
  });
  if (error) throw error;
  await render();
}

async function createCommunityComment(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student') || !session.profile.admission_number) {
    throw new Error('An active student account with an admission number is required to reply.');
  }
  const body = String(new FormData(form).get('body') || '').trim();
  if (body.length < 2 || body.length > 2000) throw new Error('Enter a reply between 2 and 2000 characters.');
  const { error } = await supabase.from('community_comments').insert({
    post_id: form.dataset.postId,
    user_id: session.user.id,
    body,
  });
  if (error) throw error;
  await render();
}

async function removeCommunityPost(postId) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may remove forum posts.');
  const { data, error } = await supabase.from('community_posts')
    .delete()
    .eq('id', postId)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Forum post not found.');
  await render();
}

async function saveTimetableEntry(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student') || !session.profile.admission_number) {
    throw new Error('An active student account with an admission number is required.');
  }
  const values = new FormData(form);
  const courseCode = String(values.get('courseCode') || '').trim();
  const courseTitle = String(values.get('courseTitle') || '').trim();
  const weekday = Number(values.get('weekday'));
  const startsAt = String(values.get('startsAt') || '');
  const endsAt = String(values.get('endsAt') || '');
  const venue = String(values.get('venue') || '').trim();
  const academicSession = String(values.get('academicSession') || '').trim();
  if (!courseCode || courseCode.length > 30 || courseTitle.length < 2 || courseTitle.length > 160) {
    throw new Error('Enter a valid course code and title.');
  }
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7 || !/^\d{2}:\d{2}$/.test(startsAt) || !/^\d{2}:\d{2}$/.test(endsAt) || endsAt <= startsAt) {
    throw new Error('Choose a weekday and ensure the end time is after the start time.');
  }
  if (academicSession.length < 4 || academicSession.length > 20 || venue.length > 120) {
    throw new Error('Enter an academic session and a venue under 120 characters.');
  }
  const { error } = await supabase.from('student_timetable_entries').insert({
    user_id: session.user.id,
    course_code: courseCode,
    course_title: courseTitle,
    weekday,
    starts_at: startsAt,
    ends_at: endsAt,
    venue,
    academic_session: academicSession,
  });
  if (error) throw error;
  await render();
  setActionMessage('Class added to your personal timetable.');
}

async function deleteTimetableEntry(entryId) {
  const session = await loadPortalSession();
  const { data, error } = await supabase.from('student_timetable_entries')
    .delete()
    .eq('id', entryId)
    .eq('user_id', session.user.id)
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Timetable entry not found.');
  await render();
}

function calculateGpa(form) {
  const values = new FormData(form);
  let totalUnits = 0;
  let weightedPoints = 0;
  for (let index = 0; index < 8; index += 1) {
    const units = Number(values.get(`units-${index}`) || 0);
    const points = Number(values.get(`points-${index}`) || 0);
    if (!Number.isFinite(units) || units < 0 || units > 30 || !Number.isFinite(points) || points < 0 || points > 5) {
      throw new Error('Credit units must be 0–30 and grade points must be 0–5.');
    }
    if (units > 0) {
      totalUnits += units;
      weightedPoints += units * points;
    }
  }
  if (totalUnits === 0) throw new Error('Enter credit units for at least one course.');
  const output = form.querySelector('[data-gpa-result]');
  if (output) output.textContent = (weightedPoints / totalUnits).toFixed(2);
}

async function saveLeaderboardPreference(form) {
  const session = await loadPortalSession();
  const optIn = new FormData(form).has('optIn');
  const { error } = await supabase.from('profiles')
    .update({ leaderboard_opt_in: optIn })
    .eq('id', session.user.id);
  if (error) throw error;
  await render();
  setActionMessage(optIn ? 'Your name is now included in the opt-in leaderboard.' : 'You were removed from the leaderboard.');
}

async function registerForCompetition(itemId) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student') || !session.profile.admission_number) {
    throw new Error('An active student account with an admission number is required.');
  }
  const { error } = await supabase.from('competition_registrations').insert({
    item_id: itemId,
    user_id: session.user.id,
  });
  if (error) throw error;
  await render();
  setActionMessage('You are registered for this competition.');
}

async function generateCbtDraft(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may generate a CBT draft.');
  const values = new FormData(form);
  const resourceId = String(values.get('resourceId') || '');
  const title = String(values.get('title') || '').trim();
  const description = String(values.get('description') || '').trim();
  const duration = Number(values.get('duration'));
  const generationMethod = String(values.get('generationMethod') || 'template');
  const questionType = String(values.get('questionType') || 'mcq');
  const maxQuestions = Number(values.get('maxQuestions') || 20);
  const useSemanticDistractors = values.get('useSemanticDistractors') === 'on';
  const autoTag = values.get('autoTag') === 'on';
  
  if (title.length < 3 || title.length > 160) throw new Error('Enter an assessment title between 3 and 160 characters.');
  if (!Number.isInteger(duration) || duration < 5 || duration > 180) throw new Error('Assessment duration must be from 5 to 180 minutes.');

  const { data: resource, error: resourceError } = await supabase.from('campus_resources')
    .select('id, title, storage_path')
    .eq('id', resourceId)
    .maybeSingle();
  if (resourceError) throw resourceError;
  if (!resource || !/\.pdf$/i.test(resource.storage_path)) throw new Error('Choose an uploaded PDF resource.');
  const { data: signedFile, error: signedUrlError } = await supabase.storage
    .from('nacos-campus-resources')
    .createSignedUrl(resource.storage_path, 300);
  if (signedUrlError) throw signedUrlError;
  const response = await fetch(signedFile.signedUrl);
  if (!response.ok) throw new Error(`Could not download the source PDF (${response.status}).`);
  const file = new File([await response.blob()], 'source.pdf', { type: 'application/pdf' });
  const text = await extractPdfText(file);
  
  // Get LLM config if using LLM-based generation
  let llmConfig = null;
  if (generationMethod === 'llm' || generationMethod === 'hybrid') {
    const { data: provider } = await supabase.from('cbt_llm_providers')
      .select('*')
      .eq('is_active', true)
      .order('priority', { ascending: true })
      .limit(1)
      .maybeSingle();
    if (provider) {
      llmConfig = {
        provider: provider.provider_type,
        apiKey: provider.api_key,
        model: provider.model,
        endpoint: provider.endpoint,
        headers: provider.headers,
        requestFormat: provider.request_format,
        responseFormat: provider.response_format,
      };
    }
  }
  
  const questions = await createEnhancedQuestionDrafts(text, {
    method: generationMethod,
    llmConfig,
    questionType,
    maxQuestions,
    useSemanticDistractors,
    autoTag,
  });
  
  if (questions.length < 5) {
    throw new Error('Fewer than five usable questions could be drafted. Try a longer PDF with selectable text and clear sentences.');
  }
  cbtDraft = { resourceId, title, description, duration, questions, generationMethod, questionType };
  await render();
}

async function saveCbtAssessmentDraft(form) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin']) || !cbtDraft) throw new Error('Generate an assessment draft first.');
  const values = new FormData(form);
  const title = String(values.get('title') || '').trim();
  const description = String(values.get('description') || '').trim();
  const duration = Number(values.get('duration'));
  const generationMethod = String(values.get('generationMethod') || 'template');
  const questionType = String(values.get('questionType') || 'mcq');
  if (title.length < 3 || title.length > 160) throw new Error('Enter an assessment title between 3 and 160 characters.');
  if (!Number.isInteger(duration) || duration < 5 || duration > 180) throw new Error('Assessment duration must be from 5 to 180 minutes.');

  const questions = [...form.querySelectorAll('[data-cbt-question]')].map((fieldset, questionIndex) => {
    const prompt = String(values.get(`prompt-${questionIndex}`) || '').trim();
    const options = [0, 1, 2, 3].map((optionIndex) => String(values.get(`option-${questionIndex}-${optionIndex}`) || '').trim());
    const correctOption = Number(values.get(`correct-${questionIndex}`));
    const topic = String(values.get(`topic-${questionIndex}`) || '').trim();
    const topicCategory = String(values.get(`topicCategory-${questionIndex}`) || '').trim();
    const difficulty = String(values.get(`difficulty-${questionIndex}`) || '').trim();
    const bloomLevel = String(values.get(`bloomLevel-${questionIndex}`) || '').trim();
    const learningObjective = String(values.get(`learningObjective-${questionIndex}`) || '').trim();
    const generationMethodQ = String(values.get(`generationMethod-${questionIndex}`) || generationMethod);
    const generationModel = String(values.get(`generationModel-${questionIndex}`) || 'template');
    const qualityScore = Number(values.get(`qualityScore-${questionIndex}`) || 0);
    const sourceExcerpt = cbtDraft.questions[questionIndex]?.sourceExcerpt || '';
    
    if (prompt.length < 10 || prompt.length > 1000) throw new Error(`Question ${questionIndex + 1} needs text between 10 and 1000 characters.`);
    if (options.some((option) => !option || option.length > 240)) throw new Error(`Question ${questionIndex + 1} needs four options of 1–240 characters.`);
    if (new Set(options.map((option) => option.toLowerCase())).size !== 4) throw new Error(`Question ${questionIndex + 1} must have four different options.`);
    if (!Number.isInteger(correctOption) || correctOption < 0 || correctOption > 3) throw new Error(`Choose the correct option for question ${questionIndex + 1}.`);
    
    return { 
      prompt, 
      options, 
      correctOption,
      topic: topic || null,
      topic_category: topicCategory || null,
      difficulty: difficulty || null,
      bloom_level: bloomLevel || null,
      learning_objective: learningObjective || null,
      generation_method: generationMethodQ,
      generation_model: generationModel,
      quality_score: qualityScore,
      source_excerpt: sourceExcerpt,
    };
  });
  if (questions.length < 5 || questions.length > 40) throw new Error('A CBT draft needs between 5 and 40 questions.');

  const { error } = await supabase.rpc('admin_save_cbt_draft', {
    assessment_title: title,
    assessment_description: description,
    source_resource_id: cbtDraft.resourceId,
    duration_minutes: duration,
    question_data: questions,
  });
  if (error) throw error;
  cbtDraft = null;
  await render();
  setActionMessage('CBT saved as a draft. Review it and publish when ready.');
}

async function setCbtAssessmentStatus(assessmentId, nextStatus) {
  const session = await loadPortalSession();
  if (!hasAnyRole(session, ['Super Admin'])) throw new Error('Only a Super Admin may change CBT assessment status.');
  const { error } = await supabase.rpc('admin_set_cbt_assessment_status', {
    target_assessment_id: assessmentId,
    next_status: nextStatus,
  });
  if (error) throw error;
  await render();
  setActionMessage(`CBT assessment status changed to ${nextStatus}.`);
}

async function startCbtAttempt(assessmentId) {
  const { data: attemptId, error } = await supabase.rpc('start_cbt_attempt', {
    target_assessment_id: assessmentId,
  });
  if (error) throw error;
  navigate('feature', { slug: 'cbt', attempt: attemptId });
}

async function submitCbtAttempt(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student')) throw new Error('Only an enrolled student can submit this assessment.');
  const values = new FormData(form);
  const answers = [];
  for (const [name, selectedOption] of values.entries()) {
    if (!name.startsWith('answer-')) continue;
    answers.push({ questionId: name.slice('answer-'.length), selectedOption: Number(selectedOption) });
  }
  const submit = form.querySelector('[type="submit"]');
  submit.disabled = true;
  form.dataset.submitting = 'true';
  try {
    const { data, error } = await supabase.rpc('submit_cbt_attempt', {
      target_attempt_id: form.dataset.attemptId,
      answer_data: answers,
    });
    if (error) throw error;
    await render();
    setActionMessage(data.expired
      ? 'Time expired. Your attempt was submitted with a score of 0.'
      : `Assessment submitted. Score: ${data.score} / ${data.total}.`);
  } finally {
    submit.disabled = false;
    delete form.dataset.submitting;
  }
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
  if (!session.capabilities.reviewAcademyApplications) {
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
  // Get the user_id from the enrollment to update their profile
  const { data: enrollment } = await supabase.from('academy_enrollments')
    .select('user_id')
    .eq('id', form.dataset.enrollmentId)
    .maybeSingle();
  if (enrollment && status === 'approved') {
    await supabase.from('profiles').update({ academy_approved: true }).eq('id', enrollment.user_id);
  } else if (enrollment && status === 'denied') {
    await supabase.from('profiles').update({ academy_approved: false }).eq('id', enrollment.user_id);
  }
  await render();
}

async function revokeAcademyAccess(userId) {
  const session = await loadPortalSession();
  if (!session.capabilities.reviewAcademyApplications) {
    throw new Error('Your role cannot manage Academy access.');
  }
  if (!window.confirm('Remove this user from the NACOS Academy? They will lose access to all courses.')) return;
  const { error: deleteError } = await supabase.from('academy_enrollments').delete()
    .eq('user_id', userId)
    .eq('track_slug', 'academy-access');
  if (deleteError) throw deleteError;
  const { error: profileError } = await supabase.from('profiles').update({ academy_approved: false }).eq('id', userId);
  if (profileError) throw profileError;
  await render();
}

async function requestAcademyAccess(form) {
  const session = await loadPortalSession();
  if (!session.roles.includes('Student')) throw new Error('Only Student accounts may request Academy access.');
  const values = new FormData(form);
  const fullName = String(values.get('fullName') || '').trim();
  const phoneNumber = String(values.get('phoneNumber') || '').trim();
  const email = String(session.user.email || '').trim().toLowerCase();
  const admissionNumber = String(values.get('admissionNumber') || '').trim();
  if (fullName.length < 2 || fullName.length > 120) throw new Error('Enter a name between 2 and 120 characters.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Your account needs a valid email address to apply.');
  if (!/^\+?[0-9]{10,15}$/.test(phoneNumber)) throw new Error('Enter a valid phone number (10-15 digits, optional + prefix).');
  if (!/^[0-9]{10}$/.test(admissionNumber)) throw new Error('Enter a valid 10-digit NACOS admission number.');
  const submit = form.querySelector('[type="submit"]');
  if (submit?.disabled) return;
  if (submit) submit.disabled = true;
  try {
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
        phoneNumber,
        admissionNumber,
        applicantType: 'nacos-student',
        department: 'Computer Science',
        currentLevel: 'Not applicable',
        academicSession: '',
      },
    }, { onConflict: 'user_id,track_slug' });
    if (error) throw error;
    await render();
  } finally {
    if (submit?.isConnected) submit.disabled = false;
  }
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
    const { error } = await supabase.from('progress').insert({
      user_id: session.profile.id,
      track_slug: lesson.trackSlug,
      lesson_slug: lesson.slug,
      quiz_score: result.score,
    });
    if (error && error.code !== '23505') result.error = error.message;
    else result.saved = true;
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
  await saveQuizResult(lesson, result);
}

async function render() {
  const { page, params } = currentRoute();
  document.title = page === 'home' ? 'NACOS UDUS Digital Campus' : `${page.replaceAll('-', ' ')} · NACOS UDUS`;
  if (cbtCountdownTimer) {
    clearInterval(cbtCountdownTimer);
    cbtCountdownTimer = null;
  }
  app.innerHTML = '<main class="loading-screen" aria-live="polite">Loading…</main>';

  if (['portal', 'profile', 'feature', 'academy', 'track', 'lesson', 'course-module', 'course-checkpoint'].includes(page)) {
    try {
      const session = await loadPortalSession();
      if (!session) {
        navigate('login');
        return;
      }
      if (session.requiresAdmission) {
        app.innerHTML = admissionNumberPage(session);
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

  if (typeof html === 'string') {
    app.innerHTML = html;
    startCbtCountdown();
    initHomepage4DEffects();
  }
}

function startCbtCountdown() {
  const display = document.querySelector('[data-cbt-deadline]');
  if (!display) return;
  const deadline = new Date(display.dataset.cbtDeadline).getTime();
  const update = () => {
    const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = String(remaining % 60).padStart(2, '0');
    display.textContent = `${minutes}:${seconds}`;
    if (remaining === 0) {
      clearInterval(cbtCountdownTimer);
      cbtCountdownTimer = null;
      const form = document.querySelector('form[data-form="submit-cbt-attempt"]');
      if (form && form.dataset.submitting !== 'true') {
        form.noValidate = true;
        form.requestSubmit();
      }
    }
  };
  update();
  if (deadline > Date.now()) cbtCountdownTimer = setInterval(update, 1000);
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
    if (action === 'toggle-academy-form') {
      const formSection = document.querySelector('#academy-apply-form');
      if (formSection) {
        const isHidden = formSection.classList.contains('hidden');
        formSection.classList.toggle('hidden', !isHidden);
        if (isHidden) formSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
      return;
    }
    if (action === 'toggle-sidebar' || action === 'close-sidebar') {
      const sidebar = document.querySelector('#portal-sidebar');
      const open = action === 'toggle-sidebar' && !sidebar?.classList.contains('is-open');
      sidebar?.classList.toggle('is-open', open);
      document.querySelector('.sidebar-scrim')?.classList.toggle('is-open', open);
      document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', String(open));
      return;
    }
    if (action === 'toggle-password') {
      const input = event.target.closest('button')?.parentElement?.querySelector('input[type="password"], input[type="text"]');
      const control = event.target.closest('button');
      if (input && control) {
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        control.textContent = show ? 'Hide' : 'Show';
        control.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} password`);
      }
    } else if (action === 'toggle-reset') {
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
    } else if (action === 'resource-status') {
      const target = event.target.closest('[data-resource-id]');
      await updateResourceStatus(target.dataset.resourceId, target.dataset.nextStatus);
    } else if (action === 'resource-delete') {
      const target = event.target.closest('[data-resource-id]');
      if (window.confirm('Delete this resource? This action cannot be undone.')) {
        await deleteResource(target.dataset.resourceId);
      }
    } else if (action === 'resource-versions') {
      const target = event.target.closest('[data-resource-id]');
      await showVersionHistory(target.dataset.resourceId);
    } else if (action === 'resource-extract-text') {
      const target = event.target.closest('[data-resource-id]');
      await extractResourceText(target.dataset.resourceId);
    } else if (action === 'preview-btn') {
      const target = event.target.closest('[data-preview-url]');
      showPdfPreview(target.dataset.previewUrl, target.dataset.title);
    } else if (action === 'text-preview-btn') {
      const target = event.target.closest('[data-resource-id]');
      await showTextPreview(target.dataset.resourceId, target.dataset.title);
    } else if (action === 'new-version-btn') {
      const target = event.target.closest('[data-resource-id]');
      showNewVersionModal(target.dataset.resourceId, target.dataset.title);
    } else if (action === 'mark-notification-read') {
      const notificationId = event.target.closest('[data-notification-id]')?.dataset.notificationId;
      if (notificationId) await markNotificationRead(notificationId);
    } else if (action === 'start-cbt-attempt') {
      const assessmentId = event.target.closest('[data-assessment-id]')?.dataset.assessmentId;
      if (assessmentId) await startCbtAttempt(assessmentId);
    } else if (action === 'cbt-status') {
      const target = event.target.closest('[data-assessment-id]');
      await setCbtAssessmentStatus(target.dataset.assessmentId, target.dataset.nextStatus);
    } else if (action === 'service-item-status') {
      const target = event.target.closest('[data-item-id]');
      await updateServiceItemStatus(target.dataset.itemId, target.dataset.nextStatus);
    } else if (action === 'register-competition') {
      const itemId = event.target.closest('[data-item-id]')?.dataset.itemId;
      if (itemId) await registerForCompetition(itemId);
    } else if (action === 'delete-timetable-entry') {
      const entryId = event.target.closest('[data-entry-id]')?.dataset.entryId;
      if (entryId && window.confirm('Remove this class from your personal timetable?')) await deleteTimetableEntry(entryId);
    } else if (action === 'remove-community-post') {
      const postId = event.target.closest('[data-post-id]')?.dataset.postId;
      if (postId && window.confirm('Remove this forum post and its replies?')) await removeCommunityPost(postId);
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
    } else if (action === 'revoke-admin-permission') {
      const target = event.target.closest('[data-delegation-id]');
      if (target && window.confirm(`Remove this tool access from ${target.dataset.delegationUser}?`)) {
        await revokeAdminPermission(target.dataset.delegationId);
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
      if (courseId && window.confirm('Publish this course to learners? It must contain 21-30 complete modules, 7-10 per week, and meet the lesson, lab, objective, and quiz checks.')) {
        await publishAcademyCourse(courseId);
      }
    } else if (action === 'revoke-academy-access') {
      const target = event.target.closest('[data-user-id]');
      if (target) await revokeAcademyAccess(target.dataset.userId);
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
    } else if (action === 'bulk-publish') {
      await bulkUpdateResources('published');
    } else if (action === 'bulk-archive') {
      await bulkUpdateResources('archived');
    } else if (action === 'bulk-delete') {
      await bulkDeleteResources();
    } else if (action === 'bulk-clear-selection') {
      clearBulkSelection();
    } else if (action === 'resource-checkbox') {
      handleResourceCheckbox(event.target);
    } else if (action === 'restore-version') {
      const target = event.target.closest('[data-version-id]');
      await restoreResourceVersion(target.dataset.versionId, target.dataset.currentId);
    } else if (action === 'view-version-text') {
      const target = event.target.closest('[data-version-id]');
      await showVersionText(target.dataset.versionId);
    } else if (action === 'copy-extracted-text') {
      copyExtractedText();
    } else if (action === 'generate-cbt-from-text') {
      const contentEl = document.getElementById('extracted-text-content');
      if (contentEl?.dataset.resourceId) {
        await generateCbtFromExtractedText(contentEl.dataset.resourceId);
      }
    } else if (action === 'close-modal') {
      closeAllModals();
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'The request could not be completed.';
    const target = document.querySelector('[data-action-message]');
    if (target) target.innerHTML = `<p class="form-error" role="alert">${escapeHtml(message)}</p>`;
  }
});

app.addEventListener('input', (event) => {
  if (event.target.name === 'admissionNumber') {
    const hint = event.target.parentElement.querySelector('[data-admission-hint]');
    const identity = parseAdmissionNumber(event.target.value);
    if (hint) {
      hint.textContent = identity
        ? `Format recognized: ${identity.department}, entry year ${identity.entryYear}. This does not verify official student identity.`
        : 'Format: YY + 12101, 12106, or 12107 + a 3-digit serial. This only checks the format, not official student identity.';
    }
    return;
  }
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
  if (['moduleTitle', 'moduleWeek', 'moduleEstimatedMinutes'].includes(event.target.name)) {
    updateCourseModuleIndicators();
  }
  if (event.target.closest('form[data-form="calculate-gpa"]')) {
    try {
      calculateGpa(event.target.closest('form'));
      event.target.closest('form').querySelector('[data-form-message]').innerHTML = '';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'GPA could not be calculated.';
      event.target.closest('form').querySelector('[data-form-message]').innerHTML = `<p class="form-error" role="alert">${escapeHtml(message)}</p>`;
    }
  }
});

app.addEventListener('change', (event) => {
  if (event.target.name === 'moduleWeek' || event.target.name === 'moduleEstimatedMinutes') {
    updateCourseModuleIndicators();
  }
});

app.addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-form]');
  if (!form) return;
  event.preventDefault();
  const submitButton = form.querySelector('button[type="submit"]');
  const originalLabel = submitButton?.textContent;
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.classList.add('is-submitting');
    submitButton.textContent = 'Please wait…';
  }
  try {
    const handler = {
      login: handleLogin,
      signup: handleSignup,
      'password-reset-request': handlePasswordResetRequest,
      'password-update': handlePasswordUpdate,
      'claim-admission-number': handleClaimAdmissionNumber,
      'admin-update-profile': handleAdminUpdateProfile,
      'community-post': createCommunityPost,
      'community-comment': createCommunityComment,
      'create-service-item': createServiceItem,
      'save-timetable-entry': saveTimetableEntry,
      'calculate-gpa': (form) => calculateGpa(form),
      'save-leaderboard-preference': saveLeaderboardPreference,
      'save-resource': handleSaveResource,
      'broadcast-notification': broadcastNotification,
      'save-cbt-assessment': saveCbtAssessmentDraft,
      'generate-cbt-draft': generateCbtDraft,
      'submit-cbt-attempt': submitCbtAttempt,
      'provision-student': handleProvisionStudent,
      'promote-student-cohort': handlePromoteStudentCohort,
      'invite-super-admin': (form) => handlePortalInvitation(form, 'super-admin'),
      'invite-academy-learner': (form) => handlePortalInvitation(form, 'academy-external'),
      'assign-role': handleAssignRole,
      'grant-admin-permission': grantAdminPermission,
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
  } finally {
    if (submitButton?.isConnected) {
      submitButton.disabled = false;
      submitButton.classList.remove('is-submitting');
      submitButton.textContent = originalLabel;
    }
  }
});

app.addEventListener('pointermove', (event) => {
  const card = document.querySelector('.auth-card');
  if (!card || event.pointerType === 'touch' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const bounds = card.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;
  const rotateY = (x - 0.5) * 5;
  const rotateX = (0.5 - y) * 5;
  card.style.setProperty('--tilt-x', `${rotateX.toFixed(2)}deg`);
  card.style.setProperty('--tilt-y', `${rotateY.toFixed(2)}deg`);
  card.style.setProperty('--glow-x', `${(x * 100).toFixed(1)}%`);
  card.style.setProperty('--glow-y', `${(y * 100).toFixed(1)}%`);
});

app.addEventListener('pointerleave', (event) => {
  if (event.target !== app) return;
  const card = document.querySelector('.auth-card');
  card?.style.removeProperty('--tilt-x');
  card?.style.removeProperty('--tilt-y');
  card?.style.removeProperty('--glow-x');
  card?.style.removeProperty('--glow-y');
});

function initHomepage4DEffects() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Group cards by their nearest [data-four-d="true"] section ancestor for pointer tracking
  const sections = document.querySelectorAll('[data-four-d="true"]');

  sections.forEach(section => {
    const intensity = parseFloat(section.dataset.intensity || '5');
    const cards = section.querySelectorAll('[data-four-d-card="true"]');
    let sectionBounds = null;

    section.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') return;
      if (!sectionBounds) sectionBounds = section.getBoundingClientRect();

      const x = (e.clientX - sectionBounds.left) / sectionBounds.width;
      const y = (e.clientY - sectionBounds.top) / sectionBounds.height;

      cards.forEach((card, i) => {
        const offset = (i - cards.length / 2) * 0.5;
        const rotateY = ((x - 0.5) + offset) * intensity * 0.5;
        const rotateX = (0.5 - y) * intensity * 0.5;
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(0)`;
        card.style.transition = 'transform 100ms ease-out';
      });
    });

    section.addEventListener('pointerleave', () => {
      cards.forEach(card => {
        card.style.transform = '';
        card.style.transition = 'transform 300ms ease-out';
      });
      sectionBounds = null;
    });
  });

  // Also apply global hover 4D lift to any [data-four-d-card="true"] not inside a section
  const allCards = document.querySelectorAll('[data-four-d-card="true"]');
  allCards.forEach(card => {
    if (!card.closest('[data-four-d="true"]')) {
      card.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch') return;
        const rect = card.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;
        const y = (e.clientY - rect.top) / rect.height;
        const rotateY = (x - 0.5) * 10;
        const rotateX = (0.5 - y) * 10;
        card.style.transform = `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(20px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    }
  });

  // Hero float animation - read from data-animation attribute on hero section
  const heroSection = document.querySelector('.hero[data-animation="float"]');
  if (heroSection) {
    const hero = heroSection.querySelector('.hero-content');
    if (hero) {
      let t = 0;
      const animate = () => {
        t += 0.01;
        const y = Math.sin(t) * 8;
        hero.style.transform = `translateY(${y}px)`;
        requestAnimationFrame(animate);
      };
      animate();
    }
  }

  // Particle background
  const particleCanvas = document.querySelector('.hero-particles-canvas');
  if (particleCanvas) {
    const ctx = particleCanvas.getContext('2d');
    const particles = [];
    const particleCount = 50;

    function resize() {
      particleCanvas.width = particleCanvas.offsetWidth;
      particleCanvas.height = particleCanvas.offsetHeight;
    }
    resize();
    window.addEventListener('resize', resize);

    for (let i = 0; i < particleCount; i++) {
      particles.push({
        x: Math.random() * particleCanvas.width,
        y: Math.random() * particleCanvas.height,
        vx: (Math.random() - 0.5) * 0.5,
        vy: (Math.random() - 0.5) * 0.5,
        size: Math.random() * 2 + 1,
        opacity: Math.random() * 0.5 + 0.1,
      });
    }

    function animateParticles() {
      ctx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
      particles.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0) p.x = particleCanvas.width;
        if (p.x > particleCanvas.width) p.x = 0;
        if (p.y < 0) p.y = particleCanvas.height;
        if (p.y > particleCanvas.height) p.y = 0;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(226, 199, 124, ${p.opacity})`;
        ctx.fill();
      });
      requestAnimationFrame(animateParticles);
    }
    animateParticles();
  }
}

window.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  document.querySelector('#portal-sidebar')?.classList.remove('is-open');
  document.querySelector('.sidebar-scrim')?.classList.remove('is-open');
  document.querySelector('.menu-toggle')?.setAttribute('aria-expanded', 'false');
});

window.addEventListener('popstate', () => void render());
void initializeBackend();
void render();
