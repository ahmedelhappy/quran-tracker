import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

const linkCls = 'inline-flex items-center min-h-6 pointer-coarse:min-h-11 hover:text-ink underline-offset-4 hover:underline transition-colors';

// One quiet line at the end of a page. The room under it belongs to the phone's
// tab bar (--tabbar, index.css; zero everywhere else).
const Footer = () => {
  const { t } = useTranslation();
  return (
    <footer className="mt-auto border-t border-line pb-(--tabbar)">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-caption text-muted">
        <p>{t('footer.copyright', { year: new Date().getFullYear() })}</p>
        <nav aria-label={t('footer.label')} className="flex items-center gap-5">
          <Link to="/about" className={linkCls}>{t('footer.about')}</Link>
          <a href="mailto:ahmedelhappy@gmail.com" className={linkCls}>{t('footer.contact')}</a>
        </nav>
      </div>
    </footer>
  );
};

export default Footer;
