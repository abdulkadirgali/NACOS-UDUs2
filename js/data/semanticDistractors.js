/**
 * Semantic Distractor Generation for CBT Questions
 * Uses embeddings and semantic analysis to create plausible but incorrect options
 */

// Simple in-memory cache for embeddings
const embeddingCache = new Map();

/**
 * Generate embeddings for text using a local or API-based model
 * This is a placeholder - in production, you'd use a real embedding model
 */
export async function getEmbeddings(texts, provider = 'local') {
  const cacheKey = `${provider}:${JSON.stringify(texts)}`;
  if (embeddingCache.has(cacheKey)) {
    return embeddingCache.get(cacheKey);
  }

  let embeddings;

  if (provider === 'local') {
    // Use a simple TF-IDF based approach for local semantic similarity
    embeddings = await computeTFIDFEmbeddings(texts);
  } else if (provider === 'openai') {
    // Would call OpenAI embeddings API
    embeddings = await getOpenAIEmbeddings(texts);
  } else if (provider === 'transformers') {
    // Would use transformers.js or similar
    embeddings = await getTransformersEmbeddings(texts);
  } else {
    // Fallback to simple word overlap
    embeddings = await computeWordOverlapEmbeddings(texts);
  }

  embeddingCache.set(cacheKey, embeddings);
  return embeddings;
}

/**
 * Compute TF-IDF based embeddings for semantic similarity
 */
async function computeTFIDFEmbeddings(texts) {
  // Simple TF-IDF implementation
  const documents = texts.map(t => tokenize(t.toLowerCase()));
  const vocab = new Set();
  documents.forEach(doc => doc.forEach(token => vocab.add(token)));
  const vocabArray = Array.from(vocab);

  // Compute IDF
  const docCount = documents.length;
  const idf = {};
  vocabArray.forEach(term => {
    const docFreq = documents.filter(doc => doc.includes(term)).length;
    idf[term] = Math.log(docCount / (docFreq + 1)) + 1;
  });

  // Compute TF-IDF vectors
  return documents.map(doc => {
    const tf = {};
    doc.forEach(term => { tf[term] = (tf[term] || 0) + 1; });
    const maxTf = Math.max(...Object.values(tf), 1);

    return vocabArray.map(term => (tf[term] / maxTf) * (idf[term] || 0));
  });
}

/**
 * Compute simple word overlap embeddings (fallback)
 */
async function computeWordOverlapEmbeddings(texts) {
  const documents = texts.map(t => new Set(tokenize(t.toLowerCase())));
  const vocab = new Set();
  documents.forEach(doc => doc.forEach(token => vocab.add(token)));
  const vocabArray = Array.from(vocab);

  return documents.map(doc => {
    return vocabArray.map(term => doc.has(term) ? 1 : 0);
  });
}

/**
 * Tokenize text into words
 */
function tokenize(text) {
  return text
    .replace(/[^\w\s]/g, ' ')
    .split(/\s+/)
    .filter(t => t.length > 2)
    .filter(t => !STOP_WORDS.has(t));
}

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'as', 'is', 'was', 'are', 'were', 'been', 'be', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'may', 'might', 'must',
  'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we', 'they',
  'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'her', 'its', 'our', 'their',
  'what', 'which', 'who', 'whom', 'whose', 'where', 'when', 'why', 'how',
  'about', 'after', 'again', 'also', 'among', 'because', 'before', 'between', 'could',
  'does', 'during', 'each', 'from', 'have', 'into', 'more', 'most', 'other', 'over',
  'same', 'should', 'some', 'such', 'than', 'that', 'their', 'there', 'these', 'they',
  'this', 'those', 'through', 'under', 'using', 'very', 'were', 'which', 'while', 'with',
  'would', 'your',
]);

/**
 * Cosine similarity between two vectors
 */
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Generate semantic distractors for a question
 * @param {string} correctAnswer - The correct answer
 * @param {string} questionContext - The question stem/context
 * @param {string[]} candidatePool - Pool of candidate distractors from source material
 * @param {number} numDistractors - Number of distractors needed (default 3)
 * @param {Object} options - Configuration options
 */
export async function generateSemanticDistractors(
  correctAnswer,
  questionContext,
  candidatePool,
  numDistractors = 3,
  options = {}
) {
  const {
    similarityThreshold = 0.3,  // Minimum similarity to be considered related
    maxSimilarity = 0.85,       // Maximum similarity (too similar = confusing)
    embeddingProvider = 'local',
    includeContext = true,
  } = options;

  if (candidatePool.length < numDistractors) {
    // Fallback: return what we have, padded with generic distractors
    return candidatePool.slice(0, numDistractors).concat(
      Array(numDistractors - candidatePool.length).fill('None of the above')
    );
  }

  // Prepare texts for embedding
  const textsToEmbed = [
    correctAnswer,
    ...candidatePool,
  ];

  if (includeContext) {
    textsToEmbed.push(questionContext);
  }

  const embeddings = await getEmbeddings(textsToEmbed, embeddingProvider);
  const correctEmbedding = embeddings[0];
  const candidateEmbeddings = embeddings.slice(1, 1 + candidatePool.length);
  const contextEmbedding = includeContext ? embeddings[embeddings.length - 1] : null;

  // Score candidates
  const scoredCandidates = candidatePool.map((candidate, index) => {
    const similarityToCorrect = cosineSimilarity(correctEmbedding, candidateEmbeddings[index]);
    const similarityToContext = contextEmbedding
      ? cosineSimilarity(contextEmbedding, candidateEmbeddings[index])
      : 0;

    // Good distractors are:
    // - Somewhat related to the correct answer (semantic similarity)
    // - Related to the question context
    // - But NOT too similar to the correct answer (would be confusing)
    const score = similarityToContext * 0.6 + similarityToCorrect * 0.4;

    return {
      candidate,
      similarityToCorrect,
      similarityToContext,
      score,
    };
  });

  // Filter: remove too-similar and not-similar-enough
  const filtered = scoredCandidates.filter(c =>
    c.similarityToCorrect >= similarityThreshold &&
    c.similarityToCorrect <= maxSimilarity
  );

  // Sort by score (best distractors first)
  filtered.sort((a, b) => b.score - a.score);

  // Take top N
  const selected = filtered.slice(0, numDistractors).map(f => f.candidate);

  // If not enough, pad with remaining candidates
  if (selected.length < numDistractors) {
    const remaining = scoredCandidates
      .filter(c => !selected.includes(c.candidate))
      .slice(0, numDistractors - selected.length)
      .map(c => c.candidate);
    selected.push(...remaining);
  }

  return selected;
}

/**
 * Generate distractors using common misconception patterns
 * This creates distractors based on typical student errors
 */
export function generateMisconceptionDistractors(correctAnswer, questionType, domain) {
  const distractors = [];

  // Type-specific misconception patterns
  const patterns = {
    definition: [
      // Confuse with similar term
      () => `A related but incorrect term: ${correctAnswer}ism`,
      // Reverse the definition
      () => `The opposite of ${correctAnswer}`,
      // Over-generalize
      () => `A broader category that includes ${correctAnswer}`,
      // Under-specify
      () => `A specific instance of ${correctAnswer}`,
    ],
    fact: [
      // Wrong number/date
      () => correctAnswer.replace(/\d+/g, (m) => String(parseInt(m) + 1)),
      // Confuse with similar fact
      () => `A commonly confused alternative to ${correctAnswer}`,
      // Outdated information
      () => `An outdated version of ${correctAnswer}`,
    ],
    concept: [
      // Confuse cause/effect
      () => `The cause of ${correctAnswer}`,
      () => `The effect of ${correctAnswer}`,
      // Confuse part/whole
      () => `A component of ${correctAnswer}`,
      () => `The system containing ${correctAnswer}`,
    ],
    procedure: [
      // Wrong step order
      () => `A step that comes before ${correctAnswer}`,
      () => `A step that comes after ${correctAnswer}`,
      // Missing step
      () => `An incomplete version of ${correctAnswer}`,
      // Extra step
      () => `An extended version of ${correctAnswer}`,
    ],
  };

  const typePatterns = patterns[questionType] || patterns.fact;

  for (const pattern of typePatterns) {
    if (distractors.length >= 3) break;
    try {
      const distractor = pattern();
      if (distractor && distractor !== correctAnswer && distractor.length > 2) {
        distractors.push(distractor);
      }
    } catch {
      // Skip failed patterns
    }
  }

  return distractors;
}

/**
 * Hybrid distractor generation: combines semantic + misconception + template
 */
export async function generateHybridDistractors(
  correctAnswer,
  questionContext,
  candidatePool,
  questionType = 'fact',
  domain = 'general',
  numDistractors = 3
) {
  const allDistractors = new Set();

  // 1. Semantic distractors (from source material)
  const semantic = await generateSemanticDistractors(
    correctAnswer,
    questionContext,
    candidatePool,
    numDistractors
  );
  semantic.forEach(d => allDistractors.add(d));

  // 2. Misconception-based distractors
  const misconception = generateMisconceptionDistractors(correctAnswer, questionType, domain);
  misconception.forEach(d => allDistractors.add(d));

  // 3. Template-based distractors (from pdfQuestions.js approach)
  const template = candidatePool
    .filter(c => c.toLowerCase() !== correctAnswer.toLowerCase())
    .slice(0, numDistractors);
  template.forEach(d => allDistractors.add(d));

  // Convert to array and limit
  return Array.from(allDistractors).slice(0, numDistractors);
}

/**
 * Evaluate distractor quality
 */
export function evaluateDistractorQuality(correctAnswer, distractors, questionContext) {
  const results = distractors.map(distractor => {
    let score = 0;
    const issues = [];

    // Length check
    if (distractor.length < 3) {
      score -= 20;
      issues.push('Too short');
    } else if (distractor.length > 240) {
      score -= 10;
      issues.push('Too long');
    } else {
      score += 10;
    }

    // Similarity to correct answer (should be different but not completely unrelated)
    const wordOverlap = computeWordOverlap(correctAnswer, distractor);
    if (wordOverlap > 0.7) {
      score -= 15;
      issues.push('Too similar to correct answer');
    } else if (wordOverlap < 0.1) {
      score -= 10;
      issues.push('Completely unrelated');
    } else {
      score += 15;
    }

    // Plausibility (does it look like a real answer?)
    if (looksPlausible(distractor, questionContext)) {
      score += 15;
    } else {
      score -= 10;
      issues.push('Implausible');
    }

    // Grammar/capitalization consistency
    if (isConsistentStyle(correctAnswer, distractor)) {
      score += 10;
    } else {
      score -= 5;
      issues.push('Inconsistent style');
    }

    return { distractor, score: Math.max(0, Math.min(100, score + 50)), issues };
  });

  return results;
}

function computeWordOverlap(text1, text2) {
  const words1 = new Set(tokenize(text1.toLowerCase()));
  const words2 = new Set(tokenize(text2.toLowerCase()));
  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);
  return union.size > 0 ? intersection.size / union.size : 0;
}

function looksPlausible(distractor, context) {
  // Simple heuristics for plausibility
  const contextWords = new Set(tokenize(context.toLowerCase()));
  const distractorWords = tokenize(distractor.toLowerCase());

  // At least some words should relate to context
  const relatedWords = distractorWords.filter(w => contextWords.has(w));
  return relatedWords.length > 0 || distractorWords.length >= 2;
}

function isConsistentStyle(correct, distractor) {
  const correctCaps = correct[0] === correct[0].toUpperCase();
  const distractorCaps = distractor[0] === distractor[0].toUpperCase();
  return correctCaps === distractorCaps;
}

/**
 * Clear embedding cache
 */
export function clearEmbeddingCache() {
  embeddingCache.clear();
}