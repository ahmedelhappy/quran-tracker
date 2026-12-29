const { askModel } = require('../chat/model');
const { SYSTEM_MESSAGE, USER_DATA_UNAVAILABLE_MESSAGE, userContextMessage } = require('../chat/prompt');
const { handle } = require('../middleware/handle');
const { buildProgressSummary } = require('../services/progressStats');
const { tryConsume } = require('../utils/chatBudget');
const { envInt } = require('../utils/env');
const { HttpError, badRequest } = require('../utils/httpError');

const MAX_MESSAGES = 10;
const MAX_MESSAGE_LENGTH = 2000; // of any one message: it bounds what a request can cost

// Cost and latency bounds, each overridable from the environment (read per
// request, so a changed value needs no code change; see .env.example). The
// defaults are deliberately conservative — owner decisions, not tuned numbers:
//   - CHAT_MAX_TOKENS: the most the model may generate per reply. gpt-oss is a
//     reasoning model and its hidden reasoning counts against this too, so it is
//     far above the ~200 tokens a 150-word reply needs; what it bounds is a
//     runaway answer (cost, and the client's link parser, which is quadratic).
//   - CHAT_TIMEOUT_MS: the whole call to Groq, retries included, must finish
//     inside this or the user gets a 504 instead of a hung spinner.
//   - CHAT_DAILY_LIMIT: messages per user per UTC day (utils/chatBudget.js).
const chatLimits = () => ({
  maxTokens: envInt('CHAT_MAX_TOKENS', 2048),
  timeoutMs: envInt('CHAT_TIMEOUT_MS', 20000),
  dailyLimit: envInt('CHAT_DAILY_LIMIT', 50),
});

// The conversation the client sends is only ever this user's own chat with the
// assistant, so the worst a forged turn can do is mislead the forger's own
// reply — the system messages, built here from the server's data, always come
// first and stay authoritative. What must never reach Groq is anything beyond
// that: a client-written 'system' turn (dropped, so it cannot pose as the app's
// instructions) or extra properties on a turn (each is rebuilt as exactly
// { role, content }, never spread from the request).
const CONVERSATION_ROLES = new Set(['user', 'assistant']);

const parseTurn = ({ role, content }) => {
  if (typeof content !== 'string' || content.trim() === '') {
    throw badRequest('Each message must have a valid role ("user" or "assistant") and a non-empty content string');
  }
  if (content.length <= MAX_MESSAGE_LENGTH) return { role, content };
  // An over-long USER message is refused. An over-long ASSISTANT turn is one of our own
  // earlier replies (the output cap allows several thousand characters) being replayed as
  // history, so it is cut to the limit: refusing it would fail every later message in the chat.
  if (role === 'user') throw badRequest(`Each message must be ${MAX_MESSAGE_LENGTH} characters or fewer`);
  return { role, content: content.slice(0, MAX_MESSAGE_LENGTH) };
};

const parseConversation = (messages) => {
  if (!Array.isArray(messages) || messages.length < 1 || messages.length > MAX_MESSAGES) {
    throw badRequest(`messages must be an array of 1–${MAX_MESSAGES} items`);
  }
  if (messages.some((message) => !message || typeof message !== 'object')) {
    throw badRequest('Each message must be an object');
  }
  const conversation = messages.filter(({ role }) => CONVERSATION_ROLES.has(role)).map(parseTurn);
  // The model answers the user, so the conversation must end with them.
  if (conversation.at(-1)?.role !== 'user') throw badRequest('The last message must be from the user');
  return conversation;
};

// Without a key the assistant is switched off on this deployment. It says so before anything
// is charged, rather than spend the person's budget on a failure that never reached Groq and
// reads like an outage. Logged once, not on every message.
let warnedNoKey = false;
const requireKey = () => {
  if (process.env.GROQ_API_KEY) return;
  if (!warnedNoKey) console.error('Chat is disabled: GROQ_API_KEY is not set');
  warnedNoKey = true;
  throw new HttpError(503, 'The assistant is not configured on this server');
};

// The person's live progress. If it cannot be loaded the chat goes on without it, since a data
// error must never break chat. But SYSTEM_MESSAGE promises that the data follows, so the
// fallback says it is missing: told nothing, the model would answer "what's my streak?" with
// an invented number.
const loadUserContext = async (user) => {
  try {
    return userContextMessage(await buildProgressSummary(user));
  } catch (error) {
    console.error('Chat progress-context error (continuing without it):', error);
    return USER_DATA_UNAVAILABLE_MESSAGE;
  }
};

// @desc    Send a message to the AI assistant
// @route   POST /api/chat
// @access  Private
exports.sendMessage = handle('Chat', 'AI service unavailable', async (req, res) => {
  const conversation = parseConversation(req.body.messages);
  requireKey();

  // Charged only once the request is known to be valid, just before the model call.
  const { dailyLimit, ...limits } = chatLimits();
  if (!tryConsume(req.user._id, dailyLimit)) {
    throw new HttpError(429, "You've reached today's limit for the assistant. Please come back tomorrow.",
      { code: 'CHAT_DAILY_LIMIT' });
  }

  // The model's deadline starts only once this is loaded: a slow database must not use up the
  // model's time and be reported as a slow AI.
  const context = await loadUserContext(req.user);
  const reply = await askModel([SYSTEM_MESSAGE, context, ...conversation], limits);
  res.status(200).json({ success: true, data: { reply } });
});
