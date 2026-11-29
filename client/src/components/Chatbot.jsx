import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiMessageSquare, FiSend, FiRefreshCw } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import Tooltip from './Tooltip';
import { chatAPI } from '../services/api';
import { useDraggable } from '../hooks/useDraggable';
import { splitChatLinks, splitBold } from '../utils/chatLinks';
import { useDialog } from '../hooks/useDialog';

// An assistant reply, with any of the app's own pages it mentions turned into
// in-app links. Only whitelisted paths ever become links — see utils/chatLinks.
function ReplyText({ text, onNavigate }) {
  return splitChatLinks(text).map((part, i) => (part.to ? (
    <Link
      key={i}
      to={part.to}
      onClick={onNavigate}
      className="font-semibold underline underline-offset-2 text-[#004f35] dark:text-emerald-300 hover:opacity-80"
    >
      {part.label}
    </Link>
  ) : (
    <span key={i}>
      {splitBold(part.text).map((p, j) => (p.bold ? <strong key={j} className="font-semibold">{p.text}</strong> : p.text))}
    </span>
  )));
}

export default function Chatbot() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => [{
    role: 'assistant',
    content: t('chatbot.welcome'),
    isWelcome: true,
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  // Launcher is draggable vertically only; the panel opens in a fixed spot.
  const { ref: launcherRef, style: dragStyle, moved, dragHandlers } = useDraggable('chatbotPosY', { axis: 'y' });
  // The panel is a dialog beside the page, not over it (M-12): it is named by
  // its title, the message box takes focus on open, Escape closes it, and focus
  // goes back to the launcher — which is unmounted while the panel is up, so
  // it is looked up again once it is back. Nothing is trapped: the page stays
  // usable with the conversation open.
  const inputRef = useRef(null);
  const launcherButtonRef = useRef(null);
  const { dialogProps, titleId } = useDialog({
    open,
    onClose: () => setOpen(false),
    modal: false,
    initialFocusRef: inputRef,
    returnFocus: () => launcherButtonRef.current,
  });

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  // Prompts offered when the conversation is empty (only the welcome message shown):
  // one about the reader's own day, three about using the app as it is now.
  const suggestionKeys = ['plan', 'review', 'repeat', 'tafsir'];

  // Following a link on a phone should show the page it opens, which the panel
  // would otherwise cover; on a wider screen the conversation can stay open.
  const afterLink = () => {
    if (window.matchMedia?.('(max-width: 639px)').matches) setOpen(false);
  };
  const showSuggestions = !loading && messages.every((m) => m.isWelcome);

  // Ask the assistant to answer `conversation`, which ends with the reader's turn.
  const ask = async (conversation) => {
    setLoading(true);

    // Send the last 6 messages (3 turns) — only what was really said: not the
    // static welcome, and not this widget's own error notices, which the model
    // would otherwise read as things it had said. Each goes as just its role and
    // text; the UI flags stay here.
    const history = conversation
      .filter((m) => !m.isWelcome && !m.isError)
      .slice(-6)
      .map(({ role, content }) => ({ role, content }));

    try {
      const res = await chatAPI.sendMessage(history);
      const reply = res.data?.data?.reply ?? '';
      // An empty answer is a failure, not a turn: kept in the history it would be
      // replayed with every later message and refused by the server.
      if (!reply.trim()) throw new Error('Empty assistant reply');
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      // A 429 is either today's message budget (the server says which with a
      // code) or the short burst limit; a 504 is a model that answered too
      // slowly, and ECONNABORTED the client's own deadline (api.js) running
      // out first. Each gets its own message rather than a generic failure.
      const status = err.response?.status;
      const messageKey = status === 429
        ? (err.response?.data?.code === 'CHAT_DAILY_LIMIT' ? 'chatbot.dailyLimit' : 'chatbot.rateLimit')
        : status === 504 || err.code === 'ECONNABORTED' ? 'chatbot.timeout' : 'chatbot.error';
      // The generic notice hides the cause; a 400 here is a bug in what this
      // widget sent, so keep the server's reason where a developer will see it.
      if (messageKey === 'chatbot.error') {
        console.error('Chat request failed:', status ?? '', err.response?.data?.message ?? err.message);
      }
      // Every failure but the day's budget can be asked again (M-14): a timeout,
      // a dropped connection or a busy server usually answers the second time.
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: t(messageKey), isError: true, canRetry: messageKey !== 'chatbot.dailyLimit' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const send = (textArg) => {
    const text = (typeof textArg === 'string' ? textArg : input).trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    ask(next);
  };

  // The last reply failed: drop its notice and ask again for the same turn —
  // without the reader typing it again, and without a second copy of it.
  const retryLast = () => {
    if (loading || !messages[messages.length - 1]?.canRetry) return;
    const conversation = messages.slice(0, -1);
    setMessages(conversation);
    ask(conversation);
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  return (
    <>
      {/* Floating launcher — draggable vertically. Hidden while open so it can
          never overlap the (fixed) panel. The drag offset lives on the wrapper
          so the button keeps its own transform-based hover/press scale. */}
      {!open && (
        <div
          ref={launcherRef}
          {...dragHandlers}
          style={dragStyle}
          className="fixed bottom-24 end-6 z-50 touch-none cursor-grab active:cursor-grabbing"
        >
          <Tooltip label={t('chatbot.toggleLabel')} placement="top">
          <button
            ref={launcherButtonRef}
            onClick={() => { if (!moved.current) setOpen(true); }}
            aria-label={t('chatbot.toggleLabel')}
            className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-transform hover:scale-105 active:scale-95"
            style={{ backgroundColor: '#004f35' }}
          >
            <FiMessageSquare className="w-6 h-6 text-white" aria-hidden="true" />
          </button>
          </Tooltip>
        </div>
      )}

      {/* Chat panel — opens in a fixed spot, independent of the launcher */}
      {open && (
        <div
          {...dialogProps}
          className="fixed bottom-6 end-6 z-50 w-80 max-h-[480px] flex flex-col rounded-2xl shadow-xl border border-[#dce2f3] dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden"
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 border-b border-[#dce2f3] dark:border-gray-700"
            style={{ backgroundColor: '#004f35' }}
          >
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />
              <h2 id={titleId} className="text-white font-semibold text-sm">{t('chatbot.title')}</h2>
            </div>
            <button
              onClick={() => setOpen(false)}
              className="text-white/70 hover:text-white text-lg leading-none"
              aria-label={t('common.close')}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>

          {/* Messages — a log, so a screen reader reads each reply as it
              arrives without the reader having to go looking for it (M-12). */}
          <div role="log" aria-live="polite" aria-labelledby={titleId} className="flex-1 overflow-y-auto p-3 space-y-3">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  dir="auto"
                  className={`max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'text-white'
                      : 'bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100'
                  }`}
                  style={msg.role === 'user' ? { backgroundColor: '#004f35' } : undefined}
                >
                  {msg.role === 'assistant' && !msg.isWelcome
                    ? <ReplyText text={msg.content} onNavigate={afterLink} />
                    : msg.content}
                  {msg.canRetry && i === messages.length - 1 && !loading && (
                    <button
                      type="button"
                      onClick={retryLast}
                      className="mt-1.5 flex items-center gap-1 text-xs font-semibold text-[#004f35] dark:text-emerald-400 hover:underline"
                    >
                      <FiRefreshCw className="w-3 h-3" aria-hidden="true" />
                      {t('common.retry')}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-100 dark:bg-gray-700 px-4 py-3 rounded-xl">
                  <span className="sr-only">{t('chatbot.typing')}</span>
                  <span className="flex gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-gray-400 animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-gray-400 animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 rounded-full bg-gray-400 dark:bg-gray-400 animate-bounce [animation-delay:300ms]" />
                  </span>
                </div>
              </div>
            )}

            {/* Suggested prompts — shown only on an empty conversation */}
            {showSuggestions && (
              <div className="flex flex-col gap-2 pt-1">
                {suggestionKeys.map((key) => (
                  <button
                    key={key}
                    onClick={() => send(t(`chatbot.suggestions.${key}`))}
                    className="text-start text-sm px-3 py-2 rounded-xl border border-[#dce2f3] dark:border-gray-700 text-[#004f35] dark:text-emerald-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    {t(`chatbot.suggestions.${key}`)}
                  </button>
                ))}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input bar */}
          <div className="p-3 border-t border-[#dce2f3] dark:border-gray-700 flex gap-2">
            {/* Never disabled while a reply is on its way: disabling the focused
                box dropped focus to <body> after every message. send() already
                refuses a second question until the answer is in. */}
            <input
              ref={inputRef}
              type="text"
              aria-label={t('chatbot.placeholder')}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKey}
              placeholder={t('chatbot.placeholder')}
              className="flex-1 text-sm bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 rounded-xl px-3 py-2 outline-none focus:ring-2 focus:ring-[#004f35]/40 disabled:opacity-60"
            />
            <button
              onClick={() => send()}
              disabled={loading || !input.trim()}
              aria-label={t('chatbot.send')}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white transition-opacity disabled:opacity-40 hover:opacity-90"
              style={{ backgroundColor: '#004f35' }}
            >
              <FiSend className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
