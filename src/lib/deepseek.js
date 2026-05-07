// DeepSeek API client — V4 generation
// Endpoint: https://api.deepseek.com/v1/chat/completions
//
// Available models (as of April 2026):
// - deepseek-v4-pro    : 1.6T params (49B active), frontier-tier, 1M context
// - deepseek-v4-flash  : 284B params (13B active), fast, 1M context
//
// Both V4 models support a `thinking_mode` parameter:
// - "non-thinking" : direct response, fastest
// - "thinking"     : chain-of-thought before answering, higher accuracy
// - "thinking-max" : maximum reasoning depth, slowest but most accurate
//
// Legacy aliases (DEPRECATED Jul 24, 2026):
// - deepseek-chat     → routes to deepseek-v4-flash (non-thinking)
// - deepseek-reasoner → routes to deepseek-v4-flash (thinking)

const ENDPOINT = 'https://api.deepseek.com/v1/chat/completions';

export const MODEL_INFO = {
  'deepseek-v4-pro': {
    label: 'DeepSeek V4 Pro',
    params: '1.6T (49B active)',
    speed: 'standard',
    cost: 'higher',
  },
  'deepseek-v4-flash': {
    label: 'DeepSeek V4 Flash',
    params: '284B (13B active)',
    speed: 'fast',
    cost: 'low',
  },
};

export async function callDeepSeek({
  apiKey,
  model = 'deepseek-v4-flash',
  thinkingMode = 'non-thinking', // 'non-thinking' | 'thinking' | 'thinking-max'
  systemPrompt,
  userPrompt,
  temperature = 0.3,
  responseFormat = null,
  maxRetries = 2,
}) {
  if (!apiKey) throw new Error('DeepSeek API key is missing.');

  const body = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature,
    stream: false,
  };

  // V4 thinking mode (only applies to v4 models)
  if (model.startsWith('deepseek-v4')) {
    body.thinking_mode = thinkingMode;
  }

  if (responseFormat === 'json_object') {
    body.response_format = { type: 'json_object' };
  }

  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`DeepSeek API ${res.status}: ${text.slice(0, 300)}`);
      }

      const data = await res.json();
      const content = data?.choices?.[0]?.message?.content;
      if (!content) throw new Error('Empty response from DeepSeek.');
      return content;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

export function safeJsonParse(text) {
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  }
  const firstBrace = cleaned.search(/[{[]/);
  if (firstBrace > 0) cleaned = cleaned.slice(firstBrace);
  try {
    return JSON.parse(cleaned);
  } catch (e) {
    throw new Error('Failed to parse JSON from model: ' + e.message);
  }
}
