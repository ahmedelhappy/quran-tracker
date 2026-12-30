import { useTranslation } from 'react-i18next';
import { FiRefreshCw } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { splitBold, splitChatLinks } from '../../utils/chatLinks';
import { TOUCH } from '../ui/styles';

// A reply, with the app's own pages it mentions as links. Only known paths ever become one
// (utils/chatLinks.js).
export function Reply({ text, onNavigate }) {
  return splitChatLinks(text).map((part, i) => (part.to ? (
    <Link key={i} to={part.to} onClick={onNavigate} className="font-semibold underline underline-offset-2 text-brand-ink hover:opacity-80">
      {part.label}
    </Link>
  ) : (
    <span key={i}>
      {splitBold(part.text).map(({ text: run, bold }, j) => (bold ? <strong key={j} className="font-semibold">{run}</strong> : run))}
    </span>
  )));
}

// One bubble: the reader's on one side, the assistant's on the other.
export default function Message({ isFromReader = false, onRetry, children }) {
  const { t } = useTranslation();
  return (
    <div className={`flex ${isFromReader ? 'justify-end' : 'justify-start'}`}>
      <div
        dir="auto"
        className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl text-ui leading-relaxed whitespace-pre-wrap ${isFromReader ? 'bg-brand text-white' : 'bg-subtle text-ink'}`}
      >
        {children}
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className={`mt-1 min-h-8 flex items-center gap-1.5 text-sm font-semibold text-brand-ink hover:underline ${TOUCH}`}
          >
            <FiRefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            {t('common.retry')}
          </button>
        )}
      </div>
    </div>
  );
}

const DOT = 'w-1.5 h-1.5 rounded-full bg-muted animate-bounce';

// A reply on its way.
export function Typing() {
  const { t } = useTranslation();
  return (
    <div className="flex justify-start">
      <div className="bg-subtle px-4 py-3.5 rounded-2xl">
        <span className="sr-only">{t('chatbot.typing')}</span>
        <span className="flex gap-1" aria-hidden="true">
          <span className={`${DOT} [animation-delay:0ms]`} />
          <span className={`${DOT} [animation-delay:150ms]`} />
          <span className={`${DOT} [animation-delay:300ms]`} />
        </span>
      </div>
    </div>
  );
}
