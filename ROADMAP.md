# NACOS UDUS Digital Campus — Roadmap

This document lists features that are planned but not yet implemented. They remain out of the active student navigation and out of the active Super Admin menu toggles until a secure backend, authorization workflow, and user interface are built and reviewed. Showing a menu never activates a missing backend.

## Not yet implemented

| Feature | Group | Planned behavior | Blocking work |
|---|---|---|---|
| Certificates | Learning | View and verify department-approved course completion certificates. | Certificate issuance, verification and secure storage backend. |
| Portfolio | Growth | Showcase projects, skills, approved certificates and external links. | Portfolio item model, moderation and public profiles. |
| Mentorship | Growth | Opt in to mentor discovery, requests and safeguarding workflows. | Mentor matching, safeguarding and messaging backend. |
| Project Collaboration | Growth | Find teammates and coordinate project tasks and milestones. | Team and task management backend. |
| Alumni Network | Growth | Connect with alumni who choose to share their professional profiles. | Alumni profiles, opt-in directory and privacy controls. |
| Cybersecurity Awareness | Growth | Practice safe account, privacy, phishing and device-security habits. | Awareness curriculum and progress tracking. |
| Executive Tasks | Governance | Manage assigned responsibilities, due dates and meeting actions. | Task assignment, due dates and completion tracking. |
| Meetings & Minutes | Governance | Prepare agendas and track decisions, action owners and deadlines. | Meeting records and minutes backend. |
| Student Records | People & Access | Manage verified student identity and academic records with audit history. | Official student record integration and controls. |
| Portal Analytics | People & Access | Review privacy-aware aggregates from verified platform records. | Aggregation queries and privacy review. |
| Portal Settings | People & Access | Configure approved academic sessions, levels and portal preferences. | Session/level configuration backend. |
| NACOS Study Assistant | Learning | Get guidance from approved learning resources without exposing private student data. | AI/retrieval guidance and privacy boundaries. |
| Class Attendance | Community | Record and review class attendance. | Attendance model, lecturer authorization and reports. |
| Polls | Community | Create and respond to class or association polls. | Poll model, voting and result release. |
| Finance | Community | Track dues, fees and payment verification. | Payment integration and financial controls (not implemented; no in-app payments). |
| Welfare | Community | Handle student support requests and welfare announcements. | Welfare case management and authorization. |

## Navigation policy

Features with `status: 'planned'` in `js/data/portal.js` are intentionally hidden from the active portal navigation and from Super Admin menu toggles. They appear only in this roadmap. When a feature is implemented, its migration, backend authorization, RLS policies, UI and tests must be added before its status is changed to `available`.

## Currently active features

The following features are implemented and active in the portal (subject to role and menu visibility controls):

- NACOS Academy, Resource Centre, Computer-Based Tests, Notifications, Student Forum, Leaderboards, Competitions & Hackathons, Campus Calendar, Careers & Opportunities, Smart Timetable, Academic Forecast, Lost & Found, Complaints & Support, Student Marketplace, NACOS Archive, Class Group Links
- Academy Management: Academy Applications, Academy Course Studio, Academy Learner Invitations
- People & Access: Provision a Student, October Class Promotions, User & Role Management, Executive Positions, Class Representatives, Homepage Editor, Tool Access & Permissions, Audit & Security Logs, Portal Menu Visibility
- Public: About, Departments, Events, Announcements, Resources, Leadership (Executive Directory), Contact

## Notes

- Class attendance, polls, finance and welfare are not part of the current portal scope and are intentionally absent from active menus.
- The provisional Membership Card view has been removed. Student identity is now established through the official student roster and 7-day pending verification workflow (see `supabase/migrations/20261204040000_student_verification_and_governance.sql`).
- All 16 NACOS Executive Council offices remain seeded and publicly viewable in the Executive Directory.
