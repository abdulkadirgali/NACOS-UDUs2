/**
 * Question Tagging System for CBT
 * Provides standardized taxonomies and auto-tagging capabilities
 */

// Standard topic taxonomy (extensible)
export const TOPIC_TAXONOMY = {
  'Computer Science': [
    'Programming Fundamentals',
    'Data Structures',
    'Algorithms',
    'Object-Oriented Programming',
    'Functional Programming',
    'Software Engineering',
    'Database Systems',
    'Operating Systems',
    'Computer Networks',
    'Computer Architecture',
    'Theory of Computation',
    'Compiler Design',
    'Artificial Intelligence',
    'Machine Learning',
    'Computer Graphics',
    'Human-Computer Interaction',
    'Cybersecurity',
    'Cryptography',
    'Distributed Systems',
    'Cloud Computing',
  ],
  'Software Engineering': [
    'Requirements Engineering',
    'Software Design',
    'Software Testing',
    'Software Maintenance',
    'Configuration Management',
    'Project Management',
    'Agile Methodologies',
    'DevOps',
    'Code Quality',
    'Architecture Patterns',
    'API Design',
    'Microservices',
  ],
  'Cybersecurity': [
    'Network Security',
    'Application Security',
    'Cryptography',
    'Identity & Access Management',
    'Threat Modeling',
    'Incident Response',
    'Security Operations',
    'Compliance & Governance',
    'Penetration Testing',
    'Malware Analysis',
  ],
  'Data Science': [
    'Statistics',
    'Data Visualization',
    'Data Mining',
    'Big Data',
    'Predictive Modeling',
    'Natural Language Processing',
    'Computer Vision',
    'Time Series Analysis',
    'Experimental Design',
  ],
  'Mathematics': [
    'Discrete Mathematics',
    'Linear Algebra',
    'Calculus',
    'Probability',
    'Statistics',
    'Graph Theory',
    'Number Theory',
    'Logic',
  ],
  'General': [
    'Fundamentals',
    'Concepts',
    'Principles',
    'Applications',
    'Best Practices',
    'Case Studies',
  ],
};

// Flattened topic list for easy searching
export const ALL_TOPICS = Object.entries(TOPIC_TAXONOMY).flatMap(([category, topics]) =>
  topics.map(topic => ({ category, topic, full: `${category} > ${topic}` }))
);

// Difficulty levels with descriptions
export const DIFFICULTY_LEVELS = {
  easy: {
    label: 'Easy',
    description: 'Recall of facts, basic concepts, simple application',
    bloomLevels: ['remember', 'understand'],
    estimatedTimeSeconds: 30,
  },
  medium: {
    label: 'Medium',
    description: 'Application of concepts, analysis, comparison',
    bloomLevels: ['understand', 'apply', 'analyze'],
    estimatedTimeSeconds: 60,
  },
  hard: {
    label: 'Hard',
    description: 'Synthesis, evaluation, complex problem solving',
    bloomLevels: ['analyze', 'evaluate', 'create'],
    estimatedTimeSeconds: 120,
  },
};

// Bloom's Taxonomy levels
export const BLOOM_LEVELS = {
  remember: {
    label: 'Remember',
    description: 'Recall facts, terms, basic concepts',
    verbs: ['define', 'list', 'identify', 'recall', 'recognize', 'state', 'name', 'match'],
    weight: 1,
  },
  understand: {
    label: 'Understand',
    description: 'Explain ideas, concepts, interpret information',
    verbs: ['explain', 'describe', 'summarize', 'interpret', 'classify', 'compare', 'paraphrase'],
    weight: 2,
  },
  apply: {
    label: 'Apply',
    description: 'Use information in new situations, solve problems',
    verbs: ['apply', 'demonstrate', 'calculate', 'solve', 'use', 'execute', 'implement', 'show'],
    weight: 3,
  },
  analyze: {
    label: 'Analyze',
    description: 'Draw connections, organize, differentiate',
    verbs: ['analyze', 'differentiate', 'organize', 'attribute', 'distinguish', 'examine', 'investigate'],
    weight: 4,
  },
  evaluate: {
    label: 'Evaluate',
    description: 'Justify decisions, critique, assess value',
    verbs: ['evaluate', 'justify', 'critique', 'assess', 'defend', 'judge', 'argue', 'support'],
    weight: 5,
  },
  create: {
    label: 'Create',
    description: 'Produce new work, generate, plan, design',
    verbs: ['create', 'design', 'construct', 'develop', 'formulate', 'generate', 'plan', 'produce'],
    weight: 6,
  },
};

// Learning objective templates by Bloom's level
export const LEARNING_OBJECTIVE_TEMPLATES = {
  remember: [
    'Recall the definition of {concept}',
    'Identify the key characteristics of {concept}',
    'List the {number} components of {concept}',
    'Recognize {concept} from a description',
  ],
  understand: [
    'Explain the concept of {concept} in your own words',
    'Describe how {concept} relates to {related_concept}',
    'Summarize the main idea of {topic}',
    'Classify {examples} into {categories}',
  ],
  apply: [
    'Apply {concept} to solve {problem_type}',
    'Calculate {metric} using {formula}',
    'Demonstrate the use of {tool/technique} for {task}',
    'Implement {algorithm} for {use_case}',
  ],
  analyze: [
    'Analyze the relationship between {concept1} and {concept2}',
    'Differentiate between {concept1} and {concept2}',
    'Examine the causes of {phenomenon}',
    'Investigate the impact of {factor} on {outcome}',
  ],
  evaluate: [
    'Evaluate the effectiveness of {approach} for {problem}',
    'Justify the choice of {method} over {alternative}',
    'Critique the argument that {claim}',
    'Assess the validity of {conclusion} given {evidence}',
  ],
  create: [
    'Design a {solution} for {problem}',
    'Develop a {plan/strategy} to achieve {goal}',
    'Construct a {model/argument} that demonstrates {concept}',
    'Formulate a hypothesis for {research_question}',
  ],
};

/**
 * Auto-detect topic from question text
 */
export function detectTopic(questionText, options = []) {
  const text = (questionText + ' ' + options.join(' ')).toLowerCase();
  let bestMatch = { category: 'General', topic: 'Fundamentals', score: 0 };

  for (const { category, topic, full } of ALL_TOPICS) {
    const keywords = topic.toLowerCase().split(/\s+/);
    let score = 0;

    for (const keyword of keywords) {
      if (keyword.length > 3 && text.includes(keyword)) {
        score += keyword.length; // Longer matches = more specific
      }
    }

    // Check category keywords too
    const categoryKeywords = category.toLowerCase().split(/\s+/);
    for (const keyword of categoryKeywords) {
      if (keyword.length > 3 && text.includes(keyword)) {
        score += keyword.length * 0.5;
      }
    }

    if (score > bestMatch.score) {
      bestMatch = { category, topic, score };
    }
  }

  return bestMatch.topic !== 'Fundamentals' ? bestMatch : { category: 'General', topic: 'Fundamentals', score: 0 };
}

/**
 * Auto-detect difficulty from question characteristics
 */
export function detectDifficulty(questionText, options = [], bloomLevel = 'understand') {
  const text = questionText.toLowerCase();
  let score = 0;

  // Bloom's level weight
  score += BLOOM_LEVELS[bloomLevel]?.weight || 2;

  // Question length (longer = more complex)
  score += Math.min(questionText.length / 100, 3);

  // Complexity indicators
  const complexityMarkers = [
    'analyze', 'evaluate', 'compare', 'contrast', 'differentiate',
    'justify', 'critique', 'assess', 'design', 'create', 'develop',
    'synthesize', 'formulate', 'construct', 'investigate',
  ];
  for (const marker of complexityMarkers) {
    if (text.includes(marker)) score += 2;
  }

  // Simplicity indicators
  const simplicityMarkers = [
    'define', 'list', 'identify', 'recall', 'state', 'name', 'what is',
    'which of the following', 'true or false',
  ];
  for (const marker of simplicityMarkers) {
    if (text.includes(marker)) score -= 1;
  }

  // Option complexity
  const avgOptionLength = options.reduce((sum, o) => sum + o.length, 0) / options.length;
  score += avgOptionLength / 50;

  // Map score to difficulty
  if (score <= 3) return 'easy';
  if (score <= 6) return 'medium';
  return 'hard';
}

/**
 * Auto-detect Bloom's level from question text
 */
export function detectBloomLevel(questionText) {
  const text = questionText.toLowerCase();
  let bestLevel = 'understand';
  let bestScore = 0;

  for (const [level, data] of Object.entries(BLOOM_LEVELS)) {
    let score = 0;
    for (const verb of data.verbs) {
      if (text.includes(verb)) {
        score += data.weight;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLevel = level;
    }
  }

  return bestLevel;
}

/**
 * Generate learning objective from question
 */
export function generateLearningObjective(questionText, bloomLevel, topic) {
  const templates = LEARNING_OBJECTIVE_TEMPLATES[bloomLevel] || LEARNING_OBJECTIVE_TEMPLATES.understand;
  const template = templates[Math.floor(Math.random() * templates.length)];

  // Extract key concept from question (simple heuristic)
  const conceptMatch = questionText.match(/(?:what is|define|explain|describe|calculate|analyze|evaluate|design)\s+(?:the\s+)?([^.?]+)/i);
  const concept = conceptMatch ? conceptMatch[1].trim() : topic;

  return template
    .replace('{concept}', concept)
    .replace('{topic}', topic)
    .replace('{number}', '3')
    .replace('{related_concept}', 'related concepts')
    .replace('{problem_type}', 'related problems')
    .replace('{formula}', 'appropriate formulas')
    .replace('{tool/technique}', 'standard techniques')
    .replace('{algorithm}', 'appropriate algorithms')
    .replace('{use_case}', 'practical scenarios')
    .replace('{concept1}', concept)
    .replace('{concept2}', 'related concepts')
    .replace('{phenomenon}', 'the phenomenon')
    .replace('{factor}', 'key factors')
    .replace('{outcome}', 'outcomes')
    .replace('{approach}', 'the approach')
    .replace('{problem}', 'the problem')
    .replace('{method}', 'the method')
    .replace('{alternative}', 'alternatives')
    .replace('{claim}', 'the claim')
    .replace('{conclusion}', 'the conclusion')
    .replace('{evidence}', 'the evidence')
    .replace('{solution}', 'a solution')
    .replace('{goal}', 'the goal')
    .replace('{model/argument}', 'a model')
    .replace('{research_question}', 'the research question');
}

/**
 * Full auto-tagging pipeline
 */
export function autoTagQuestion(question) {
  const { prompt, options = [] } = question;

  const bloomLevel = detectBloomLevel(prompt);
  const difficulty = detectDifficulty(prompt, options, bloomLevel);
  const topicMatch = detectTopic(prompt, options);
  const learningObjective = generateLearningObjective(prompt, bloomLevel, topicMatch.topic);

  return {
    topic: topicMatch.topic,
    topicCategory: topicMatch.category,
    difficulty,
    bloomLevel,
    learningObjective,
    confidence: {
      topic: Math.min(topicMatch.score / 20, 1),
      difficulty: 0.7, // Heuristic-based
      bloomLevel: bestScore > 0 ? 0.8 : 0.5,
    },
  };
}

/**
 * Validate tag consistency
 */
export function validateTags(tags) {
  const errors = [];

  if (tags.difficulty && !DIFFICULTY_LEVELS[tags.difficulty]) {
    errors.push(`Invalid difficulty: ${tags.difficulty}`);
  }

  if (tags.bloomLevel && !BLOOM_LEVELS[tags.bloomLevel]) {
    errors.push(`Invalid Bloom's level: ${tags.bloomLevel}`);
  }

  if (tags.topic) {
    const validTopic = ALL_TOPICS.some(t => t.topic === tags.topic);
    if (!validTopic) {
      errors.push(`Unknown topic: ${tags.topic}`);
    }
  }

  // Check difficulty-Bloom consistency
  if (tags.difficulty && tags.bloomLevel) {
    const allowedBloom = DIFFICULTY_LEVELS[tags.difficulty].bloomLevels;
    if (!allowedBloom.includes(tags.bloomLevel)) {
      errors.push(`Difficulty "${tags.difficulty}" typically doesn't match Bloom's level "${tags.bloomLevel}"`);
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Get topic suggestions based on partial input
 */
export function getTopicSuggestions(query, limit = 10) {
  const lowerQuery = query.toLowerCase();
  return ALL_TOPICS
    .filter(({ topic, category }) =>
      topic.toLowerCase().includes(lowerQuery) ||
      category.toLowerCase().includes(lowerQuery)
    )
    .slice(0, limit)
    .map(({ category, topic, full }) => ({ category, topic, full }));
}

/**
 * Export taxonomy for UI components
 */
export function getTaxonomyForUI() {
  return {
    topics: TOPIC_TAXONOMY,
    difficulties: Object.entries(DIFFICULTY_LEVELS).map(([key, value]) => ({ value: key, ...value })),
    bloomLevels: Object.entries(BLOOM_LEVELS).map(([key, value]) => ({ value: key, ...value })),
  };
}