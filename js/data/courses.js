import { module1 } from './modules/module1.js';
import { module2 } from './modules/module2.js';
import { module3 } from './modules/module3.js';
import { module4 } from './modules/module4.js';
import { module5 } from './modules/module5.js';
import { module6 } from './modules/module6.js';
export const ACADEMY_WEEKS = [
    { week: 1, title: 'Foundations & Core Mechanics' },
    { week: 2, title: 'Applied Engineering & Intermediate Systems' },
    { week: 3, title: 'Production Architecture, Security & Capstone Project' },
];
const COURSE_DEFINITIONS = [
    { slug: 'python-foundations', code: 'CSC-PY101', title: 'Python Basics & Campus Logic', department: 'Computer Science', description: 'Start from zero with friendly Python lessons for Android Pydroid 3 and laptop VS Code users. Practise with familiar UDUS campus examples.', level: 'Beginner', category: 'Computer Science', duration: '6 Weeks', physicalPracticalSessions: 2, physicalDeliverables: ['report_card.py', 'nacos_id_generator.py', 'matric_validator.py', 'mammy_market_bill_splitter.py', 'tech_night_ticket_calc.py', 'caesar_cipher.py', 'sokoto_weather_planner.py', 'bookshop_discount.py', 'fresher_rpg_character.py'], workshops: ['Report Card', 'NACOS ID Generator', 'Matric Validator', 'Mammy Market Bill Splitter', 'Tech Night Ticket Calculator', 'Caesar Cipher'], practiceDrills: 5, gradedLabs: ['Sokoto Weather Planner', 'Bookshop Discount Function', 'UDUS Fresher RPG Character Generator'], topics: ['Digital setup and keyboard primer', 'Variables and values', 'Strings, integers, floats and booleans', 'input() and safe casting', 'Strings and f-strings', 'Campus maths, //, %, and PEMDAS', 'if, elif and else', 'Writing functions with def', 'Parameters and return values', 'Variable scope and LEGB', 'Self-debugging with error messages'] },
    { slug: 'python-applied', code: 'CSC-PY102', title: 'Data Structures & Defensive Coding', department: 'Computer Science', description: 'Organize information with Python collections, build reliable loops, and handle mistakes safely.', level: 'Lower Intermediate', category: 'Computer Science', duration: '4 Weeks', physicalPracticalSessions: 2, physicalDeliverables: ['ussd_menu_simulator.py', 'course_registration_validator.py', 'matric_deduplicator.py', 'nacos_portal_user_config_manager.py'], projects: ['Certification Project 1: NACOS Portal User Configuration Manager'], topics: ['Lists and safe updates', 'Tuples for fixed records', 'for loops and range()', 'while loops and exit conditions', 'USSD Menu Simulator', 'Course Registration Validator', 'Dictionaries and .get()', 'Sets and matric-number deduplication', 'try/except error handling'] },
    { slug: 'python-mastery', code: 'CSC-PY103', title: 'Object-Oriented Programming (OOP)', department: 'Computer Science', description: 'Model campus problems with classes, objects, and the core ideas of object-oriented programming.', level: 'Intermediate', category: 'Computer Science', duration: '3 Weeks', physicalPracticalSessions: 3, physicalDeliverables: ['hostel_pocket_money_budget.py', 'campus_land_polygon_area.py'], projects: ['Certification Project 2: Student Hostel & Pocket-Money Budget App', 'Certification Project 3: Campus Land & Polygon Area Calculator'], topics: ['Classes and objects', '__init__ and self', 'Dunder methods', 'Encapsulation', 'Inheritance', 'Polymorphism', 'Abstraction'] },
    { slug: 'data-structures-algorithms', code: 'CSC-PY104', title: 'Computer Science, Data Structures & Algorithms', department: 'Computer Science', description: 'Prepare for CSC exams by learning how common data structures and algorithms work, when they fit, and how to explain their cost.', level: 'Advanced / CSC Exam Prep', category: 'Computer Science', duration: '4 Weeks', physicalPracticalSessions: 3, physicalDeliverables: ['student_matric_hash_table.py', 'tower_of_hanoi.py', 'udus_permsite_route_finder.py'], projects: ['Certification Project 4: Custom Hash Table for Student Matric Numbers', 'Certification Project 5: Tower of Hanoi Recursive Solver', 'UDUS Perm Site Shortest Route Finder (BFS)'], topics: ['Big-O time and space complexity', 'Stacks and LIFO', 'Queues and FIFO', 'Linked lists', 'Hash tables', 'Recursion', 'Tower of Hanoi', 'Linear and binary search', 'Sorting algorithms', 'Breadth-first search and Perm Site routes'] },
    { slug: 'advanced-algorithms', code: 'CS-DSA-301', title: 'Advanced Algorithms & Problem Solving', department: 'Computer Science', description: 'Apply dynamic programming, greedy methods, graph algorithms, and advanced optimization.', level: 'Master', category: 'Computer Science' },
    { slug: 'databases-sql', code: 'CS-DB-101', title: 'Database Systems & SQL', department: 'Computer Science', description: 'Learn relational modeling, SQL queries, joins, transactions, indexing, and database security.', level: 'Beginner', category: 'Computer Science' },
    { slug: 'ai-ml-foundations', code: 'CS-AI-201', title: 'Artificial Intelligence & Machine Learning Foundations', department: 'Computer Science', description: 'Study data preparation, supervised learning, evaluation, neural networks, and responsible AI.', level: 'Intermediate', category: 'Computer Science' },
    { slug: 'linux-git', code: 'SE-LG-101', title: 'Linux, Git & Developer Tools', department: 'Software Engineering', description: 'Build a practical workflow using Linux commands, shell scripts, Git, VS Code, and package managers.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'web-development', code: 'SE-WEB-101', title: 'Web Development Foundations', department: 'Software Engineering', description: 'Create accessible websites with HTML, CSS, JavaScript, responsive layouts, and browser APIs.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'frontend-engineering', code: 'SE-FE-201', title: 'Frontend Engineering', department: 'Software Engineering', description: 'Build component-based applications with modern frameworks, state, routing, testing, and accessibility.', level: 'Intermediate', category: 'Software Engineering' },
    { slug: 'backend-api', code: 'SE-BE-201', title: 'Backend Systems & API Development', department: 'Software Engineering', description: 'Design REST APIs, authentication, validation, databases, caching, queues, and deployable services.', level: 'Intermediate', category: 'Software Engineering' },
    { slug: 'devops-cloud', code: 'SE-DO-301', title: 'DevOps, Cloud & Platform Engineering', department: 'Software Engineering', description: 'Automate builds, containers, infrastructure, monitoring, CI/CD, and resilient cloud deployments.', level: 'Master', category: 'Software Engineering' },
    { slug: 'software-architecture', code: 'SE-SA-301', title: 'Software Architecture & Design', department: 'Software Engineering', description: 'Apply design patterns, architecture styles, domain modeling, quality attributes, and trade-off analysis.', level: 'Master', category: 'Software Engineering' },
    { slug: 'networking-foundations', code: 'CY-NW-101', title: 'Computer Networking Fundamentals', department: 'Cybersecurity', description: 'Learn network models, IP addressing, subnetting, routing, switching, DNS, DHCP, and Wi-Fi.', level: 'Beginner', category: 'Cybersecurity' },
    { slug: 'cybersecurity-foundations', code: 'CY-SC-101', title: 'Cybersecurity Foundations', department: 'Cybersecurity', description: 'Understand threats, cryptography, identity, malware, incident response, and defensive controls.', level: 'Beginner', category: 'Cybersecurity' },
    { slug: 'network-defense', code: 'CY-ND-201', title: 'Network Security & Defense', department: 'Cybersecurity', description: 'Configure firewalls, VPNs, intrusion detection, segmentation, traffic analysis, and secure protocols.', level: 'Intermediate', category: 'Cybersecurity' },
    { slug: 'ethical-hacking', code: 'CY-EH-301', title: 'Ethical Hacking & Penetration Testing', department: 'Cybersecurity', description: 'Practice authorized reconnaissance, vulnerability assessment, exploitation, reporting, and remediation.', level: 'Master', category: 'Cybersecurity' },
    { slug: 'cryptography-digital-forensics', code: 'CY-CF-301', title: 'Cryptography & Digital Forensics', department: 'Cybersecurity', description: 'Study secure protocols, cryptographic analysis, evidence handling, memory forensics, and incident investigations.', level: 'Master', category: 'Cybersecurity' },
    { slug: 'c-programming', code: 'CS-C-101', title: 'C Programming and Computer Systems', department: 'Computer Science', description: 'Learn structured C programming, memory, pointers, data structures, compilation, and systems projects.', level: 'Beginner', category: 'Computer Science' },
    { slug: 'java-programming', code: 'CS-JAVA-101', title: 'Java Programming Foundations', department: 'Computer Science', description: 'Build Java fluency from syntax and object-oriented programming through collections, testing, and applications.', level: 'Beginner', category: 'Computer Science' },
    { slug: 'java-enterprise', code: 'CS-JAVA-201', title: 'Intermediate Java and Enterprise Applications', department: 'Computer Science', description: 'Develop maintainable Java services with advanced language features, databases, APIs, testing, and deployment.', level: 'Intermediate', category: 'Computer Science' },
    { slug: 'javascript-foundations', code: 'SE-JS-101', title: 'JavaScript Programming Foundations', department: 'Software Engineering', description: 'Learn modern JavaScript, the browser, asynchronous code, modules, testing, and practical web applications.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'typescript-engineering', code: 'SE-TS-201', title: 'TypeScript Application Engineering', department: 'Software Engineering', description: 'Design type-safe applications with TypeScript, APIs, architecture, testing, and maintainable delivery.', level: 'Intermediate', category: 'Software Engineering' },
    { slug: 'mobile-development', code: 'SE-MOB-201', title: 'Cross-Platform Mobile Application Development', department: 'Software Engineering', description: 'Design, build, test, and release accessible mobile apps with navigation, state, APIs, and device capabilities.', level: 'Intermediate', category: 'Software Engineering' },
    { slug: 'software-testing', code: 'SE-QA-101', title: 'Software Testing and Quality Engineering', department: 'Software Engineering', description: 'Practice test design, manual and automated testing, API and UI checks, defect reporting, and CI quality gates.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'ui-ux-design', code: 'SE-UX-101', title: 'UI/UX Design for Digital Products', department: 'Software Engineering', description: 'Research user needs and create accessible, testable interfaces through wireframes, prototypes, and usability evaluation.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'data-analytics', code: 'CS-DA-101', title: 'Data Analytics and Visualization', department: 'Computer Science', description: 'Collect, clean, analyze, and visualize data; communicate findings with reproducible and responsible workflows.', level: 'Beginner', category: 'Computer Science' },
    { slug: 'cloud-foundations', code: 'SE-CL-101', title: 'Cloud Computing Foundations', department: 'Software Engineering', description: 'Learn cloud service models, networking, identity, compute, storage, reliability, cost, and secure deployments.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'it-systems-administration', code: 'SE-IT-101', title: 'IT Support and Systems Administration', department: 'Software Engineering', description: 'Develop help-desk, operating system, identity, endpoint, networking, backup, and service-management skills.', level: 'Beginner', category: 'Software Engineering' },
    { slug: 'iot-embedded', code: 'CS-IOT-201', title: 'IoT and Embedded Systems', department: 'Computer Science', description: 'Connect sensors, microcontrollers, firmware, networking, and cloud services using safe, testable designs.', level: 'Intermediate', category: 'Computer Science' },
    { slug: 'security-governance', code: 'CY-GRC-201', title: 'Security Governance, Risk and Compliance', department: 'Cybersecurity', description: 'Assess risk, develop security policies, manage controls, and prepare evidence for responsible audits.', level: 'Intermediate', category: 'Cybersecurity' },
];
const STAGES = {
    Beginner: ['Foundations', 'Core Practice', 'Capstone Project'],
    Intermediate: ['Core Systems', 'Production Patterns', 'Applied Project'],
    Master: ['Advanced Theory', 'Complex Systems', 'Mastery Challenge'],
};
function createCourseLesson(course, stageIndex) {
    const stage = STAGES[course.level][stageIndex];
    const stageNumber = stageIndex + 1;
    const sections = [
        {
            heading: `${stageIndex + 1}.1 ${course.title}: Core Concepts`,
            paragraphs: [
                `This ${course.level.toLowerCase()} module introduces the essential concepts of ${course.title} in a practical, step-by-step way. Start by defining the problem, identifying constraints, and separating required knowledge from implementation detail.`,
                `In ${stage}, reliable learning depends on understanding vocabulary, mental models, and how components interact. Reproduce each example, explain it in your own words, and verify the result before changing it.`,
            ],
            code: `# ${course.title} - ${stage}\n# Break the problem into small, testable steps\nproblem = "define a clear goal"\nconstraints = ["accuracy", "security", "maintainability"]\nprint(problem)\nprint(constraints)`,
        },
        {
            heading: `${stageIndex + 1}.2 Workflow and Practical Example`,
            paragraphs: [
                `Apply the core model to a realistic ${course.department} problem. Document assumptions, choose appropriate tools, implement a first version, and test it against normal and edge cases.`,
                `Use measurement and review rather than guesswork. Keep a short engineering log describing what changed, why it changed, and how the result was verified.`,
            ],
            code: `def solve(goal):\n    plan = [\n        "understand requirements",\n        "design a small solution",\n        "implement and test",\n        "document and review"\n    ]\n    return goal, plan\n\nprint(solve("${stage.toLowerCase()} practice"))`,
        },
        {
            heading: `${stageIndex + 1}.3 Validation and Engineering Discipline`,
            paragraphs: [
                `A solution is not complete until it is tested, explained, and maintainable. Add validation for invalid input, verify success and failure behavior, and consider performance, privacy, security, and accessibility.`,
                `For master-level work, compare alternatives and record trade-offs. For beginner and intermediate work, first master one clear approach before expanding to more complex designs.`,
            ],
        },
    ];
    const quiz = [
        {
            question: `What is the best first step in a ${course.title} exercise?`,
            options: ['Copy a final solution', 'Define the goal and constraints', 'Skip testing', 'Choose a tool without requirements'],
            correctIndex: 1,
            explanation: 'Clear requirements and constraints give you a reliable direction and prevent unnecessary implementation work.',
        },
        {
            question: 'Why should you test edge cases?',
            options: ['To make code longer', 'To confirm behavior outside normal inputs', 'Only when a teacher requests it', 'To remove all documentation'],
            correctIndex: 1,
            explanation: 'Edge-case tests reveal assumptions and failures that ordinary examples may not expose.',
        },
        {
            question: 'Which practice makes a completed solution more maintainable?',
            options: ['No comments or names', 'Documenting decisions and verification', 'Removing tests', 'Using only one very long function'],
            correctIndex: 1,
            explanation: 'Clear structure, documentation, and tests help other engineers understand and safely change the system.',
        },
    ];
    return {
        slug: `${course.slug}-${stageIndex + 1}-${stage.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        trackSlug: course.slug,
        module: `Module ${stageIndex + 1}: ${stage}`,
        title: `${stageIndex + 1}. ${course.title}: ${stage}`,
        duration: course.level === 'Master' ? '45 mins' : '35 mins',
        xp: course.level === 'Master' ? 180 : course.level === 'Intermediate' ? 140 : 100,
        cohortDate: `${course.level} • ${stage}`,
        objectives: [
            `Explain the central concepts used in ${course.title}.`,
            `Apply a practical workflow to build a verifiable ${stage.toLowerCase()} solution.`,
            'Test normal and edge cases and document assumptions.',
            'Evaluate security, correctness, and maintainability.',
        ],
        sections,
        labTask: `Create a project named ${course.slug.replace(/-/g, '_')}_${stageIndex + 1}. Document the problem, constraints, and expected behavior for ${course.title}. Build one focused solution for ${stage.toLowerCase()}, add at least three validation cases, and write a short reflection explaining a trade-off and an improvement you would make.`,
        summaryParagraphs: [
            `This ${stage} module in ${course.title} turns foundational theory into an engineering process. Begin with an explicit goal, translate it into a model, and implement the smallest solution that demonstrates the concept. This approach makes it easier to diagnose mistakes and protects against hidden assumptions.`,
            `Practical work in ${course.department} should include reproducible steps and measurable outcomes. Define inputs and outputs, validate ordinary cases, and add edge cases that challenge the design. Where relevant, record performance data and consider security boundaries so the solution remains useful beyond a classroom example.`,
            `The final stage of engineering discipline is communication. Preserve clear names, a short README or project note, and tests or evidence that explain your decisions. These practices prepare the result for peer review and create a reliable foundation for later modules.`,
        ],
        quiz,
    };
}
export const TRACKS = [
    ...COURSE_DEFINITIONS.map((course) => ({
        slug: course.slug,
        department: course.department,
        code: course.code,
        title: course.title,
        description: course.description,
        level: course.level,
        category: course.category,
        duration: course.duration || '4 Weeks',
        physicalPracticalSessions: course.physicalPracticalSessions || 2,
        physicalDeliverables: course.physicalDeliverables || [],
        workshops: course.workshops || [],
        practiceDrills: course.practiceDrills || 0,
        gradedLabs: course.gradedLabs || [],
        projects: course.projects || [],
        topics: course.topics || [],
    })),
];
const COURSE_CURRICULA = {
    'python-foundations': [
        'Digital Setup and Keyboard Primer', 'Python on Android Pydroid 3 and Laptop VS Code', 'Variables and Values',
        'Strings, Integers, Floats and Booleans', 'input() and Safe Casting', 'Strings and f-Strings',
        'Campus Maths: //, %, and PEMDAS', 'if, elif and else', 'Functions with def and Parameters',
        'return Values', 'Variable Scope and LEGB', 'Self-Debugging: Read the Error First',
        'Practice Drills 1 and 2', 'Practice Drills 3 to 5', 'Report Card and NACOS ID Generator Workshops',
        'Matric Validator and Mammy Market Bill Splitter Workshops', 'Tech Night Ticket Calculator Workshop',
        'Caesar Cipher Workshop', 'Sokoto Weather Planner Graded Lab', 'Bookshop Discount Function Graded Lab',
        'UDUS Fresher RPG Character Generator Graded Lab', 'Testing and Improving Your Programs',
        'Python Portfolio and Practical Preparation', 'Python Basics Course Review'
    ],
    'python-applied': [
        'Lists: Create, Read and Update', 'List Indexes and Safe Bounds', 'Tuples for Fixed Data',
        'for Loops and range()', 'while Loops and Safe Exit Conditions', 'USSD Menu Simulator',
        'Course Registration Validator', 'Dictionaries: Keys and Values', 'Use .get() for Missing Keys',
        'Sets and Unique Values', 'Matric Number Deduplicator', 'Choosing a Collection',
        'try and except: Handle Expected Errors', 'Validate User Input Before Processing',
        'Defensive Coding Review', 'Configuration Data and Defaults', 'NACOS Portal User Configuration Manager: Plan',
        'Project: Read and Validate User Settings', 'Project: Update Configuration Safely', 'Project: Handle Missing Data',
        'Project: Test Valid and Invalid Inputs', 'Project: Review Errors and Edge Cases',
        'Certification Project 1: NACOS Portal User Configuration Manager', 'Portfolio Review and Practical Preparation'
    ],
    'python-mastery': [
        'Objects and Classes', 'Create Objects from a Class', '__init__ and self',
        'Instance Attributes and Methods', 'Readable Dunder Methods', 'Encapsulation and Safe Updates',
        'Inheritance for Shared Behavior', 'Polymorphism and Common Interfaces', 'Abstraction and Clear Responsibilities',
        'Model a Student and Hostel Room', 'Model Pocket-Money Budgets', 'Validate Budget Changes',
        'Student Hostel App: Plan the Classes', 'Student Hostel App: Build and Test', 'Student Hostel & Pocket-Money Budget App',
        'Land Measurements and Polygon Basics', 'Representing Points and Sides', 'Calculate Polygon Area',
        'Handle Invalid and Incomplete Measurements', 'Test Triangle and Campus-Land Examples',
        'Campus Land & Polygon Area Calculator', 'OOP Design Review', 'Explain Your Class Model',
        'Portfolio Review and Practical Preparation'
    ],
    'data-structures-algorithms': [
        'Algorithm Thinking and CSC Exam Practice', 'Big-O Time and Space Complexity', 'Stacks: Last In, First Out (LIFO)',
        'Stack Operations and Examples', 'Queues: First In, First Out (FIFO)', 'Queue Operations and Examples',
        'Linked List Nodes and Links', 'Traverse and Update Linked Lists', 'Student Matric Hash Table: Design',
        'Custom Hash Table for Student Matric Numbers', 'Hash Collisions and Safe Lookup', 'Recursion: Base Case and Smaller Step',
        'Trace Recursive Calls by Hand', 'Tower of Hanoi Rules', 'Tower of Hanoi Recursive Solver',
        'Linear Search and Its Cost', 'Binary Search on Sorted Data', 'Choose Linear or Binary Search',
        'Sorting: Compare and Swap', 'Common Sorting Approaches', 'Graphs and Campus Maps',
        'Breadth-First Search (BFS)', 'UDUS Perm Site Shortest Route Finder (BFS)', 'CSC Exam Review and Complexity Practice'
    ],
    'advanced-algorithms': [
        'Advanced Complexity', 'Divide and Conquer', 'Advanced Dynamic Programming', 'State Compression',
        'Advanced Graph Models', 'Shortest Paths', 'Minimum Spanning Trees', 'Network Flow',
        'Matching and Bipartite Graphs', 'String Algorithms', 'Trie and Pattern Matching',
        'Range Queries', 'Segment Trees', 'Fenwick Trees', 'Disjoint Set Systems',
        'Computational Geometry', 'Approximation Algorithms', 'Randomized Algorithms',
        'Parallel Algorithm Design', 'NP-Completeness', 'Online Algorithms', 'Competitive Problem Solving',
        'Advanced Algorithm Capstone', 'Mastery Contest and Review'
    ],
    'databases-sql': [
        'Database Concepts', 'Relational Data Modeling', 'Keys and Constraints', 'SQL Query Basics',
        'Filtering and Sorting', 'Joins', 'Aggregation', 'Subqueries', 'Views',
        'Indexes and Query Plans', 'Transactions', 'Normalization', 'Stored Procedures',
        'Data Integrity', 'Users and Privileges', 'Backup and Restore', 'Database Security',
        'Stored Data Types', 'Migration Strategies', 'NoSQL Comparison', 'Replication',
        'Concurrency and Locking', 'Database Capstone', 'Data Architecture Review'
    ],
    'ai-ml-foundations': [
        'AI and Machine Learning Overview', 'Python for Data Work', 'Data Collection', 'Data Cleaning',
        'Exploratory Data Analysis', 'Feature Engineering', 'Train-Test Splitting', 'Linear Regression',
        'Logistic Regression', 'Decision Trees', 'Clustering', 'Model Evaluation',
        'Overfitting and Regularization', 'Cross-Validation', 'Neural Networks', 'Deep Learning Basics',
        'Computer Vision Introduction', 'Natural Language Processing Introduction', 'Model Deployment',
        'ML Pipelines', 'Bias and Fairness', 'Responsible AI', 'ML Capstone',
        'Model Monitoring and Review'
    ],
    'linux-git': [
        'Linux and Open Source Basics', 'Terminal Navigation', 'Files and Permissions', 'Processes',
        'Package Management', 'Environment Variables', 'Shell Text Tools', 'Pipes and Redirection',
        'Shell Scripting', 'Cron and Automation', 'System Services', 'SSH and Remote Access',
        'Git Installation and Configuration', 'Repository Basics', 'Branching', 'Merging',
        'Merge Conflicts', 'Rebasing', 'Remote Repositories', 'Pull Requests',
        'Git Workflows', 'Docker CLI Basics', 'Linux Troubleshooting', 'Developer Tools Capstone'
    ],
    'web-development': [
        'How the Web Works', 'HTML Document Structure', 'Semantic HTML', 'Forms and Validation',
        'CSS Foundations', 'Box Model and Positioning', 'Flexbox', 'CSS Grid', 'Responsive Design',
        'Media and Accessibility', 'JavaScript Variables and Types', 'JavaScript Functions',
        'DOM Selection and Events', 'Form Interactions', 'Browser Storage', 'Fetch and APIs',
        'Debugging in DevTools', 'Web Performance Basics', 'Progressive Enhancement',
        'Web Security Basics', 'Deployment', 'Testing Web Pages', 'Responsive Portfolio',
        'Web Foundations Capstone'
    ],
    'frontend-engineering': [
        'Frontend Architecture', 'Modern JavaScript', 'TypeScript for Frontend', 'Component Design',
        'State and Props', 'Rendering and Reconciliation', 'Routing', 'Forms and Validation',
        'Data Fetching', 'Caching and Synchronization', 'Global State', 'Styling Systems',
        'Design Systems', 'Accessibility Engineering', 'Browser APIs', 'Performance',
        'Testing Components', 'End-to-End Testing', 'Error Boundaries', 'Internationalization',
        'PWA Fundamentals', 'Deployment and CI', 'Frontend Architecture Project', 'Production Frontend Review'
    ],
    'backend-api': [
        'Backend Architecture', 'HTTP and REST', 'Routing and Controllers', 'Request Validation',
        'Authentication', 'Authorization and Roles', 'Database Integration', 'ORM Fundamentals',
        'Transactions', 'API Versioning', 'Pagination and Filtering', 'Caching',
        'Rate Limiting', 'Background Jobs', 'Message Queues', 'File Uploads',
        'Logging and Tracing', 'API Testing', 'Security Controls', 'Error Handling',
        'Containers for Backends', 'Deployment', 'Backend Capstone', 'Production API Review'
    ],
    'devops-cloud': [
        'DevOps Principles', 'Linux Operations', 'Shell Automation', 'Source Control Pipelines',
        'Continuous Integration', 'Continuous Delivery', 'Containers', 'Container Images',
        'Container Networking', 'Docker Compose', 'Kubernetes Foundations', 'Kubernetes Workloads',
        'Infrastructure as Code', 'Cloud Networking', 'Identity and Access', 'Secrets Management',
        'Observability', 'SLOs and Incident Response', 'Scaling and Reliability', 'Cost Optimization',
        'Security in Pipelines', 'Disaster Recovery', 'Platform Engineering Project', 'Cloud Mastery Review'
    ],
    'software-architecture': [
        'Architecture Fundamentals', 'Requirements and Quality Attributes', 'Architectural Drivers',
        'System Context and Views', 'Monoliths', 'Layered Architecture', 'Hexagonal Architecture',
        'Clean Architecture', 'Microservices', 'Service Boundaries', 'Event-Driven Architecture',
        'Domain-Driven Design', 'Design Patterns', 'Concurrency Architecture', 'API Contracts',
        'Data Architecture', 'Security Architecture', 'Resilience Patterns', 'Scalability',
        'Performance Engineering', 'Architecture Decision Records', 'Migration Planning',
        'Architecture Case Study', 'Senior Architect Review'
    ],
    'networking-foundations': [
        'Networking Fundamentals', 'Network Types and Topologies', 'OSI and TCP/IP Models',
        'Physical and Data Link Layers', 'Ethernet and Switching', 'IP Addressing',
        'Subnetting', 'IPv4 Routing', 'IPv6 Fundamentals', 'ARP and DHCP',
        'DNS', 'Transport Protocols', 'TCP and UDP', 'Network Address Translation',
        'Wireless Networking', 'Network Tools', 'Packet Analysis', 'Network Troubleshooting',
        'Network Services', 'WAN and Internet Access', 'Cloud Networking', 'Network Documentation',
        'Networking Lab', 'Networking Final Assessment'
    ],
    'cybersecurity-foundations': [
        'Cybersecurity Principles', 'Threat Actors and Models', 'Security Policies',
        'Cryptography Basics', 'Hashing and Password Security', 'Identity and Authentication',
        'Authorization and Least Privilege', 'Malware Types', 'Social Engineering',
        'Endpoint Security', 'Network Security Basics', 'Secure Configuration',
        'Vulnerability Management', 'Security Operations', 'Logging and SIEM',
        'Incident Response', 'Digital Evidence', 'Business Continuity', 'Privacy',
        'Risk Management', 'Governable Security', 'Security Awareness',
        'Cybersecurity Lab', 'Security Foundations Assessment'
    ],
    'network-defense': [
        'Network Defense Architecture', 'Firewall Fundamentals', 'ACL Design',
        'Network Segmentation', 'Zero Trust Networks', 'VPN Technologies',
        'TLS and Secure Protocols', 'Intrusion Detection', 'Intrusion Prevention',
        'Packet and Flow Analysis', 'SIEM for Network Defense', 'Endpoint Detection',
        'Identity Security', 'Wireless Defense', 'Cloud Network Security',
        'DDoS Defense', 'Threat Hunting', 'Vulnerability Prioritization',
        'Incident Containment', 'Network Recovery', 'Security Playbooks',
        'Defense Automation', 'Network Defense Capstone', 'Red-Team Coordination Review'
    ],
    'ethical-hacking': [
        'Authorized Testing and Ethics', 'Rules of Engagement', 'Threat Modeling',
        'Reconnaissance', 'OSINT and Passive Collection', 'Scanning and Enumeration',
        'Web Application Testing', 'Authentication Testing', 'Session and Access Control Testing',
        'Network Exploitation', 'Privilege Escalation', 'Password Attacks',
        'Wireless Testing', 'Active Directory Testing', 'Social Engineering Exercises',
        'Malware Analysis Basics', 'Post-Exploitation', 'Evidence Preservation',
        'Vulnerability Reporting', 'Remediation Verification', 'Penetration Test Planning',
        'Safe Lab Operations', 'Penetration Testing Capstone', 'Professional Assessment Review'
    ],
    'cryptography-digital-forensics': [
        'Cryptography Foundations', 'Symmetric Encryption', 'Asymmetric Encryption',
        'Hash Functions', 'Digital Signatures', 'Certificates and PKI', 'Secure Protocols',
        'Key Management', 'Cryptographic Failures', 'Password and KDF Security',
        'Forensics Fundamentals', 'Chain of Custody', 'Acquisition Methods',
        'Disk Forensics', 'File Systems and Recovery', 'Memory Forensics',
        'Network Forensics', 'Log Analysis', 'Mobile Forensics', 'Malware Evidence',
        'Forensic Reporting', 'Anti-Forensics', 'Forensics Investigation Capstone',
        'Cryptography and Forensics Mastery Review'
    ],
    'c-programming': [
        'C Toolchain and First Program', 'Compilation and Linking', 'Variables and C Types',
        'Operators and Expressions', 'Input and Output', 'if and switch Decisions', 'for and while Loops',
        'Loop Practice and Number Algorithms', 'Functions and Prototypes', 'Arrays',
        'Strings and Character Arrays', 'Pointers and Addresses', 'Pointer Practice',
        'Dynamic Memory Management', 'Structures and Enumerations', 'File Input and Output',
        'Header Files and Multiple Source Files', 'Debugging with Compiler Warnings', 'Data Structures in C',
        'Defensive C and Bounds Safety', 'Build Tools and Makefiles', 'Unit Testing C Programs',
        'C Systems Programming Capstone', 'Memory and Code Review'
    ],
    'java-programming': [
        'JDK, Compilation and First Program', 'Variables and Primitive Types', 'Operators and Casting',
        'Console Input and Output', 'Branching with if and switch', 'for and while Loops',
        'Loop Practice and Pattern Building', 'Methods and Parameters', 'Arrays',
        'Strings and Text Processing', 'Classes and Objects', 'Constructors and Encapsulation',
        'Inheritance and Interfaces', 'Enums and Records', 'Collections Framework',
        'Generics Fundamentals', 'Exceptions and Validation', 'Files and NIO Basics',
        'Packages and Access Control', 'Unit Testing with JUnit', 'Debugging and IDE Workflow',
        'Build Tools and Dependencies', 'Java Application Capstone', 'Java Foundations Assessment'
    ],
    'java-enterprise': [
        'Modern Java Language Features', 'Generics and Type Design', 'Collections and Algorithms',
        'Streams and Functional Programming', 'Concurrency Fundamentals', 'Executors and Futures',
        'JVM and Garbage Collection', 'JDBC and Connection Management', 'Relational Data Access',
        'REST API Design', 'Service Layer Architecture', 'Dependency Injection',
        'Validation and Error Responses', 'Authentication and Authorization', 'JUnit and Integration Tests',
        'Test Doubles and Contracts', 'Logging and Observability', 'Configuration and Secrets',
        'Performance Profiling', 'Secure Coding Practices', 'Containers and Deployment',
        'Resilient Service Design', 'Enterprise Java Project', 'Production Readiness Review'
    ],
    'javascript-foundations': [
        'JavaScript Runtime and DevTools', 'Values, Variables and Types', 'Operators and Expressions',
        'Strings and Template Literals', 'Conditions and Branching', 'for and while Loops',
        'Loop Practice and Array Iteration', 'Functions and Parameters', 'Arrays and Methods',
        'Objects and Properties', 'DOM Fundamentals', 'Events and Interaction',
        'Forms and Input Validation', 'Scope and Closures', 'Modules and Imports',
        'Promises and Async/Await', 'Fetch and HTTP APIs', 'JSON and Browser Storage',
        'Errors and Debugging', 'Unit Testing JavaScript', 'Accessible Interactions',
        'Web Application Security Basics', 'JavaScript Project', 'JavaScript Foundations Assessment'
    ],
    'typescript-engineering': [
        'TypeScript Setup and Compiler', 'Type Inference and Annotations', 'Union and Narrowing',
        'Interfaces and Type Aliases', 'Generics', 'Utility and Mapped Types',
        'Functions and Overloads', 'Classes and Composition', 'Modules and Project Structure',
        'Typed API Clients', 'Runtime Validation', 'Async Control Flow',
        'State Modeling', 'Error and Result Types', 'Testing TypeScript',
        'Frontend Component Types', 'Backend Service Types', 'Build and Bundling',
        'Monorepo and Package Design', 'Type Safety at Boundaries', 'Performance and Maintainability',
        'Secure Configuration', 'TypeScript Product Capstone', 'Architecture Review'
    ],
    'mobile-development': [
        'Mobile Platforms and Tooling', 'App Structure and Navigation', 'Responsive Mobile Layouts',
        'Components and Reusable UI', 'State and Lifecycle', 'Forms and Validation',
        'Navigation Patterns', 'Calling Web APIs', 'Offline and Local Storage',
        'Authentication Flows', 'Permissions and Privacy', 'Camera and Device Features',
        'Accessibility on Mobile', 'Platform Differences', 'Push Notifications',
        'Mobile Testing Strategies', 'Performance and Battery Use', 'Secure Local Data',
        'Builds and Signing', 'App Store Release Process', 'Crash Reporting and Analytics',
        'Offline-First Design', 'Mobile App Capstone', 'Release and Quality Review'
    ],
    'software-testing': [
        'Quality Engineering and Test Strategy', 'Requirements and Acceptance Criteria',
        'Equivalence Partitions and Boundaries', 'Exploratory Testing', 'Defect Reports and Triage',
        'Test Plans and Traceability', 'Unit Testing Fundamentals', 'Integration Testing',
        'API Testing', 'UI and End-to-End Testing', 'Test Data Management',
        'Mocks, Stubs and Fakes', 'Regression Testing', 'Accessibility Testing',
        'Performance and Load Testing', 'Security Testing Basics', 'Cross-Browser Testing',
        'Automation Design', 'CI Quality Gates', 'Flaky Test Diagnosis',
        'Risk-Based Testing', 'Test Reporting and Metrics', 'Quality Engineering Capstone',
        'Release Readiness Assessment'
    ],
    'ui-ux-design': [
        'Human-Centered Design', 'User Research and Interviews', 'Personas and Jobs to Be Done',
        'Information Architecture', 'User Flows', 'Sketching and Wireframes',
        'Interaction Design', 'Visual Hierarchy and Typography', 'Color and Contrast',
        'Responsive Interface Design', 'Design Systems and Components', 'Prototyping',
        'Usability Testing', 'Accessibility and Inclusive Design', 'Content Design',
        'Error and Empty States', 'Mobile UX Patterns', 'Developer Handoff',
        'Design Critique and Iteration', 'Ethical Product Design', 'Product Analytics',
        'Portfolio Case Study', 'End-to-End Product Design Project', 'Design Review'
    ],
    'data-analytics': [
        'Analytics Questions and Data Types', 'Spreadsheets for Analysis', 'Data Collection and Provenance',
        'Data Cleaning and Missing Values', 'Descriptive Statistics', 'Probability Fundamentals',
        'SQL for Analytics', 'Joins and Aggregations', 'Python and Notebooks',
        'Exploratory Data Analysis', 'Visualization Principles', 'Charts and Dashboards',
        'Sampling and Bias', 'Correlation and Causation', 'Experiment Design',
        'Time Series Fundamentals', 'Data Storytelling', 'Reproducible Workflows',
        'Privacy and Ethical Data Use', 'Data Quality Checks', 'Communicating Uncertainty',
        'Analytics Project', 'Stakeholder Presentation', 'Data Portfolio Assessment'
    ],
    'cloud-foundations': [
        'Cloud Concepts and Service Models', 'Regions and Availability Zones', 'Cloud Networking',
        'Virtual Machines and Compute', 'Object and Block Storage', 'Managed Databases',
        'Identity and Access Management', 'Shared Responsibility Model', 'Cloud Security Basics',
        'Virtual Networks and Firewalls', 'Load Balancing', 'Autoscaling',
        'Containers in the Cloud', 'Serverless Fundamentals', 'Infrastructure as Code',
        'Monitoring and Logging', 'Backup and Disaster Recovery', 'High Availability',
        'Cloud Cost Management', 'Data Protection and Secrets', 'Deploying a Web Service',
        'Cloud Architecture Project', 'Operations and Incident Practice', 'Cloud Foundations Assessment'
    ],
    'it-systems-administration': [
        'IT Service Desk and Professional Practice', 'Hardware and Troubleshooting', 'Operating System Basics',
        'Windows Administration Fundamentals', 'Linux Administration Fundamentals', 'Users and Groups',
        'File Systems and Permissions', 'Networking for Support', 'DNS and DHCP Troubleshooting',
        'Endpoint Setup and Management', 'Software Deployment', 'Identity and Account Support',
        'Security Hygiene and Patching', 'Backup and Restore', 'Remote Support',
        'Virtualization Fundamentals', 'Monitoring and Event Logs', 'Incident and Change Management',
        'Documentation and Knowledge Bases', 'Scripting Support Tasks', 'Cloud Service Desk Basics',
        'Business Continuity', 'Systems Administration Lab', 'IT Support Practical Assessment'
    ],
    'iot-embedded': [
        'Embedded Systems and Microcontrollers', 'Digital Logic and GPIO', 'C/C++ Firmware Basics',
        'Sensors and Signal Reading', 'Actuators and Motor Control', 'Timing and Interrupts',
        'Serial Communication', 'I2C and SPI', 'Embedded Networking',
        'Power and Battery Constraints', 'Real-Time System Concepts', 'Device Drivers',
        'Firmware Testing and Simulation', 'Debugging Hardware Interfaces', 'OTA Updates',
        'IoT Messaging Protocols', 'Device Identity and Security', 'Edge Processing',
        'Cloud Device Integration', 'Safety and Failure Modes', 'Telemetry and Monitoring',
        'IoT Prototype Project', 'Hardware-Software Integration Lab', 'Embedded Systems Review'
    ],
    'security-governance': [
        'Governance, Risk and Compliance Overview', 'Asset and Data Classification',
        'Risk Identification and Analysis', 'Risk Treatment Plans', 'Security Policy Design',
        'Control Frameworks and Mapping', 'Identity Governance', 'Third-Party Risk',
        'Privacy and Data Protection', 'Security Awareness Programs', 'Business Impact Analysis',
        'Incident Governance', 'Audit Evidence and Documentation', 'Vulnerability Risk Decisions',
        'Cloud Governance', 'Secure Procurement', 'Metrics and Reporting',
        'Regulatory Responsibilities', 'Business Continuity Governance', 'Exceptions and Risk Acceptance',
        'Control Testing', 'Remediation Tracking', 'GRC Program Capstone', 'Audit Readiness Review'
    ],
};
function getCourseGuide(course, topic) {
    const slug = course.slug;
    if (slug.startsWith('python-')) {
        return {
            keyIdea: 'Write a small Python example, inspect its values, and verify behavior with assertions.',
            example: `Use a short Python script to explore ${topic}. Change the input, predict the output, then run it and explain any difference.`,
            code: `# Practice ${topic} with observable behavior\nvalues = [3, 5, 8]\nresult = [value * 2 for value in values]\nassert result == [6, 10, 16]\nprint(result)`,
            practice: `Write three Python exercises for ${topic}: one normal case, one boundary case, and one invalid-input case. Run each and record the expected output.`,
            caution: 'Do not assume input has the expected type or shape; validate it and test boundary conditions.',
        };
    }
    if (slug.includes('algorithm') || slug === 'data-structures-algorithms') {
        return {
            keyIdea: 'Choose a representation that fits the operations, then explain correctness and time/space complexity.',
            example: `For ${topic}, walk through a small input by hand. Record the state after each step and compare two possible approaches.`,
            code: `def linear_search(items, target):\n    for index, value in enumerate(items):\n        if value == target:\n            return index\n    return -1\n\nassert linear_search([4, 9, 2], 9) == 1`,
            practice: `Solve ${topic} for an empty input, a typical input, and a worst-case input. State the expected time and extra-space cost.`,
            caution: 'Do not claim an algorithm is efficient without stating input size, assumptions, and complexity.',
        };
    }
    if (slug.includes('database') || slug === 'databases-sql') {
        return {
            keyIdea: 'Model entities and constraints first; use explicit SQL queries and transactions to preserve consistent data.',
            example: `Create a small schema related to ${topic}, insert sample rows, and verify results with SELECT queries and edge cases.`,
            code: `CREATE TABLE students (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  level INTEGER CHECK (level > 0)\n);\n\nINSERT INTO students (id, name, level)\nVALUES (1, 'Amina', 200);\n\nSELECT name, level FROM students WHERE level >= 200;`,
            practice: `Design a small database for ${topic}: draw entities and relationships, define keys and constraints, then write queries for creation, lookup, update, and invalid data.`,
            caution: 'Use parameterized queries for user-supplied values and never test destructive operations on real data.',
        };
    }
    if (slug === 'network-defense') {
        return {
            keyIdea: 'Layer preventive, detective, and responsive controls, then verify them with authorized traffic and logs.',
            example: `Use a simulated network to apply ${topic}. State the intended policy, test allowed and denied traffic, and inspect the resulting logs.`,
            code: `# Cisco IOS-style checks in an authorized simulator\nshow access-lists\nshow ip interface brief\nshow logging\nshow crypto session`,
            practice: `In a simulator, write a least-privilege rule for ${topic}. Test one allowed flow and one denied flow, inspect logs, and document a safe rollback.`,
            caution: 'Apply changes only in a lab or network you are authorized to administer; preserve a rollback path.',
        };
    }
    if (slug.includes('network') || slug === 'networking-foundations') {
        return {
            keyIdea: 'Trace communication from host to host using addressing, routing, protocols, and evidence from a simulator or authorized lab.',
            example: `Build a small simulated topology for ${topic}. Label endpoints, interfaces, networks, and expected packet path before testing.`,
            code: `# Example Cisco IOS-style verification commands in a lab\nshow ip interface brief\nshow ip route\nshow running-config\nping 192.0.2.10\ntraceroute 192.0.2.10`,
            practice: `In Packet Tracer or another isolated simulator, design a two-network topology for ${topic}. Configure it, predict the path, test connectivity, and explain one failure scenario.`,
            caution: 'Only configure systems you own or are explicitly authorized to administer. Use simulation for exercises.',
        };
    }
    if (slug === 'linux-git' || slug === 'it-systems-administration') {
        return {
            keyIdea: 'Use small, inspectable shell commands and least-privilege permissions to manage systems safely.',
            example: `In a disposable Linux VM, practice ${topic} using a test directory and inspect the state before and after each command.`,
            code: `# Safe read-only inspection and practice directory\npwd\nwhoami\nmkdir -p ~/academy-lab\ncd ~/academy-lab\nprintf 'practice\\n' > notes.txt\nls -l\ncat notes.txt`,
            practice: `Complete a ${topic} task inside a disposable VM or a dedicated lab folder. Record commands, expected output, and a recovery step.`,
            caution: 'Review paths and command effects before running elevated or recursive commands; never experiment on production data.',
        };
    }
    if (slug.includes('cyber') || slug.includes('security') || slug.includes('ethical-hacking') || slug.includes('cryptography')) {
        return {
            keyIdea: 'Use a documented threat model, controlled test scope, and defensive evidence to reduce risk.',
            example: `Create a small fictional or isolated lab scenario for ${topic}. Identify assets, trust boundaries, likely failure modes, and a safe control to test.`,
            code: `# Defensive checklist for a controlled lab\nassets = ["test account", "lab host", "sample logs"]\nchecks = ["authorization documented", "scope limited", "evidence protected"]\nfor check in checks:\n    print(f"{check}: verify before testing")`,
            practice: `Use only a local, intentionally vulnerable training environment or a written tabletop scenario for ${topic}. Record scope, observations, impact, defensive remediation, and retest evidence.`,
            caution: 'Do not scan, access, or test real systems or accounts without explicit written authorization and a defined scope.',
        };
    }
    if (slug.includes('web') || slug.includes('frontend') || slug.includes('javascript') || slug.includes('typescript')) {
        return {
            keyIdea: 'Build user-facing features with semantic structure, predictable state, accessible interaction, and validated data.',
            example: `Implement a tiny ${topic} feature, inspect it in browser developer tools, then test keyboard interaction and an invalid input.`,
            code: `// A small, testable JavaScript function\nfunction formatCourseTitle(title) {\n  return title.trim().replace(/\\s+/g, ' ');\n}\n\nconsole.log(formatCourseTitle('  Web   Basics  '));`,
            practice: `Build a small interface for ${topic}: define its state, implement the interaction, add a validation case, and test keyboard-only use at a narrow viewport.`,
            caution: 'Treat browser input and remote data as untrusted; avoid injecting unescaped content into the page.',
        };
    }
    if (slug.includes('java') || slug === 'c-programming' || slug === 'iot-embedded') {
        return {
            keyIdea: 'Separate program structure, data ownership, and error handling so behavior can be compiled and tested in isolation.',
            example: `Create a minimal ${topic} program, compile or run it, then vary one input and observe the resulting state.`,
            code: slug.includes('java')
                ? `public class Main {\n    static int square(int value) {\n        return value * value;\n    }\n\n    public static void main(String[] args) {\n        System.out.println(square(5));\n    }\n}`
                : `# A simple C example with an explicit function\n#include <stdio.h>\n\nint square(int value) {\n    return value * value;\n}\n\nint main(void) {\n    printf("%d\\\\n", square(5));\n    return 0;\n}`,
            practice: `Implement ${topic} as a small program with at least three input cases. Compile with warnings enabled, run tests, and explain how invalid input is handled.`,
            caution: 'Respect type boundaries and resource ownership; validate sizes, lifetimes, and input before use.',
        };
    }
    if (slug.includes('cloud') || slug.includes('devops')) {
        return {
            keyIdea: 'Automate repeatable infrastructure while making access, cost, health, and recovery observable.',
            example: `Describe the deployment flow for ${topic} from source change through validation and rollback. Identify which step needs approval.`,
            code: `# Delivery pipeline outline\nsteps:\n  - lint_and_test\n  - build_artifact\n  - scan_dependencies\n  - deploy_to_staging\n  - verify_health\n  - approve_production`,
            practice: `Draw an architecture for ${topic}; identify identity permissions, network boundaries, monitoring signals, cost drivers, and a rollback plan.`,
            caution: 'Never place credentials in source control; use scoped identity, secret stores, and isolated environments.',
        };
    }
    if (slug.includes('data-') || slug.includes('ai-ml')) {
        return {
            keyIdea: 'Check data provenance and quality before analysis, then communicate uncertainty alongside results.',
            example: `Use a small, clearly labeled dataset for ${topic}. Inspect missing values, units, outliers, and sampling assumptions before computing a result.`,
            code: `# Reproducible summary with pandas\nimport pandas as pd\n\ndf = pd.DataFrame({"score": [72, 81, 90]})\nprint(df["score"].describe())\nassert df["score"].notna().all()`,
            practice: `Analyze a small public or synthetic dataset for ${topic}. Document its source, clean it reproducibly, produce one chart, and state what the data cannot prove.`,
            caution: 'Avoid exposing personal data or claiming causation from correlation; document bias and uncertainty.',
        };
    }
    if (slug.includes('mobile')) {
        return {
            keyIdea: 'Design mobile features for variable connectivity, limited device resources, accessibility, and privacy.',
            example: `Prototype ${topic} with a loading, success, empty, and error state; test it at multiple screen sizes.`,
            code: `// Platform-neutral UI state model\nconst screenState = {\n  status: 'loading',\n  data: null,\n  error: null,\n};\n\nconsole.log(screenState.status);`,
            practice: `Build a small mobile screen for ${topic}. Test slow/offline network, permission denied, large text, and a narrow display.`,
            caution: 'Request only necessary permissions and protect data stored on the device.',
        };
    }
    if (slug.includes('testing')) {
        return {
            keyIdea: 'Choose tests from risk and requirements, making expected behavior observable and repeatable.',
            example: `For ${topic}, write one happy-path test, one boundary test, and one failure-path test before automating repeated checks.`,
            code: `function add(a, b) { return a + b; }\n\nif (add(2, 3) !== 5) {\n  throw new Error('Expected 2 + 3 to equal 5');\n}`,
            practice: `Write a compact test matrix for ${topic}, execute each case, and file a reproducible defect report for one deliberately introduced bug.`,
            caution: 'A green test suite only proves the cases tested; it does not prove the absence of all defects.',
        };
    }
    if (slug.includes('ux')) {
        return {
            keyIdea: 'Base interface decisions on observed user needs and validate prototypes with representative tasks.',
            example: `For ${topic}, state the user goal, draw the shortest task flow, and identify where a user may hesitate or make an error.`,
            code: `User goal: register for a course\nSuccess measure: complete registration without assistance\nTest prompt: "Find and join the introductory course."\nObserve: completion, hesitation, errors`,
            practice: `Create a low-fidelity prototype for ${topic}. Ask two peers to complete a task without coaching, record friction, then revise one design decision.`,
            caution: 'Get consent for research, avoid collecting unnecessary personal information, and include accessibility from the start.',
        };
    }
    if (slug.includes('architecture')) {
        return {
            keyIdea: 'Make architecture decisions from quality attributes and explicit constraints, then record trade-offs.',
            example: `For ${topic}, sketch system boundaries, data flow, dependencies, and one failure mode before selecting a pattern.`,
            code: `Decision: use a modular monolith initially\nDrivers: small team, clear domain boundaries, simple deployment\nTrade-off: independent scaling is limited\nReview trigger: sustained team or scale growth`,
            practice: `Compare two designs for ${topic}. Score them against security, changeability, cost, reliability, and team capability; record assumptions.`,
            caution: 'Avoid adopting fashionable patterns without a demonstrated requirement or an operational plan.',
        };
    }
    return {
        keyIdea: `Break ${topic} into a model, a verifiable implementation, and explicit edge cases.`,
        example: `Create a small example for ${topic}, predict its behavior, run it, and explain each step.`,
        code: `# Practice ${topic}\ninputs = ["normal", "boundary", "invalid"]\nfor item in inputs:\n    print("Verify:", item)`,
        practice: `Build and test a small ${topic} exercise. Include a normal case, an edge case, a failure case, and a short explanation of your approach.`,
        caution: 'Document assumptions and verify behavior before applying an example outside the practice environment.',
    };
}
function createComprehensiveLesson(course, topic, topicIndex) {
    const guide = getCourseGuide(course, topic);
    const moduleNumber = topicIndex + 1;
    const week = Math.floor(topicIndex * 3 / course.moduleCount) + 1;
    const weekTitle = ACADEMY_WEEKS[week - 1].title;
    const campusScenario = course.department === 'Cybersecurity'
        ? `A supervised NACOS UDUS practical uses an isolated lab network and synthetic account data to investigate ${topic}. Keep the scope written down, protect evidence, and test only systems the lab owns.`
        : course.department === 'Software Engineering'
            ? `A low-bandwidth campus service must remain understandable and recover safely when a student loses connectivity or power during ${topic}. Use synthetic records, make state changes observable, and plan a safe retry.`
            : `A departmental practical uses synthetic course-registration or laboratory-inventory data to teach ${topic}. Define data quality rules, preserve privacy, and make the result reproducible on an ordinary student laptop.`;
    return {
        slug: `${course.slug}-module-${moduleNumber}-${topic.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`,
        trackSlug: course.slug,
        week,
        module: `Module ${moduleNumber}: ${topic}`,
        title: `${moduleNumber}. ${topic}`,
        estimatedMinutes: 60,
        duration: '60 mins',
        xp: course.level === 'Master' ? 180 : course.level === 'Intermediate' ? 140 : 100,
        cohortDate: `Week ${week} • ${weekTitle}`,
        objectives: [
            `Explain the model, terminology, and constraints that govern ${topic}.`,
            `Build or configure a small, verifiable solution that applies ${topic}.`,
            `Test normal, boundary, and failure cases and interpret the evidence.`,
            `Justify one security, privacy, reliability, accessibility, or maintainability trade-off.`,
        ],
        sections: [
            {
                heading: `Week ${week}: ${weekTitle} — ${topic}: Concepts and Mental Model`,
                paragraphs: [
                    `${topic} is a core ${course.level.toLowerCase()} topic in ${course.title}. ${guide.keyIdea} Start by defining the objective, the system boundary, and what evidence will demonstrate that the solution works.`,
                    `Use the mental model relevant to this discipline: trace data through a program, packets through a topology, users through an interface, or changes through a delivery pipeline. Identify assumptions and failure points before choosing a tool.`,
                    `Key vocabulary for this lesson includes the topic itself, its inputs or prerequisites, its expected output, and its validation method. Build a short glossary as you work and connect the new terms to the previous module.`,
                    `In practice, distinguish a correct result from a merely plausible one. State the invariants that must remain true, identify what can fail at a boundary, and choose a measurement or test that could disprove your current design.`,
                ],
            },
            {
                heading: `${moduleNumber}.2 Guided Worked Example`,
                paragraphs: [
                    guide.example,
                    `Work through the example in four passes: predict the result, run or simulate it, compare actual evidence with the prediction, and explain why the result occurred. Change one variable at a time so you can isolate cause and effect.`,
                    `Now reproduce the same idea from a blank file or lab topology. Do not copy the example line for line; use your own names and explain each step.`,
                    `Campus case study: ${campusScenario} Record the assumptions that differ from a production service, including who owns the data, how a failed operation is recovered, and which actions need authorization.`,
                ],
                code: guide.code,
            },
            {
                heading: `${moduleNumber}.3 Practice Drills`,
                paragraphs: [
                    `Drill 1 — guided: ${guide.practice}`,
                    `Drill 2 — transfer: apply ${topic} to a different but related problem. Write down what can be reused and what assumptions must change.`,
                    `Drill 3 — troubleshoot: use a deliberately incomplete configuration, failing test, or bad input. Gather evidence, form a hypothesis, change one thing, and verify the fix.`,
                    `Drill 4 — improve: make the solution easier to understand, safer, or more efficient without changing its required behavior. Compare the before and after results.`,
                    `Transfer check: explain how ${topic} would change if the input doubled, a dependency became unavailable, or a teammate had to maintain the result next semester.`,
                ],
            },
            {
                heading: `${moduleNumber}.4 Self-Check, Common Mistakes and Peer Review`,
                paragraphs: [
                    `Common risk to avoid: ${guide.caution}`,
                    `Self-check: Can you define ${topic} without notes? Can you demonstrate it? Can you identify one failure condition and show how you would verify a correction? If not, repeat the relevant drill before moving on.`,
                    `Peer review: demonstrate the result to a partner and ask them to challenge one assumption. Record the feedback and one improvement. Keep screenshots, test output, or configuration notes in your course portfolio.`,
                    `Do not treat a successful demonstration as proof of universal correctness. State what was not tested, protect any identifying information, and describe a safe rollback or recovery path before using a similar design outside the lab.`,
                ],
            },
        ],
        labTask: `Estimated hands-on time: 35-45 minutes. 1) Spend 5 minutes writing the goal, assumptions, and expected result for ${topic}. 2) Spend 15-20 minutes building the artifact: ${guide.practice} 3) Spend 10 minutes testing a normal case, a boundary case, and a failure case; save the commands, screenshots, test output, or analysis. 4) Spend 5-10 minutes diagnosing one issue, documenting a safe recovery, and explaining one design trade-off. Complete this in a local project, simulator, or synthetic dataset; do not use real student records or systems without authorization.`,
        summaryParagraphs: [
            `Key takeaway: model ${topic} explicitly, write down its constraints, and verify behavior with evidence rather than intuition.`,
            `Key takeaway: test an ordinary case, a boundary case, and a failure path; use the result to improve the design without hiding errors.`,
            `Key takeaway: preserve reproducible lab notes, protect private data, and state limitations. The Week ${week} checkpoint assesses whether you can connect this work to the other weekly modules.`,
        ],
        quiz: [
            {
                question: `A NACOS UDUS student team is building a synthetic lab project around ${topic}. Which first action is the strongest engineering choice?`,
                options: [guide.keyIdea, 'Memorize commands without understanding the result', 'Skip validation because examples always work', 'Use the most complex tool available'],
                correctIndex: 0,
                explanation: `${guide.keyIdea} Starting with the model and constraints makes the implementation testable.`,
            },
            {
                question: `The first local test for ${topic} works, but the result changes when an input is empty or a dependency is unavailable. What should the learner do next?`,
                options: ['Assume the first result proves the system is correct', 'Create a boundary/failure test, gather evidence, and revise one assumption at a time', 'Delete the test and continue', 'Move the work directly to production'],
                correctIndex: 1,
                explanation: 'Boundary and failure tests expose hidden assumptions; changing one variable at a time makes diagnosis more reliable.',
            },
            {
                question: `A teammate reviews the ${topic} lab and asks whether it handles a realistic campus edge case. Which evidence is most useful?`,
                options: ['A claim that the example ran once', 'A repeatable test case, observed result, and explanation of the remaining limitation', 'A screenshot with no inputs or context', 'A longer code listing without tests'],
                correctIndex: 1,
                explanation: 'Review evidence should let another person reproduce the case and understand both behavior and limitations.',
            },
            {
                question: `Which practice is safest when the ${topic} exercise resembles a real student or campus system?`,
                options: ['Use copied personal records to make the example realistic', 'Use synthetic data and an isolated or explicitly authorized lab', 'Publish credentials with the code', 'Run unreviewed changes against the live service'],
                correctIndex: 1,
                explanation: 'Synthetic data and an authorized lab preserve privacy and prevent practice work from affecting real services.',
            },
        ],
    };
}
const generatedLessons = COURSE_DEFINITIONS.flatMap((course) => {
    const topics = COURSE_CURRICULA[course.slug] ?? [
        'Foundations', 'Core Concepts', 'Essential Tools', 'Practice and Verification',
        'Design Models', 'Implementation Workflow', 'Data and State', 'Testing',
        'Debugging', 'Security Basics', 'Performance Basics', 'Documentation',
        'Version Control', 'Team Collaboration', 'Deployment', 'Monitoring',
        'Automation', 'Real-World Integration', 'Quality Assurance', 'Troubleshooting',
        'Case Study', 'Capstone Planning', 'Capstone Implementation', 'Mastery Review',
    ];
    const courseWithModuleCount = { ...course, moduleCount: topics.length };
    return topics.map((topic, topicIndex) => createComprehensiveLesson(courseWithModuleCount, topic, topicIndex));
});
const pythonAdvancedLessons = [
    {
        slug: 'python-control-flow-7',
        trackSlug: 'python-foundations',
        module: 'Module 7: Control Flow',
        title: '7. Conditionals, Loops and Structured Decisions',
        duration: '40 mins',
        xp: 100,
        cohortDate: 'Week 4 • Lecture 7',
        objectives: ['Use if, elif, and else', 'Use for and while loops', 'Control loops with break and continue', 'Nest decisions safely'],
        sections: [
            { heading: '7.1 Conditional Execution', paragraphs: ['Conditional statements let Python choose instructions based on Boolean expressions. Python executes only the branch whose condition is True.', 'Use elif for additional choices and else for the fallback path. Keep conditions clear and avoid deeply nested logic.'], code: 'score = 75\nif score >= 70:\n    print("Pass")\nelif score >= 50:\n    print("Supplementary")\nelse:\n    print("Fail")' },
            { heading: '7.2 Repetition with Loops', paragraphs: ['A for loop iterates over a sequence, while a while loop repeats as long as a condition remains True. Ensure every while loop has a clear path to termination.'], code: 'for number in range(1, 6):\n    print(number)\n\nattempt = 1\nwhile attempt <= 3:\n    print("Attempt", attempt)\n    attempt += 1' },
        ],
        labTask: 'Create condition_loops_lab.py. Print Pass, Supplementary, or Fail for a score; print multiplication tables for 1 to 12; then implement a three-attempt login loop.',
        summaryParagraphs: ['Control flow gives programs decisions and repetition.', 'Test loop boundaries and exit conditions to prevent infinite loops.'],
        quiz: [
            { question: 'Which keyword checks an additional condition after if?', options: ['else', 'elif', 'loop', 'then'], correctIndex: 1, explanation: 'elif introduces another condition.' },
            { question: 'What is the best loop for a known count?', options: ['for', 'while', 'if', 'try'], correctIndex: 0, explanation: 'A for loop is usually clearest for a known sequence or range.' },
        ],
    },
    {
        slug: 'python-functions-8',
        trackSlug: 'python-foundations',
        module: 'Module 8: Functions',
        title: '8. Functions, Parameters, Returns and Scope',
        duration: '40 mins',
        xp: 100,
        cohortDate: 'Week 5 • Lecture 8',
        objectives: ['Define reusable functions', 'Pass parameters', 'Return values', 'Understand local and global scope'],
        sections: [
            { heading: '8.1 Defining Functions', paragraphs: ['Functions package a named sequence of statements. Parameters pass input values into a function, and return sends an output back to the caller.'], code: 'def calculate_total(price, quantity):\n    return price * quantity\n\nprint(calculate_total(500, 3))' },
            { heading: '8.2 Scope', paragraphs: ['Variables created inside a function are usually local to that function. Prefer parameters and return values over global state.'] },
        ],
        labTask: 'Create functions_lab.py with functions for compound interest, grade classification, and an average of a list.',
        summaryParagraphs: ['Functions reduce duplication and isolate responsibilities.', 'Clear parameters and return values make functions predictable.'],
        quiz: [
            { question: 'What does a function use to send a value back to its caller?', options: ['print', 'return', 'pass', 'global'], correctIndex: 1, explanation: 'return sends a value out of a function.' },
            { question: 'Which variable location is preferred inside functions?', options: ['Global', 'Local parameters and returns', 'Hard-coded constants', 'Unknown'], correctIndex: 1, explanation: 'Local values and explicit returns reduce side effects.' },
        ],
    },
    {
        slug: 'python-collections-9',
        trackSlug: 'python-foundations',
        module: 'Module 9: Collections',
        title: '9. Lists, Tuples, Sets and Dictionaries',
        duration: '45 mins',
        xp: 100,
        cohortDate: 'Week 5 • Lab 9',
        objectives: ['Choose a collection type', 'Update mutable collections', 'Transform lists and dictionaries', 'Handle keys safely'],
        sections: [
            { heading: '9.1 Collection Types', paragraphs: ['Lists are ordered and mutable, tuples are ordered and immutable, sets contain unique unordered values, and dictionaries map keys to values.'], code: 'courses = ["CSC101", "GST101"]\ncourses.append("PHY101")\nstudent = {"name": "Amina", "level": 200}\nprint(student["name"])' },
        ],
        labTask: 'Create collections_lab.py for student records using lists and dictionaries. Add, search, update, and print records.',
        summaryParagraphs: ['Choose the collection whose ordering and mutability match the problem.', 'Dictionaries provide efficient named access.'],
        quiz: [
            { question: 'Which collection is mutable and ordered?', options: ['Tuple', 'Set', 'List', 'Frozen set'], correctIndex: 2, explanation: 'A list is ordered and supports in-place changes.' },
            { question: 'Which structure maps keys to values?', options: ['Dictionary', 'Tuple', 'Set', 'String'], correctIndex: 0, explanation: 'A dictionary stores key-value pairs.' },
        ],
    },
    {
        slug: 'python-files-errors-10',
        trackSlug: 'python-foundations',
        module: 'Module 10: Files and Exceptions',
        title: '10. File Handling and Robust Error Management',
        duration: '40 mins',
        xp: 110,
        cohortDate: 'Week 6 • Lab 10',
        objectives: ['Read and write text files', 'Use context managers', 'Handle exceptions', 'Validate external data'],
        sections: [
            { heading: '10.1 File Handling', paragraphs: ['Use with open(...) to manage file resources safely. Choose read, write, or append mode explicitly.'], code: 'with open("notes.txt", "w", encoding="utf-8") as file:\n    file.write("Python is useful\\n")' },
            { heading: '10.2 Exception Handling', paragraphs: ['Exceptions describe runtime failures. Catch specific exception types and provide recovery or an actionable error message.'], code: 'try:\n    value = int(input("Enter a number: "))\nexcept ValueError:\n    print("Please enter a valid integer.")' },
        ],
        labTask: 'Create files_errors_lab.py that reads student scores, validates the data, handles malformed input, and writes a summary report.',
        summaryParagraphs: ['Context managers close files even when an operation fails.', 'Catching specific exceptions keeps programs understandable and secure.'],
        quiz: [
            { question: 'Why use with open(...)?', options: ['It colors output', 'It ensures resources are closed', 'It stops exceptions', 'It encrypts files'], correctIndex: 1, explanation: 'A context manager closes the file safely.' },
            { question: 'Which catch is appropriate for int("abc")?', options: ['NameError', 'ValueError', 'TypeError', 'SyntaxError'], correctIndex: 1, explanation: 'Converting incompatible text raises ValueError.' },
        ],
    },
    {
        slug: 'python-oop-11',
        trackSlug: 'python-applied',
        module: 'Module 11: Object-Oriented Python',
        title: '11. Classes, Objects, Inheritance and Composition',
        duration: '45 mins',
        xp: 140,
        cohortDate: 'Intermediate • Week 2',
        objectives: ['Define classes', 'Model objects with attributes', 'Use inheritance carefully', 'Prefer composition for flexible designs'],
        sections: [
            { heading: '11.1 Classes and Objects', paragraphs: ['A class is a reusable blueprint for objects. Attributes store state and methods define behavior.'], code: 'class Student:\n    def __init__(self, name, level):\n        self.name = name\n        self.level = level\n\n    def profile(self):\n        return f"{self.name} - Level {self.level}"' },
            { heading: '11.2 Relationships', paragraphs: ['Inheritance expresses an is-a relationship. Composition expresses a has-a relationship and often creates more adaptable designs.'] },
        ],
        labTask: 'Create oop_lab.py with Student, Course, and Enrollment classes, then add registration and transcript behavior.',
        summaryParagraphs: ['Object-oriented design organizes state and behavior.', 'Use inheritance and composition only when they represent real relationships.'],
        quiz: [
            { question: 'What is __init__ used for?', options: ['Deleting an object', 'Initializing a new object', 'Importing modules', 'Running tests'], correctIndex: 1, explanation: '__init__ initializes instance attributes.' },
            { question: 'Which relationship is usually modeled with composition?', options: ['A Student is a Person', 'A Car has an Engine', 'A Cat is an Animal', 'A Dog is a Pet'], correctIndex: 1, explanation: 'A has-a relationship is a strong candidate for composition.' },
        ],
    },
    {
        slug: 'python-production-12',
        trackSlug: 'python-mastery',
        module: 'Module 12: Production Python',
        title: '12. Testing, APIs, Concurrency and Packaging',
        duration: '50 mins',
        xp: 180,
        cohortDate: 'Master • Final',
        objectives: ['Write unit tests', 'Call APIs safely', 'Choose concurrency models', 'Package applications'],
        sections: [
            { heading: '12.1 Testing and APIs', paragraphs: ['Automated tests verify behavior and prevent regressions. API integrations require timeouts, validation, retries, and secure credential handling.'], code: 'def add(a, b):\n    return a + b\n\n# Example assertion\nassert add(2, 3) == 5' },
            { heading: '12.2 Production Readiness', paragraphs: ['Concurrency can speed independent I/O or CPU work, but introduces synchronization concerns. Package dependencies and configuration so deployments are reproducible.'] },
        ],
        labTask: 'Create a production-ready Python CLI that calls a public API, validates responses, logs failures, includes unit tests, and documents setup and usage.',
        summaryParagraphs: ['Production Python requires correctness, observability, and repeatable environments.', 'Design concurrency and dependency choices around measured workload needs.'],
        quiz: [
            { question: 'Why should API calls have timeouts?', options: ['To speed syntax', 'To avoid indefinite waiting', 'To remove validation', 'To hide errors'], correctIndex: 1, explanation: 'Timeouts prevent a slow dependency from blocking the whole process indefinitely.' },
            { question: 'What protects behavior against future regressions?', options: ['A README only', 'Automated tests', 'A larger screen', 'No error logs'], correctIndex: 1, explanation: 'Automated tests repeatedly verify required behavior.' },
        ],
    },
];
const courseContentLessons = generatedLessons;
function createUnitCheckpoint(trackSlug, weekNumber, weekLessons, allTrackLessons, isFinalWeek) {
    const track = TRACKS.find((item) => item.slug === trackSlug);
    const quiz = isFinalWeek
        ? [
            ...allTrackLessons.flatMap((lesson) => lesson.quiz.slice(0, 1)),
            ...weekLessons.flatMap((lesson) => lesson.quiz.slice(1, 2)),
        ]
        : weekLessons.flatMap((lesson) => lesson.quiz.slice(0, 2));
    const weekTitle = ACADEMY_WEEKS[weekNumber - 1].title;
    const titles = weekLessons.map((lesson) => lesson.title);
    return {
        slug: `${trackSlug}-week-${weekNumber}-checkpoint`,
        trackSlug,
        kind: 'checkpoint',
        week: weekNumber,
        unitNumber: weekNumber,
        module: isFinalWeek ? 'Final Week 3 Capstone Checkpoint' : `End-of-Week ${weekNumber} Checkpoint`,
        title: isFinalWeek
            ? `${track?.title ?? trackSlug}: Final Week 3 Capstone Checkpoint`
            : `End-of-Week ${weekNumber} Checkpoint: ${weekTitle}`,
        estimatedMinutes: isFinalWeek ? 90 : 60,
        duration: isFinalWeek ? '90 mins' : '60 mins',
        xp: isFinalWeek ? 500 : 250,
        cohortDate: `Week ${weekNumber} • ${weekTitle}`,
        objectives: [
            isFinalWeek
                ? `Integrate learning across all ${allTrackLessons.length} course modules and deliver the course capstone.`
                : `Connect and apply the ${weekLessons.length} modules in Week ${weekNumber}.`,
            isFinalWeek
                ? 'Demonstrate course-wide understanding through a scenario-based assessment and portfolio reflection.'
                : 'Demonstrate understanding through a cumulative, scenario-based assessment.',
            'Review explanations and retry the checkpoint if the 70% pass mark is not reached.',
        ],
        sections: [
            {
                heading: isFinalWeek ? 'Final Week 3 Capstone Outcomes' : `Week ${weekNumber} Learning Outcomes`,
                paragraphs: [
                    isFinalWeek
                        ? `This final assessment samples the complete ${track?.title ?? trackSlug} curriculum. Review all three weeks and apply concepts together rather than recall isolated definitions.`
                        : `This checkpoint covers ${track?.title ?? trackSlug} Week ${weekNumber}: ${weekTitle}. Connect the module concepts and explain the evidence behind your decisions.`,
                    ...(isFinalWeek ? allTrackLessons : weekLessons).map((lesson, index) => `${index + 1}. ${lesson.title}`),
                ],
            },
            {
                heading: 'Assessment Instructions',
                paragraphs: [
                    isFinalWeek
                        ? `Answer all ${quiz.length} questions. A score of 70% or higher completes the course; a lower score gives feedback and allows another attempt.`
                        : `Answer all ${quiz.length} questions. You may revisit Week ${weekNumber} lessons before submitting. A score of 70% or higher unlocks the next week; a lower score gives feedback and allows another attempt.`,
                    'Use your own notes and practice work to prepare. Assessment results complement, but do not replace, the hands-on labs and portfolio evidence.',
                ],
            },
        ],
        labTask: isFinalWeek
            ? `Final course portfolio: submit the capstone named in the final learning modules, a concise project report, evidence from at least five tests or review cases, a reflection on safety and accessibility, and a short demonstration or presentation.`
            : `Before taking this checkpoint, select one practical artifact from Week ${weekNumber} and explain how it works, what you tested, what limitation remains, and how you would improve it. Save the evidence in your course portfolio.`,
        summaryParagraphs: [
            isFinalWeek
                ? `The final assessment consolidates the full ${track?.title ?? trackSlug} pathway and evaluates the capstone alongside course-wide understanding.`
                : `Week ${weekNumber} checkpoint consolidates ${titles.join('; ')}. Revisit any topic where you cannot explain the reasoning behind an answer.`,
            isFinalWeek
                ? 'Keep the capstone and assessment evidence together for instructor review and any department-approved certificate criteria.'
                : 'After passing, continue to the next week. If you need another attempt, review feedback and practice the related concepts first.',
        ],
        quiz,
    };
}
export const LESSONS = (() => {
    const lessonsByTrack = new Map();
    for (const lesson of courseContentLessons) {
        const lessons = lessonsByTrack.get(lesson.trackSlug) ?? [];
        lessons.push(lesson);
        lessonsByTrack.set(lesson.trackSlug, lessons);
    }
    return Array.from(lessonsByTrack.entries()).flatMap(([trackSlug, trackLessons]) => {
        const unitizedLessons = [];
        for (let weekNumber = 1; weekNumber <= 3; weekNumber += 1) {
            const weekLessons = trackLessons.filter((lesson) => lesson.week === weekNumber);
            if (!weekLessons.length) continue;
            unitizedLessons.push(...weekLessons.map((lesson) => ({
                ...lesson,
                kind: 'module',
                unitNumber: weekNumber,
            })), createUnitCheckpoint(trackSlug, weekNumber, weekLessons, trackLessons, weekNumber === 3));
        }
        return unitizedLessons;
    });
})();
