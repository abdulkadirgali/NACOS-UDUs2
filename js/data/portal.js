export const PORTAL_ROLES = [
    'Super Admin',
    'NACOS Executive',
    'Student',
    'Class Representative',
    'Software Director',
    'Assistant Software Director',
];
export function isPortalFeatureVisible(feature, visibility = new Map()) {
    return visibility.has(feature.slug)
        ? visibility.get(feature.slug) === true
        : feature.status === 'available';
}

const everyone = [...PORTAL_ROLES];
const students = ['Student'];
const admins = ['Super Admin'];
const executives = ['Super Admin', 'NACOS Executive'];
const academyAdmins = ['Super Admin', 'Software Director', 'Assistant Software Director'];
export const PORTAL_FEATURES = [
    { slug: 'academy', title: 'NACOS Academy', group: 'Learning', description: 'Structured technology courses, practice labs, checkpoints and course progress.', roles: [...students, ...academyAdmins], status: 'available' },
    { slug: 'resources', title: 'Resource Centre', group: 'Learning', description: 'Find approved lecture notes, tutorials, practicals and past questions.', roles: everyone, status: 'available' },
    { slug: 'cbt', title: 'Computer-Based Tests', group: 'Learning', description: 'Practice and formal assessments with timed attempts and protected answer release.', roles: everyone, status: 'available' },
    { slug: 'certificates', title: 'Certificates', group: 'Learning', description: 'View and verify department-approved course completion certificates.', roles: [...students, ...academyAdmins], status: 'planned' },
    { slug: 'notifications', title: 'Notifications', group: 'Community', description: 'Private updates, reminders and unread messages.', roles: everyone, status: 'available' },
    { slug: 'forum', title: 'Student Forum', group: 'Community', description: 'Discuss computing topics in student spaces with administrator moderation.', roles: everyone, status: 'available' },
    { slug: 'leaderboard', title: 'Leaderboards', group: 'Community', description: 'Opt-in rankings based on completed Academy lessons.', roles: everyone, status: 'available' },
    { slug: 'competitions', title: 'Competitions & Hackathons', group: 'Community', description: 'Discover approved events and register before they begin.', roles: everyone, status: 'available' },
    { slug: 'calendar', title: 'Campus Calendar', group: 'Community', description: 'See published academic dates, workshops, exams and association events.', roles: everyone, status: 'available' },
    { slug: 'careers', title: 'Careers & Opportunities', group: 'Community', description: 'Browse internships, scholarships and entry-level opportunities published by NACOS administrators.', roles: everyone, status: 'available' },
    { slug: 'timetable', title: 'Smart Timetable', group: 'Student Services', description: 'Organize personal course schedules and identify time or venue conflicts.', roles: everyone, status: 'available' },
    { slug: 'academic-forecast', title: 'Academic Forecast', group: 'Student Services', description: 'Estimate GPA from learner-entered values without changing official academic records.', roles: students, status: 'available' },
    { slug: 'membership', title: 'Membership Card', group: 'Student Services', description: 'View a provisional portal profile; it is not an official NACOS or university ID.', roles: students, status: 'available' },
    { slug: 'lost-found', title: 'Lost & Found', group: 'Student Services', description: 'Report or claim items through an administrator-reviewed, privacy-aware process.', roles: everyone, status: 'available' },
    { slug: 'complaints', title: 'Complaints & Support', group: 'Student Services', description: 'Submit a private concern and track its review status.', roles: everyone, status: 'available' },
    { slug: 'marketplace', title: 'Student Marketplace', group: 'Student Services', description: 'Browse administrator-reviewed student listings. No payment processing is available.', roles: everyone, status: 'available' },
    { slug: 'portfolio', title: 'Student Portfolio', group: 'Growth', description: 'Showcase projects, skills, approved certificates and external links.', roles: students, status: 'planned' },
    { slug: 'mentorship', title: 'Mentorship', group: 'Growth', description: 'Opt in to mentor discovery, requests and safeguarding workflows.', roles: everyone, status: 'planned' },
    { slug: 'collaboration', title: 'Project Collaboration', group: 'Growth', description: 'Find teammates and coordinate project tasks and milestones.', roles: everyone, status: 'planned' },
    { slug: 'alumni', title: 'Alumni Network', group: 'Growth', description: 'Connect with alumni who choose to share their professional profiles.', roles: everyone, status: 'planned' },
    { slug: 'cyber-awareness', title: 'Cybersecurity Awareness', group: 'Growth', description: 'Practice safe account, privacy, phishing and device-security habits.', roles: everyone, status: 'planned' },
    { slug: 'executive-tasks', title: 'Executive Tasks', group: 'Governance', description: 'Manage assigned responsibilities, due dates and meeting actions.', roles: executives, status: 'planned' },
    { slug: 'meetings', title: 'Meetings & Minutes', group: 'Governance', description: 'Prepare agendas and track decisions, action owners and deadlines.', roles: executives, status: 'planned' },
    { slug: 'archive', title: 'NACOS Archive', group: 'Governance', description: 'Search approved association documents and historical records.', roles: everyone, status: 'available' },
    { slug: 'class-groups', title: 'Class Group Links', group: 'Governance', description: 'Find the verified group link for your department, level and academic session.', roles: everyone, status: 'available' },
    { slug: 'academy-admin', title: 'Academy Applications', group: 'Academy Management', description: 'Review Academy applications and record learner approval decisions.', roles: academyAdmins, status: 'available', permission: 'academy.enrollments.review' },
    { slug: 'academy-course-builder', title: 'Academy Course Studio', group: 'Academy Management', description: 'Create three-week Academy courses with 21-30 modules, 7-10 per week, 21-30 study hours, practical labs, and weekly 70% checkpoints.', roles: academyAdmins, status: 'available', permission: 'academy.courses.manage' },
    { slug: 'academy-invitations', title: 'Academy Learner Invitations', group: 'Academy Management', description: 'Invite external learners to NACOS Academy without creating student admission records.', roles: ['Super Admin', 'NACOS Executive', 'Software Director', 'Assistant Software Director'], status: 'available', permission: 'invite_academy_learners' },
    { slug: 'student-provisioning', title: 'Provision a Student', group: 'People & Access', description: 'Activate a verified invitation, generate an admission number and assign the Student role.', roles: admins, status: 'available' },
    { slug: 'student-promotions', title: 'October Class Promotions', group: 'People & Access', description: 'Review and promote verified student cohorts after the September academic-year close.', roles: admins, status: 'available', permission: 'students.promote' },
    { slug: 'user-management', title: 'User & Role Management', group: 'People & Access', description: 'Review accounts, assign portal roles and control account access.', roles: admins, status: 'available' },
    { slug: 'executive-positions', title: 'Executive Positions', group: 'Campus Operations', description: 'Create or remove NACOS UDUS executive offices and publish the leadership directory.', roles: admins, status: 'available' },
    { slug: 'class-representatives', title: 'Class Representatives', group: 'Campus Operations', description: 'Appoint verified student representatives for a department, level and session.', roles: ['Super Admin', 'NACOS Executive'], status: 'available', permission: 'appoint_class_reps' },
    { slug: 'student-records', title: 'Student Records', group: 'People & Access', description: 'Manage verified student identity and academic records with audit history.', roles: admins, status: 'planned' },
    { slug: 'content-management', title: 'Homepage Editor', group: 'Campus Operations', description: 'Update the public homepage through a managed form without editing code.', roles: [...admins, ...executives, 'Software Director', 'Assistant Software Director'], status: 'available', permission: 'manage_homepage' },
    { slug: 'roles-permissions', title: 'Tool Access & Permissions', group: 'People & Access', description: 'Assign specific administrative tools to trusted accounts and review access changes.', roles: admins, status: 'available' },
    { slug: 'audit-logs', title: 'Audit & Security Logs', group: 'People & Access', description: 'Review authorized administrative and security events.', roles: admins, status: 'available' },
    { slug: 'portal-menu-settings', title: 'Portal Menu Visibility', group: 'People & Access', description: 'Show or hide portal menus for every account without changing service permissions.', roles: admins, status: 'available' },
    { slug: 'analytics', title: 'Portal Analytics', group: 'People & Access', description: 'Review privacy-aware aggregates from verified platform records.', roles: admins, status: 'planned' },
    { slug: 'settings', title: 'Portal Settings', group: 'People & Access', description: 'Configure approved academic sessions, levels and portal preferences.', roles: admins, status: 'planned' },
    { slug: 'ai-assistant', title: 'NACOS Study Assistant', group: 'Learning', description: 'Get guidance from approved learning resources without exposing private student data.', roles: students, status: 'planned' },
];
