import { Link } from 'react-router-dom';
import Tooltip from '../Tooltip';

const SIZE = {
  sm: 'w-8 h-8 pointer-coarse:w-11 pointer-coarse:h-11',
  md: 'w-9 h-9 pointer-coarse:w-11 pointer-coarse:h-11',
  lg: 'w-11 h-11',
};
const VARIANT = {
  ghost: 'text-ink-2 hover:text-ink hover:bg-subtle',
  outline: 'text-ink-2 border border-line-strong hover:bg-subtle',
  solid: 'bg-brand text-white hover:bg-brand-hover',
  danger: 'text-muted hover:text-danger-ink hover:bg-danger-soft',
};

// A button that is only an icon. `label` is not optional: it is the accessible
// name and the tooltip. `active` is the "on" look; pass aria-pressed or
// aria-expanded along with it so it is not colour alone.
export default function IconButton({
  label, icon, size = 'md', variant = 'ghost', active = false, className = '', iconClassName = 'w-[18px] h-[18px]',
  tooltip = label, placement, to, children, ref, ...rest
}) {
  const Icon = icon;
  const cls = `relative inline-flex items-center justify-center shrink-0 rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${SIZE[size]} ${
    active ? 'bg-brand-soft text-brand-ink' : VARIANT[variant]} ${className}`;
  const content = children ?? <Icon className={iconClassName} aria-hidden="true" />;
  return (
    <Tooltip label={tooltip} placement={placement}>
      {to
        ? <Link ref={ref} to={to} aria-label={label} className={cls} {...rest}>{content}</Link>
        : <button ref={ref} type="button" aria-label={label} className={cls} {...rest}>{content}</button>}
    </Tooltip>
  );
}
