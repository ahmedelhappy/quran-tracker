import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';

const SIZE = { md: ['w-6 h-6', 'text-[1.0625rem]'], lg: ['w-8 h-8', 'text-2xl'] };

// The mark and the name, linking home: today's plan when signed in, the landing
// page when not. Already there, it goes back to the top. Short of room, as with a
// reader's own wider letter-spacing, the name breaks into two lines.
const Logo = ({ className = '', size = 'md', textClassName = '' }) => {
  const [iconCls, textCls] = SIZE[size] ?? SIZE.md;
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const to = isAuthenticated ? '/dashboard' : '/';

  const handleClick = (e) => {
    if (location.pathname === to) {
      e.preventDefault();
      window.scrollTo({ top: 0 }); // smooth unless less motion is asked for (index.css)
    }
  };

  return (
    <Link to={to} onClick={handleClick} aria-label="Quran Tracker" className={`inline-flex items-center gap-2 min-h-9 pointer-coarse:min-h-11 min-w-0 ${className}`}>
      <svg viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" className={`${iconCls} shrink-0 text-brand-ink`}>
        <path d="M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z" />
      </svg>
      <span className={`font-bold text-ink ${textCls} leading-none tracking-tight ${textClassName}`}>Quran Tracker</span>
    </Link>
  );
};

export default Logo;
