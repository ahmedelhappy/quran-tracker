// What an upstream failure leaves in the server log. Groq's error body is its
// own text and can quote the request back — a failed generation carries the
// model's output, which repeats the user's words — so an HTTP error is logged by
// its status, Groq's error code/type and a few headers that hold only ids and
// counters, never the body or the message built from it. An error with no
// status was raised on this side (a dropped connection, a bug here); its message
// and those of its causes name a network or code failure and hold no chat text —
// except a SyntaxError, whose message can quote the response it failed to parse.
//
// groq-sdk never sets `name` on its errors (every one reads "Error"), so the
// class name is what tells a RateLimitError from a BadRequestError.
const LOGGED_GROQ_HEADERS = [
  'x-request-id', 'retry-after', 'x-ratelimit-remaining-requests', 'x-ratelimit-remaining-tokens',
];

const errorName = (e) => e?.constructor?.name || e?.name || 'Error';

// The "    at …" lines of a stack, without the message line(s) above them.
const stackFrames = (e) => (typeof e?.stack === 'string'
  ? e.stack.split('\n').filter((line) => /^\s+at /.test(line)).join('\n')
  : '');

const describeLocalError = (e) => {
  const name = errorName(e);
  if (e instanceof SyntaxError) return name;
  const code = typeof e?.code === 'string' || typeof e?.code === 'number' ? ` ${e.code}` : '';
  return `${name}${code}: ${e?.message ?? String(e)}`;
};

const describeUpstreamError = (error) => {
  const body = error.error?.error ?? error.error;
  const code = [body?.code, body?.type].filter((v) => typeof v === 'string').join('/');
  const { headers } = error;
  const read = (key) => (typeof headers?.get === 'function' ? headers.get(key) : headers?.[key]);
  const picked = LOGGED_GROQ_HEADERS.filter((key) => read(key)).map((key) => `${key}=${read(key)}`);
  return [errorName(error), error.status, code, ...picked].filter(Boolean).join(' ');
};

// A connection error wraps the real reason (fetch failed → ECONNRESET …).
const causesOf = (error) => {
  const causes = [];
  for (let cause = error?.cause; cause && causes.length < 3; cause = cause.cause) causes.push(cause);
  return causes;
};

const describeError = (error) => (error?.status
  ? describeUpstreamError(error)
  : [
    describeLocalError(error),
    ...causesOf(error).map((cause) => `  caused by ${describeLocalError(cause)}`),
    stackFrames(error),
  ].filter(Boolean).join('\n'));

module.exports = { describeError };
