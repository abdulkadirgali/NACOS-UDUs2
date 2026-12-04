/**
 * LLM-based Question Generation for CBT
 * Supports multiple providers: OpenAI, Azure OpenAI, Anthropic, Local models
 */

const DEFAULT_PROVIDER_CONFIG = {
  openai: {
    apiEndpoint: 'https://api.openai.com/v1/chat/completions',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    defaultModel: 'gpt-4o-mini',
    headers: (apiKey) => ({
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    }),
    requestBody: (model, messages, params) => ({
      model,
      messages,
      temperature: params.temperature ?? 0.3,
      max_tokens: params.max_tokens ?? 4000,
      response_format: { type: 'json_object' },
    }),
    parseResponse: (data) => data.choices[0]?.message?.content,
  },
  azure_openai: {
    apiEndpoint: '', // Must be configured per deployment
    models: [],
    defaultModel: '',
    headers: (apiKey) => ({
      'api-key': apiKey,
      'Content-Type': 'application/json',
    }),
    requestBody: (model, messages, params) => ({
      model,
      messages,
      temperature: params.temperature ?? 0.3,
      max_tokens: params.max_tokens ?? 4000,
      response_format: { type: 'json_object' },
    }),
    parseResponse: (data) => data.choices[0]?.message?.content,
  },
  anthropic: {
    apiEndpoint: 'https://api.anthropic.com/v1/messages',
    models: ['claude-3-5-sonnet-20241022', 'claude-3-5-haiku-20241022', 'claude-3-opus-20240229'],
    defaultModel: 'claude-3-5-sonnet-20241022',
    headers: (apiKey) => ({
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'Content-Type': 'application/json',
    }),
    requestBody: (model, messages, params) => {
      const systemMessage = messages.find(m => m.role === 'system');
      const userMessages = messages.filter(m => m.role !== 'system');
      return {
        model,
        system: systemMessage?.content ?? '',
        messages: userMessages,
        temperature: params.temperature ?? 0.3,
        max_tokens: params.max_tokens ?? 4000,
      };
    },
    parseResponse: (data) => data.content[0]?.text,
  },
  local: {
    apiEndpoint: 'http://localhost:11434/api/chat', // Ollama default
    models: [],
    defaultModel: 'llama3.1',
    headers: () => ({
      'Content-Type': 'application/json',
    }),
    requestBody: (model, messages, params) => ({
      model,
      messages,
      stream: false,
      options: {
        temperature: params.temperature ?? 0.3,
        num_predict: params.max_tokens ?? 4000,
        format: 'json',
      },
    }),
    parseResponse: (data) => data.message?.content,
  },
  custom: {
    apiEndpoint: '', // Must be configured
    models: [],
    defaultModel: '',
    headers: (apiKey) => ({
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    }),
    requestBody: (model, messages, params) => ({
      model,
      messages,
      temperature: params.temperature ?? 0.3,
      max_tokens: params.max_tokens ?? 4000,
    }),
    parseResponse: (data) => data.choices?.[0]?.message?.content ?? data.content?.[0]?.text ?? data.response,
  },
};

export class LLMQuestionGenerator {
  constructor(providerConfig) {
    this.providerConfig = providerConfig;
    this.config = DEFAULT_PROVIDER_CONFIG[providerConfig.provider_type] ?? DEFAULT_PROVIDER_CONFIG.custom;
    if (!this.config) {
      throw new Error(`Unsupported provider type: ${providerConfig.provider_type}`);
    }
  }

  /**
   * Generate questions from source text using LLM
   */
  async generateQuestions(sourceText, promptTemplate, parameters = {}) {
    const numQuestions = parameters.numQuestions ?? 10;
    const maxTextLength = 15000; // Limit context window

    // Truncate source text if too long
    const truncatedText = sourceText.length > maxTextLength
      ? sourceText.slice(0, maxTextLength) + '\n\n[Text truncated for length...]'
      : sourceText;

    // Build messages
    const messages = [
      { role: 'system', content: promptTemplate.system_prompt },
      { role: 'user', content: promptTemplate.user_prompt_template
        .replace('{{source_text}}', truncatedText)
        .replace('{{num_questions}}', String(numQuestions)) },
    ];

    // Prepare request
    const model = this.providerConfig.model_name ?? this.config.defaultModel;
    const requestBody = this.config.requestBody(model, messages, parameters);
    const headers = this.config.headers(this.providerConfig.api_key_encrypted);

    const response = await fetch(this.providerConfig.api_endpoint ?? this.config.apiEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();
    const content = this.config.parseResponse(data);

    if (!content) {
      throw new Error('Empty response from LLM');
    }

    // Parse JSON response
    let questions;
    try {
      questions = JSON.parse(content);
    } catch (e) {
      // Try to extract JSON from markdown code blocks
      const jsonMatch = content.match(/```(?:json)?\s*(\[[\s\S]*?\])\s*```/);
      if (jsonMatch) {
        questions = JSON.parse(jsonMatch[1]);
      } else {
        throw new Error(`Failed to parse LLM response as JSON: ${e.message}`);
      }
    }

    // Validate and normalize questions
    return this.validateQuestions(questions, promptTemplate.supported_question_types);
  }

  /**
   * Validate and normalize generated questions
   */
  validateQuestions(questions, supportedTypes) {
    if (!Array.isArray(questions)) {
      throw new Error('LLM response must be an array of questions');
    }

    const validated = [];
    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];

      // Required fields
      if (!q.prompt || typeof q.prompt !== 'string' || q.prompt.trim().length < 10) {
        console.warn(`Question ${i + 1}: Invalid or missing prompt`);
        continue;
      }

      if (!Array.isArray(q.options) || q.options.length !== 4) {
        console.warn(`Question ${i + 1}: Must have exactly 4 options`);
        continue;
      }

      if (typeof q.correctOption !== 'number' || q.correctOption < 0 || q.correctOption > 3) {
        console.warn(`Question ${i + 1}: Invalid correctOption (must be 0-3)`);
        continue;
      }

      // Validate options
      const validOptions = q.options.every(opt => typeof opt === 'string' && opt.trim().length > 0 && opt.trim().length <= 240);
      if (!validOptions) {
        console.warn(`Question ${i + 1}: Invalid options`);
        continue;
      }

      // Normalize question
      validated.push({
        prompt: q.prompt.trim(),
        options: q.options.map(opt => opt.trim()),
        correctOption: q.correctOption,
        explanation: q.explanation ? q.explanation.trim() : '',
        topic: q.topic ? q.topic.trim() : null,
        difficulty: ['easy', 'medium', 'hard'].includes(q.difficulty) ? q.difficulty : 'medium',
        bloomLevel: ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'].includes(q.bloomLevel)
          ? q.bloomLevel : 'understand',
        learningObjective: q.learningObjective ? q.learningObjective.trim() : null,
        generationMethod: 'llm',
        generationModel: this.providerConfig.model_name ?? this.config.defaultModel,
        qualityScore: q.qualityScore ?? null,
        sourceExcerpt: q.sourceExcerpt ? q.sourceExcerpt.trim() : null,
      });
    }

    if (validated.length === 0) {
      throw new Error('No valid questions generated');
    }

    return validated;
  }

  /**
   * Test provider connection
   */
  async testConnection() {
    const messages = [
      { role: 'system', content: 'You are a helpful assistant.' },
      { role: 'user', content: 'Reply with "OK" if you can receive this message.' },
    ];

    const model = this.providerConfig.model_name ?? this.config.defaultModel;
    const requestBody = this.config.requestBody(model, messages, { max_tokens: 10 });
    const headers = this.config.headers(this.providerConfig.api_key_encrypted);

    try {
      const response = await fetch(this.providerConfig.api_endpoint ?? this.config.apiEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
      });

      return response.ok;
    } catch {
      return false;
    }
  }
}

/**
 * Factory function to create generator from provider config
 */
export function createLLMGenerator(providerConfig) {
  return new LLMQuestionGenerator(providerConfig);
}

/**
 * Get default provider configuration for a provider type
 */
export function getDefaultProviderConfig(providerType) {
  const defaults = {
    openai: { provider_type: 'openai', api_endpoint: 'https://api.openai.com/v1/chat/completions', model_name: 'gpt-4o-mini' },
    azure_openai: { provider_type: 'azure_openai', api_endpoint: '', model_name: '' },
    anthropic: { provider_type: 'anthropic', api_endpoint: 'https://api.anthropic.com/v1/messages', model_name: 'claude-3-5-sonnet-20241022' },
    local: { provider_type: 'local', api_endpoint: 'http://localhost:11434/api/chat', model_name: 'llama3.1' },
    custom: { provider_type: 'custom', api_endpoint: '', model_name: '' },
  };
  return defaults[providerType] ?? defaults.custom;
}