// The call to the model: which one, how long it may take, and what counts as an answer.

const Groq = require('groq-sdk');
const { HttpError } = require('../utils/httpError');
const { describeError } = require('./describeError');

// Which Groq model answers. Groq retires models: the one this used to name,
// llama-3.3-70b-versatile, now answers 404 model_not_found, which had quietly
// turned every chat into "AI service unavailable". gpt-oss-120b is the nearest
// replacement this key can use; GROQ_MODEL overrides it without a code change.
const CHAT_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';

const isTimeout = (error) =>
  typeof Groq.APIConnectionTimeoutError === 'function' && error instanceof Groq.APIConnectionTimeoutError;

const callModel = async (messages, { maxTokens, timeoutMs }) => {
  // One deadline for the whole call. The SDK retries some failures on its own, so its
  // per-attempt timeout alone could stack up to several times this.
  const deadline = new AbortController();
  const timer = setTimeout(() => deadline.abort(), timeoutMs);
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const completion = await groq.chat.completions.create({
      model: CHAT_MODEL,
      messages,
      max_completion_tokens: maxTokens,
    }, { signal: deadline.signal });
    return completion.choices[0];
  } catch (error) {
    // Our own deadline (the SDK then reports an abort) or the SDK's per-attempt one: either
    // way the model was too slow, not down.
    if (deadline.signal.aborted || isTimeout(error)) {
      console.error(`Groq API timed out after ${timeoutMs} ms`);
      throw new HttpError(504, 'The AI service took too long to answer');
    }
    console.error('Groq API error:', describeError(error));
    throw new HttpError(502, 'AI service unavailable');
  } finally {
    clearTimeout(timer);
  }
};

// The model's answer to these messages, as text.
const askModel = async (messages, limits) => {
  const choice = await callModel(messages, limits);
  const reply = choice?.message?.content ?? '';
  const finishReason = choice?.finish_reason ?? 'none';

  // No answer at all: the token cap ran out during the hidden reasoning, a content filter, or
  // anything else. Say so rather than send an empty bubble, which the client would also
  // replay as a turn this endpoint refuses.
  if (!reply.trim()) {
    console.error(`Groq returned no answer (finish_reason: ${finishReason}, cap ${limits.maxTokens} tokens)`);
    throw new HttpError(502, 'The AI service could not finish its answer');
  }
  // An answer the cap cut short still goes out, but leaves a trace: frequent ones mean
  // CHAT_MAX_TOKENS is too low.
  if (finishReason === 'length') console.warn(`Groq reply truncated by the ${limits.maxTokens}-token cap`);
  return reply;
};

module.exports = { askModel };
