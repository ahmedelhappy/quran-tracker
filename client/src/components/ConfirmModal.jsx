import { useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiAlertTriangle } from 'react-icons/fi';
import { useDialog } from '../hooks/useDialog';
import { buttonCls } from './ui/styles';

// A small yes/no dialog in the site's card style (the same surface, border and
// type as the other modals; near the thumb on a phone), with a round tinted
// icon: red for a destructive action, green otherwise. Pass `icon` to name
// what is at stake (a trash can, a bookmark…); a destructive dialog without one
// shows a warning sign.
//
// Keyboard-complete through useDialog: focus lands on Cancel (the safe choice)
// when it opens, Tab stays inside it, Escape cancels, the page behind it is
// inert, and focus goes back to whatever had it before. Keys never leak out to
// page-level shortcuts — the Library turns pages on the arrow keys, which must
// not fire behind a dialog.
//
// It is drawn in <body>, like Modal. Asked over a phone's sheet, it belongs to a page
// that is asleep under that sheet (inert): drawn there, it could be seen and not answered.
const ConfirmModal = ({ isOpen, onClose, onConfirm, title, message, confirmText, isDanger = false, icon }) => {
  const { t } = useTranslation();
  const messageId = useId();
  const cancelRef = useRef(null);
  const { dialogProps, titleId } = useDialog({ open: isOpen, onClose, role: 'alertdialog', initialFocusRef: cancelRef });

  if (!isOpen) return null;

  const Icon = icon ?? (isDanger ? FiAlertTriangle : null);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
      <div data-dialog-keep className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        {...dialogProps}
        aria-describedby={message ? messageId : undefined}
        className="relative z-10 w-full max-w-sm bg-surface rounded-2xl shadow-float border border-line p-5 sm:p-6"
      >
        {Icon && (
          <span className={`w-10 h-10 mb-3 rounded-full inline-flex items-center justify-center ${isDanger ? 'bg-danger-soft text-danger-ink' : 'bg-brand-soft text-brand-ink'}`}>
            <Icon className="w-5 h-5" aria-hidden="true" />
          </span>
        )}
        <h2 id={titleId} className="text-lg font-semibold text-ink">{title}</h2>
        {message && (
          <p id={messageId} className="mt-1 text-ui leading-relaxed text-ink-2 wrap-break-word">{message}</p>
        )}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button ref={cancelRef} type="button" onClick={onClose} className={buttonCls({ variant: 'secondary' })}>
            {t('common.cancel')}
          </button>
          <button type="button" onClick={() => { onConfirm(); onClose(); }} className={buttonCls({ variant: isDanger ? 'danger' : 'primary', className: 'whitespace-normal leading-tight' })}>
            {confirmText ?? t('common.confirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ConfirmModal;
