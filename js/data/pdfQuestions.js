import { createLLMGenerator, getDefaultProviderConfig } from './llmQuestions.js';
import { generateHybridDistractors, evaluateDistractorQuality } from './semanticDistractors.js';
import { autoTagQuestion, validateTags, getTaxonomyForUI } from './questionTags.js';

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'also', 'among', 'because', 'before', 'between', 'could',
  'does', 'during', 'each', 'from', 'have', 'into', 'more', 'most', 'other', 'over',
  'same', 'should', 'some', 'such', 'than', 'that', 'their', 'there', 'these', 'they',
  'this', 'those', 'through', 'under', 'using', 'very', 'were', 'which', 'while', 'with',
  'would', 'your',
]);

export async function extractPdfText(file) {
  const pdfjs = await import('/public/vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = '/public/vendor/pdfjs/pdf.worker.min.mjs';
  const document = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  if (document.numPages > 80) throw new Error('CBT source PDFs are limited to 80 pages.');

  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(' '));
  }
  const text = pages.join('\n').replace(/\s+/g, ' ').trim();
  if (text.length > 300000) throw new Error('This PDF contains too much text to prepare a CBT draft in the browser.');
  if (text.length < 200) throw new Error('Could not extract enough selectable text from this PDF. Scanned PDFs need OCR first.');
  return text;
}

export function createQuestionDrafts(text, maxQuestions = 20) {
  const sentences = String(text ?? '')
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 45 && sentence.length <= 280);
  const termPool = [...new Set(
    sentences.flatMap((sentence) => sentence.match(/\b[A-Za-z][A-Za-z'-]{4,}\b/g) ?? [])
      .filter((term) => !STOP_WORDS.has(term.toLowerCase())),
  )];
  const drafts = [];

  for (const sentence of sentences) {
    if (drafts.length >= maxQuestions) break;
    const answer = (sentence.match(/\b[A-Za-z][A-Za-z'-]{5,}\b/g) ?? [])
      .find((term) => !STOP_WORDS.has(term.toLowerCase()));
    if (!answer) continue;

    const seenTerms = new Set([answer.toLowerCase()]);
    const uniqueDistractors = [];
    for (const term of termPool) {
      const normalizedTerm = term.toLowerCase();
      if (seenTerms.has(normalizedTerm)) continue;
      seenTerms.add(normalizedTerm);
      uniqueDistractors.push(term);
      if (uniqueDistractors.length === 3) break;
    }
    if (uniqueDistractors.length < 3) continue;

    const prompt = sentence.replace(new RegExp(`\\b${answer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '_____');
    const correctOption = drafts.length % 4;
    const options = uniqueDistractors.slice();
    options.splice(correctOption, 0, answer);
    drafts.push({ prompt: `Which term completes this statement? ${prompt}`, options, correctOption, sourceExcerpt: sentence });
  }

  return drafts;
}

/**
 * Enhanced question generation with LLM support
 * @param {string} text - Source text from PDF
 * @param {Object} options - Generation options
 * @param {string} options.method - 'template' | 'llm' | 'hybrid'
 * @param {Object} options.llmConfig - LLM provider configuration
 * @param {string} options.questionType - 'mcq' | 'true_false' | 'short_answer'
 * @param {number} options.maxQuestions - Maximum questions to generate
 * @param {boolean} options.useSemanticDistractors - Use semantic distractor generation
 * @param {boolean} options.autoTag - Automatically tag questions with metadata
 * @returns {Promise<Array>} Array of question drafts with metadata
 */
export async function createEnhancedQuestionDrafts(text, options = {}) {
  const {
    method = 'template',
    llmConfig = null,
    questionType = 'mcq',
    maxQuestions = 20,
    useSemanticDistractors = true,
    autoTag = true,
  } = options;

  let drafts = [];

  if (method === 'llm' || method === 'hybrid') {
    if (!llmConfig) {
      throw new Error('LLM configuration required for LLM-based generation');
    }
    drafts = await generateWithLLM(text, llmConfig, questionType, maxQuestions);
  } else {
    drafts = createQuestionDrafts(text, maxQuestions);
  }

  // Enhance with semantic distractors if requested
  if (useSemanticDistractors && drafts.length > 0) {
    drafts = await enhanceWithSemanticDistractors(drafts, text);
  }

  // Auto-tag questions
  if (autoTag) {
    drafts = drafts.map(draft => ({
      ...draft,
      tags: autoTagQuestion(draft),
    }));
  }

  // Add generation metadata
  drafts = drafts.map((draft, index) => ({
    ...draft,
    generationMethod: method,
    generationModel: llmConfig?.model || 'template',
    questionIndex: index,
    qualityScore: draft.qualityScore || calculateQualityScore(draft),
  }));

  return drafts;
}

/**
 * Generate questions using LLM
 */
async function generateWithLLM(text, llmConfig, questionType, maxQuestions) {
  const generator = createLLMGenerator(llmConfig);
  const chunks = chunkTextForLLM(text, maxQuestions);
  const allDrafts = [];

  for (const chunk of chunks) {
    if (allDrafts.length >= maxQuestions) break;
    try {
      const questions = await generator.generateQuestions(chunk, questionType, maxQuestions - allDrafts.length);
      allDrafts.push(...questions);
    } catch (error) {
      console.warn('LLM generation failed for chunk, falling back to template:', error);
      // Fallback to template for this chunk
      const fallbackDrafts = createQuestionDrafts(chunk, maxQuestions - allDrafts.length);
      allDrafts.push(...fallbackDrafts);
    }
  }

  return allDrafts.slice(0, maxQuestions);
}

/**
 * Enhance drafts with semantic distractors
 */
async function enhanceWithSemanticDistractors(drafts, sourceText) {
  const enhanced = [];

  for (const draft of drafts) {
    const { options, correctOption, prompt } = draft;
    const correctAnswer = options[correctOption];
    const distractors = options.filter((_, i) => i !== correctOption);

    try {
      const result = generateHybridDistractors(correctAnswer, prompt, sourceText, distractors, 3);
      const newOptions = [...result.distractors];
      const newCorrectIndex = Math.floor(Math.random() * 4);
      newOptions.splice(newCorrectIndex, 0, correctAnswer);

      enhanced.push({
        ...draft,
        options: newOptions,
        correctOption: newCorrectIndex,
        distractorQuality: result.evaluation,
        distractorMethod: result.method,
      });
    } catch (error) {
      console.warn('Semantic distractor generation failed, keeping original:', error);
      enhanced.push(draft);
    }
  }

  return enhanced;
}

/**
 * Chunk text for LLM processing (respect token limits)
 */
function chunkTextForLLM(text, maxQuestions) {
  // Rough estimate: 1 question per ~500 chars, max ~3000 chars per chunk
  const targetChunkSize = 3000;
  const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z0-9])/);
  const chunks = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    if (currentChunk.length + sentence.length > targetChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.trim());
      currentChunk = sentence;
    } else {
      currentChunk += (currentChunk ? ' ' : '') + sentence;
    }
  }
  if (currentChunk) chunks.push(currentChunk.trim());

  return chunks.length > 0 ? chunks : [text.substring(0, targetChunkSize)];
}

/**
 * Calculate quality score for a question draft
 */
function calculateQualityScore(draft) {
  let score = 0.5; // Base score

  // Prompt quality
  if (draft.prompt && draft.prompt.length > 20) score += 0.1;
  if (draft.prompt && !draft.prompt.includes('_____')) score += 0.1; // Not just fill-in-blank

  // Options quality
  if (draft.options && draft.options.length === 4) score += 0.1;
  const optionLengths = draft.options?.map(o => o.length) || [];
  const avgLength = optionLengths.reduce((a, b) => a + b, 0) / optionLengths.length;
  if (avgLength > 5 && avgLength < 100) score += 0.1;

  // Distractor quality (if available)
  if (draft.distractorQuality) {
    score += draft.distractorQuality.overall * 0.2;
  }

  // Source excerpt
  if (draft.sourceExcerpt && draft.sourceExcerpt.length > 30) score += 0.1;

  return Math.min(Math.max(score, 0), 1);
}

/**
 * Get available generation methods for UI
 */
export function getGenerationMethods() {
  return [
    { value: 'template', label: 'Template-based (Fast)', description: 'Extract key terms from text, create fill-in-the-blank questions' },
    { value: 'llm', label: 'LLM-based (Intelligent)', description: 'Use AI to generate diverse question types with explanations' },
    { value: 'hybrid', label: 'Hybrid (Best Quality)', description: 'Combine template extraction with LLM refinement' },
  ];
}

/**
 * Get question types for UI
 */
export function getQuestionTypes() {
  return [
    { value: 'mcq', label: 'Multiple Choice', description: 'Single correct answer with 3 distractors' },
    { value: 'true_false', label: 'True/False', description: 'Statement verification questions' },
    { value: 'short_answer', label: 'Short Answer', description: 'Brief written responses' },
  ];
}

/**
 * Validate question draft before saving
 */
export function validateQuestionDraft(draft) {
  const errors = [];

  if (!draft.prompt || draft.prompt.trim().length < 10) {
    errors.push('Question prompt is too short');
  }

  if (!draft.options || draft.options.length < 2) {
    errors.push('At least 2 options required');
  }

  if (typeof draft.correctOption !== 'number' || draft.correctOption < 0 || draft.correctOption >= (draft.options?.length || 0)) {
    errors.push('Invalid correct option index');
  }

  // Check for duplicate options
  const uniqueOptions = new Set(draft.options?.map(o => o.trim().toLowerCase()) || []);
  if (uniqueOptions.size !== draft.options?.length) {
    errors.push('Duplicate options detected');
  }

  // Validate tags if present
  if (draft.tags) {
    const tagValidation = validateTags(draft.tags);
    if (!tagValidation.valid) {
      errors.push(...tagValidation.errors);
    }
  }

  return { valid: errors.length === 0, errors };
}

export { getTaxonomyForUI, autoTagQuestion, validateTags };
