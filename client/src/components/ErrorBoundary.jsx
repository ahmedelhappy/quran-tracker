import { Component } from 'react';
import { FiAlertTriangle } from 'react-icons/fi';
import i18n from '../i18n';
import { reportError } from '../utils/reportError';
import { buttonCls } from './ui/styles';

// Top-level error boundary. If a render error escapes the app, show a friendly,
// bilingual recovery screen instead of a blank white page. Error boundaries must
// be class components, so this reads translations from the i18n instance directly
// (not the useTranslation hook) with English fallbacks in case i18n hasn't loaded.
//
// Given a `fallback`, it is a local boundary instead: the fallback takes the
// place of the part that failed (e.g. a lazy chart whose chunk could not load,
// a crashed tafsir panel) and the rest of the page carries on (M-14). The
// fallback is an element, or a function given { error, reset } — `reset` draws
// the part again (after `onReset`, which can e.g. swap in a fresh lazy import).
// `name` says which part it was in the error report.
//
// A boundary catches only what its CHILD components throw while they render.
// JSX written straight into a page — `{bookmarks.map((b) => …)}` — is worked
// out in the page's own render, above any boundary inside it, so a throw there
// went past the local boundary to the crash screen. For such a region, pass the
// JSX as a function instead of as children:
//   <ErrorBoundary name="sidebar" fallback={…}>{() => (<aside>…</aside>)}</ErrorBoundary>
// It is then called while RenderRegion (a child of the boundary) renders, so
// the region's own throws stay in the region. No hooks inside the function: it
// is called from another component's render.
const RenderRegion = ({ render }) => render();

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
    this.reset = this.reset.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    reportError(error, {
      source: 'error-boundary',
      region: this.props.name ?? (this.props.fallback ? 'part of the page' : 'app'),
      componentStack: info?.componentStack,
    });
  }

  reset() {
    this.props.onReset?.();
    this.setState({ hasError: false, error: null });
  }

  render() {
    if (!this.state.hasError) {
      const { children } = this.props;
      return typeof children === 'function' ? <RenderRegion render={children} /> : children;
    }
    const { fallback } = this.props;
    if (typeof fallback === 'function') return fallback({ error: this.state.error, reset: this.reset });
    if (fallback) return fallback;

    const t = (key, fallback) => i18n.t(key, { defaultValue: fallback });
    const isRtl = i18n.dir() === 'rtl';

    return (
      <div
        dir={isRtl ? 'rtl' : 'ltr'}
        className="min-h-screen bg-canvas flex items-center justify-center px-6"
      >
        <div className="max-w-md w-full text-center bg-surface rounded-2xl border border-line p-8">
          <span className="mx-auto mb-4 w-12 h-12 rounded-full bg-danger-soft text-danger-ink inline-flex items-center justify-center">
            <FiAlertTriangle className="w-6 h-6" aria-hidden="true" />
          </span>
          <h1 className="text-xl font-semibold text-ink mb-1">
            {t('errorBoundary.title', 'Something went wrong')}
          </h1>
          <p className="text-[15px] text-ink-2 mb-6 leading-relaxed">
            {t('errorBoundary.message', 'Reloading the page usually fixes it.')}
          </p>
          <button type="button" onClick={() => window.location.reload()} className={buttonCls()}>
            {t('errorBoundary.reload', 'Reload page')}
          </button>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
