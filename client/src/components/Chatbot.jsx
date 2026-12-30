import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { FiArrowUp, FiRefreshCw, FiX } from 'react-icons/fi';
import { useTranslation } from 'react-i18next';
import { chatAPI } from '../services/api';
import { splitChatLinks, splitBold } from '../utils/chatLinks';
import { useAssistant } from '../hooks/useAssistant';
import { useDialog } from '../hooks/useDialog';
import { useMediaQuery, BELOW_SM } from '../hooks/useMediaQuery';
import IconButton from './ui/IconButton';
import { inputCls, TOUCH } from './ui/styles';

// An assistant reply, with any of the app's own pages it mentions turned into
// in-app links. Only whitelisted paths ever become links — see utils/chatLinks.
function ReplyText({ text, onNavigate }) {
  return splitChatLinks(text).map((part, i) => (part.to ? (
    <Link
      key={i}
      to={part.to}
      onClick={onNavigate}
      className="font-semibold underline underline-offset-2 text-brand-ink hover:opacity-80"
    >
      {part.label}
    </Link>
  ) : (
    <span key={i}>
      {splitBold(part.text).map((p, j) => (p.bold ? <strong key={j} className="font-semibold">{p.text}</strong> : p.text))}
    </span>
  )));
}

// The assistant's panel. Its button is in the header (Navbar), which every page
// has, so nothing floats over the page while the panel is closed. On a phone it
// is a screen of its own; wider, a box under the header with the page still
// usable beside it.
export default function Chatbot() {
  const { t } = useTranslation();
  const { open, setOpen, buttonRef } = useAssistant();
  const isPhone = useMediaQuery(BELOW_SM);
  const [messages, setMessages] = useState(() => [{
    role: 'assistant',
    content: t('chatbot.welcome'),
    isWelcome: true,
  }]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);
  // Named by its title, the message box takes focus on open (not on a phone, where
  // the keyboard would come up over the suggestions), Escape closes it and focus goes
  // back to the header's button (M-12). Only the full screen of a phone is modal: beside the page nothing is trapped, and the page stays usable
  // with the conversation open.
  const inputRef = useRef(null);
  const { dialogProps, titleId } = useDialog({
    open,
    onClose: () => setOpen(false),
    modal: isPhone,
    initialFocusRef: isPhone ? undefined : inputRef,
    returnFocus: () => buttonRef.current,
  });

  useEffect(() => {
    // Down to what was said last; a conversation not yet begun starts from its top.
    if (open && messages.length > 1) bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, open]);

  // Prompts offered when the conversation is empty (only the welcome message shown):
  // one about the reader's own day, three about using the app as it is now.
  const suggestionKeys = ['plan', 'review', 'repeat', 'tafsir'];

  // Following a link on a phone should show the page it opens, which the panel
  // would otherwise cover; on a wider screen the conversation can stay open.
  const afterLink = () => {
    if (isPhone) setOpen(false);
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

  if (!open) return null;

  return (
    <div
      {...dialogProps}
      className="fixed z-[60] inset-0 sm:inset-auto sm:top-[4.5rem] sm:end-4 sm:w-96 sm:h-[min(36rem,calc(100dvh-6rem))] flex flex-col bg-surface sm:rounded-2xl sm:border sm:border-line sm:shadow-float overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 ps-4 pe-2 h-14 shrink-0 border-b border-line">
        <h2 id={titleId} className="text-base font-semibold text-ink">{t('chatbot.title')}</h2>
        <IconButton icon={FiX} label={t('common.close')} tooltip={null} onClick={() => setOpen(false)} />
      </div>

      {/* Messages — a log, so a screen reader reads each reply as it arrives
          without the reader having to go looking for it (M-12). */}
      <div role="log" aria-live="polite" aria-labelledby={titleId} className="flex-1 overflow-y-auto motion-safe:scroll-smooth p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              dir="auto"
              className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-ui leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user' ? 'bg-brand text-white' : 'bg-subtle text-ink'
              }`}
            >
              {msg.role === 'assistant' && !msg.isWelcome
                ? <ReplyText text={msg.content} onNavigate={afterLink} />
                : msg.content}
              {msg.canRetry && i === messages.length - 1 && !loading && (
                <button
                  type="button"
                  onClick={retryLast}
                  className={`mt-1 min-h-8 flex items-center gap-1.5 text-sm font-semibold text-brand-ink hover:underline ${TOUCH}`}
                >
                  <FiRefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  {t('common.retry')}
                </button>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="bg-subtle px-4 py-3.5 rounded-2xl">
              <span className="sr-only">{t('chatbot.typing')}</span>
              <span className="flex gap-1" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:0ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:150ms]" />
                <span className="w-1.5 h-1.5 rounded-full bg-muted animate-bounce [animation-delay:300ms]" />
              </span>
            </div>
          </div>
        )}

        {/* Suggested prompts — shown only on an empty conversation */}
        {showSuggestions && (
          <div className="flex flex-col items-start gap-2 pt-1">
            {suggestionKeys.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => send(t(`chatbot.suggestions.${key}`))}
                className="text-start text-sm px-3.5 py-2 pointer-coarse:min-h-11 rounded-2xl border border-line-strong text-ink hover:bg-subtle transition-colors"
              >
                {t(`chatbot.suggestions.${key}`)}
              </button>
            ))}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-line flex gap-2">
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
          className={`${inputCls} flex-1`}
        />
        <IconButton
          size="lg"
          variant="solid"
          icon={FiArrowUp}
          label={t('chatbot.send')}
          tooltip={null}
          onClick={() => send()}
          disabled={loading || !input.trim()}
        />
      </div>
    </div>
  );
}
