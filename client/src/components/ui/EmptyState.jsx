// Nothing here yet: what will be here, and the one way to start it.
export default function EmptyState({ icon: Icon, title, text, children, className = '' }) {
  return (
    <div className={`flex flex-col items-center text-center px-4 py-10 ${className}`}>
      {Icon && (
        <span className="w-12 h-12 rounded-full bg-brand-soft text-brand-ink inline-flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </span>
      )}
      <p className="text-base font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 text-sm text-muted max-w-sm">{text}</p>}
      {children && <div className="mt-4 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
