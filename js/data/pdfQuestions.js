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
