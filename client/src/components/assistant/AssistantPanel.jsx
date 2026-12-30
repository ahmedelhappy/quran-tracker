import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiArrowUp, FiX } from 'react-icons/fi';
import { useAssistant } from '../../hooks/useAssistant';
import { useConversation } from '../../hooks/useConversation';
import { useDialog } from '../../hooks/useDialog';
import { BELOW_SM, useMediaQuery } from '../../hooks/useMediaQuery';
import IconButton from '../ui/IconButton';
import { inputCls } from '../ui/styles';
import Message, { Reply, Typing } from './Message';

// Offered while nothing has been asked: one about the reader's own day, three about using the app.
const SUGGESTIONS = ['plan', 'review', 'repeat', 'tafsir'];

function Suggestions({ onPick }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-start gap-2 pt-1">
      {SUGGESTIONS.map((key) => {
        const text = t(`chatbot.suggestions.${key}`);
        return (
          <button
            key={key}
            type="button"
            onClick={() => onPick(text)}
            className="text-start text-sm px-3.5 py-2 pointer-coarse:min-h-11 rounded-2xl border border-line-strong text-ink hover:bg-subtle transition-colors"
          >
            {text}
          </button>
        );
      })}
    </div>
  );
}

// Never disabled while a reply is on its way: that dropped the focus to <body> after every message. Only
// sending waits.
function MessageBox({ inputRef, text, setText, isWaiting, onSend }) {
  const { t } = useTranslation();
  const send = () => { if (!isWaiting && text.trim()) onSend(text.trim()); };
  const onKeyDown = (e) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    send();
  };
  return (
    <div className="p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3 border-t border-line flex gap-2">
      <input
        ref={inputRef}
        type="text"
        aria-label={t('chatbot.placeholder')}
        placeholder={t('chatbot.placeholder')}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        className={`${inputCls} flex-1`}
      />
      <IconButton
        size="lg"
        variant="solid"
        icon={FiArrowUp}
        label={t('chatbot.send')}
        tooltip={null}
        onClick={send}
        disabled={isWaiting || !text.trim()}
      />
    </div>
  );
}

function Panel({ conversation, draft, setDraft, onClose }) {
  const { t } = useTranslation();
  const { buttonRef } = useAssistant();
  const isPhone = useMediaQuery(BELOW_SM);
  const inputRef = useRef(null);
  const endRef = useRef(null);
  const { messages, isWaiting, canRetry, retry } = conversation;
  const send = (text) => {
    conversation.send(text);
    setDraft('');
  };

  // The message box takes the focus (not on a phone, where the keyboard would come up over the suggestions),
  // and Escape closes, with the focus back on the header's button (M-12). Only the full screen of a phone is
  // modal: beside the page nothing is trapped, and the page stays usable with the conversation open.
  const { dialogProps, titleId } = useDialog({
    open: true,
    onClose,
    modal: isPhone,
    initialFocusRef: isPhone ? undefined : inputRef,
    returnFocus: () => buttonRef.current,
  });

  // Down to what was said last. A conversation not yet begun starts from its top.
  useEffect(() => { if (messages.length) endRef.current.scrollIntoView({ block: 'nearest' }); }, [messages]);

  // On a phone the panel would cover the page that a link opens.
  const afterLink = isPhone ? onClose : undefined;
  return (
    <div
      {...dialogProps}
      className="fixed z-[60] inset-0 sm:inset-auto sm:top-[4.5rem] sm:end-4 sm:w-96 sm:h-[min(36rem,calc(100dvh-6rem))] flex flex-col bg-surface sm:rounded-2xl sm:border sm:border-line sm:shadow-float overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 ps-4 pe-2 h-14 shrink-0 border-b border-line">
        <h2 id={titleId} className="text-base font-semibold text-ink">{t('chatbot.title')}</h2>
        <IconButton icon={FiX} label={t('common.close')} tooltip={null} onClick={onClose} />
      </div>

      {/* A log, so that a screen reader reads each reply as it arrives, without the reader having to go
          looking for it (M-12). */}
      <div role="log" aria-live="polite" aria-labelledby={titleId} className="flex-1 overflow-y-auto motion-safe:scroll-smooth p-4 space-y-3">
        <Message>{t('chatbot.welcome')}</Message>
        {messages.map(({ role, content, failure }, i) => (
          <Message key={i} isFromReader={role === 'user'} onRetry={canRetry && i === messages.length - 1 ? retry : undefined}>
            {role === 'user' ? content : <Reply text={failure ? t(failure) : content} onNavigate={afterLink} />}
          </Message>
        ))}
        {isWaiting && <Typing />}
        {messages.length === 0 && <Suggestions onPick={send} />}
        <div ref={endRef} />
      </div>

      <MessageBox inputRef={inputRef} text={draft} setText={setDraft} isWaiting={isWaiting} onSend={send} />
    </div>
  );
}

// The assistant. Its button is in the header (Navbar), which every page has, so nothing floats over the page
// while it is closed; the conversation, and what was being typed, are kept meanwhile. On a phone it is a screen
// of its own; wider, a box under the header.
export default function AssistantPanel() {
  const { open, setOpen } = useAssistant();
  const conversation = useConversation();
  const [draft, setDraft] = useState('');
  return open && <Panel conversation={conversation} draft={draft} setDraft={setDraft} onClose={() => setOpen(false)} />;
}
