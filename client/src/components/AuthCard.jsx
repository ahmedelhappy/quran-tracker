import Footer from './Footer';
import Logo from './Logo';
import LanguageToggle from './LanguageToggle';
import { cardCls } from './ui/styles';

// The one frame of the pages about getting in: sign in, sign up, and the two
// password pages (H-06). The logo leads home, the card has the page's h1 and its
// form, and `after` is the quiet line under the card that leads to the page next
// door. `titleRef` lets a page move focus to the heading when the card's content
// is replaced (the form gives way to a confirmation), so a screen reader hears
// the new state and keyboard focus is not left on a control that no longer exists.
const AuthCard = ({ title, subtitle, titleRef, after, children }) => (
  <div className="min-h-dvh bg-canvas sacred-pattern flex flex-col">
    <div className="flex justify-end px-4 pt-3">
      <LanguageToggle />
    </div>
    <main id="main-content" className="grow flex flex-col items-center justify-center px-4 py-8">
      <Logo size="lg" className="mb-6" />
      <div className={`${cardCls} w-full max-w-md p-6 sm:p-8`}>
        <h1 ref={titleRef} tabIndex={titleRef ? -1 : undefined} className="text-2xl font-semibold tracking-tight text-ink outline-none!">{title}</h1>
        {subtitle && <p className="mt-1 text-[15px] leading-relaxed text-ink-2">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {after && <p className="mt-5 text-[15px] text-ink-2">{after}</p>}
    </main>
    <Footer />
  </div>
);

export default AuthCard;
