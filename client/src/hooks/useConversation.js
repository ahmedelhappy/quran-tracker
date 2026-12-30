import { useState } from 'react';
import { chatAPI } from '../services/api';

const SENT = 6; // messages: three turns
const DAILY_LIMIT = 'chatbot.dailyLimit';

// Only what was really said, as its role and its text: a failure's notice would be read by the model as
// something it had said.
const historyOf = (messages) => messages.filter(({ failure }) => !failure).slice(-SENT).map(({ role, content }) => ({ role, content }));

// What to say about a failure. A 429 is either the day's budget of messages (the server says which with a
// code) or the short limit on bursts; a 504 is a model that took too long, and ECONNABORTED the client's own
// deadline (services/api.js) running out first.
const failureOf = ({ code, response }) => {
  if (response?.status === 429) return response.data?.code === 'CHAT_DAILY_LIMIT' ? DAILY_LIMIT : 'chatbot.rateLimit';
  return response?.status === 504 || code === 'ECONNABORTED' ? 'chatbot.timeout' : 'chatbot.error';
};

const answerTo = async (conversation) => {
  try {
    const { data } = await chatAPI.sendMessage(historyOf(conversation));
    const content = data?.data?.reply ?? '';
    // An empty answer is a failure, not a turn: kept, it would be sent along with every later message, and
    // refused by the server.
    if (!content.trim()) throw new Error('Empty assistant reply');
    return { role: 'assistant', content };
  } catch (error) {
    const failure = failureOf(error);
    // The general notice hides the cause. A 400 here is a bug in what was sent, so the server's reason is
    // kept where a developer will see it.
    if (failure === 'chatbot.error') {
      console.error('Chat request failed:', error.response?.status ?? '', error.response?.data?.message ?? error.message);
    }
    return { role: 'assistant', failure };
  }
};

// The conversation with the assistant, for as long as the app is open.
//   messages    { role: 'user' | 'assistant', content }, or { role: 'assistant', failure: the key of what
//               to say about it }
//   canRetry    the last question got no answer and may be asked again (M-14): a timeout, a dropped
//               connection or a busy server usually answers the second time. A spent budget doesn't.
export function useConversation() {
  const [messages, setMessages] = useState([]);
  const [isWaiting, setIsWaiting] = useState(false);
  const last = messages.at(-1);
  const canRetry = !isWaiting && !!last?.failure && last.failure !== DAILY_LIMIT;

  // The conversation ends with the reader's turn.
  const ask = async (conversation) => {
    setMessages(conversation);
    setIsWaiting(true);
    const answer = await answerTo(conversation);
    setMessages((now) => [...now, answer]);
    setIsWaiting(false);
  };

  return {
    messages, isWaiting, canRetry,
    send: (text) => { if (!isWaiting) ask([...messages, { role: 'user', content: text }]); },
    // For the same turn: without its notice, and without a second copy of the question.
    retry: () => { if (canRetry) ask(messages.slice(0, -1)); },
  };
}
