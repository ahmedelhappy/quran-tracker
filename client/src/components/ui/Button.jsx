import { Link } from 'react-router-dom';
import { buttonCls } from './styles';

// The app's button. `to` makes it a router link, `href` a plain one, and
// `loading` keeps its width and says so to a screen reader. `icon` sits before
// the words; the words always say what happens ("Save plan", not "OK").
export default function Button({
  variant, size, className, icon: Icon, iconEnd: IconEnd, loading = false, disabled, to, href, type = 'button', children, ...rest
}) {
  const cls = buttonCls({ variant, size, className });
  const content = (
    <>
      {loading
        ? <span className="w-4 h-4 rounded-full border-2 border-current/30 border-t-current animate-spin" aria-hidden="true" />
        : Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
      {children}
      {IconEnd && <IconEnd className="w-4 h-4 shrink-0 rtl:rotate-180" aria-hidden="true" />}
    </>
  );
  if (to) return <Link to={to} className={cls} {...rest}>{content}</Link>;
  if (href) return <a href={href} className={cls} {...rest}>{content}</a>;
  return (
    <button type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={cls} {...rest}>
      {content}
    </button>
  );
}
