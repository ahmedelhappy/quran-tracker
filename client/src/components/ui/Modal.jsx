import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { FiX } from 'react-icons/fi';
import { useDialog } from '../../hooks/useDialog';
import IconButton from './IconButton';

const WIDTH = { md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-3xl' };

// A dialog over the page: its title and a close button that stay put, a body that
// scrolls between them and an optional footer. A sheet from the bottom edge on a
// phone, where a thumb reaches it; a card in the middle on anything wider.
//
// Keyboard-complete through useDialog: focus goes in (to `initialFocusRef`, else
// the close button), Tab stays in, Escape or the backdrop closes it, the page
// behind is inert, and focus goes back to what opened it.
export default function Modal({
  open, onClose, title, subtitle, footer, size = 'md', initialFocusRef, bodyClassName = 'px-5 pt-2 pb-5', children,
}) {
  const { t } = useTranslation();
  const closeRef = useRef(null);
  const { dialogProps, titleId } = useDialog({ open, onClose, initialFocusRef: initialFocusRef ?? closeRef });
  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
      <div data-dialog-keep className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div
        {...dialogProps}
        className={`relative w-full ${WIDTH[size]} max-h-[90dvh] sm:max-h-[86dvh] flex flex-col bg-surface rounded-t-3xl sm:rounded-2xl shadow-float overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-3 ps-5 pe-3 pt-3 pb-2 shrink-0">
          <div className="min-w-0 pt-1.5">
            <h2 id={titleId} className="text-lg font-semibold text-ink">{title}</h2>
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          <IconButton ref={closeRef} icon={FiX} label={t('common.close')} tooltip={null} onClick={onClose} />
        </div>
        <div className={`min-h-0 overflow-y-auto overscroll-contain ${bodyClassName} ${footer ? '' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]'}`}>{children}</div>
        {footer && (
          <div className="shrink-0 border-t border-line px-5 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex items-center justify-end gap-2">{footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
