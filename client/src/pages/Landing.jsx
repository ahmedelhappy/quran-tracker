import { useTranslation } from 'react-i18next';
import { FiBookOpen, FiEdit3, FiHeadphones } from 'react-icons/fi';
import Navbar from '../components/navbar/Navbar';
import Footer from '../components/Footer';
import Button from '../components/ui/Button';
import Disclosure from '../components/ui/Disclosure';
import ProgressBar from '../components/ui/ProgressBar';
import { cardCls } from '../components/ui/styles';
import TaskRow from '../components/dashboard/TaskRow';
import { useFmtNum } from '../hooks/useFmtNum';

// The sample day in the hero: real pages, drawn by the dashboard's own rows.
const AL_ISRA = [{ number: 17, name: 'Al-Isra', nameArabic: 'الإسراء' }];
const SAMPLE_NEW = { type: 'new', pageNumber: 286, surahs: AL_ISRA, firstVerseKey: '17:39', lastVerseKey: '17:49' };
const SAMPLE_REVIEW = [283, 284, 285].map((pageNumber) => ({ type: 'review', pageNumber, surahs: AL_ISRA }));

// A picture of the product made of the product: the same rows, out of reach of
// the pointer, the keyboard and a screen reader, which hears one sentence instead.
const SampleDay = () => {
  const { t } = useTranslation();
  return (
    <div role="img" aria-label={t('landing.hero.sampleAlt')}>
      <div inert className={`${cardCls} shadow-float px-5 sm:px-6 pt-5 pb-3 select-none`}>
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-lg font-semibold text-ink">{t('dashboard.planLabel')}</p>
          <p className="text-sm text-ink-2 tabular-nums">{t('dashboard.doneOf', { done: 2, total: 4 })}</p>
        </div>
        <ProgressBar className="h-1.5 mt-2.5" value={2} max={4} label={t('dashboard.planLabel')} />
        <p className="mt-5 text-ui font-semibold text-ink">{t('dashboard.newMem')}</p>
        <ul className="-ms-2.5"><TaskRow task={SAMPLE_NEW} /></ul>
        <p className="mt-3 pt-4 border-t border-line text-ui font-semibold text-ink">{t('dashboard.review')}</p>
        <ul className="-ms-2.5">
          {SAMPLE_REVIEW.map((task, i) => <TaskRow key={task.pageNumber} task={task} done={i < 2} />)}
        </ul>
      </div>
    </div>
  );
};

const h2Cls = 'text-[1.625rem] sm:text-[2rem] leading-tight font-semibold tracking-tight text-ink';

const Landing = () => {
  const { t } = useTranslation();
  const fmtNum = useFmtNum();

  const steps = [1, 2, 3].map((n) => ({ n, title: t(`landing.how.step${n}Title`), text: t(`landing.how.step${n}Text`) }));
  const reader = [
    { icon: FiBookOpen, text: t('landing.mushaf.read') },
    { icon: FiHeadphones, text: t('landing.mushaf.listen') },
    { icon: FiEdit3, text: t('landing.mushaf.study') },
  ];
  const faq = t('landing.faq.items', { returnObjects: true });

  return (
    <div className="min-h-dvh bg-canvas flex flex-col">
      <Navbar
        sections={[
          { href: '#how', label: t('landing.how.title') },
          { href: '#mushaf', label: t('landing.mushaf.nav') },
          { href: '#faq', label: t('landing.faq.nav') },
        ]}
      />

      <main id="main-content" className="grow pt-14 md:pt-16">
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 lg:pt-20 pb-16 sm:pb-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <h1 className="text-[2.125rem] sm:text-5xl leading-[1.12] rtl:leading-[1.35] font-semibold tracking-tight text-ink text-balance">{t('landing.hero.title')}</h1>
            <p className="mt-4 text-lg leading-relaxed text-ink-2 max-w-md">{t('landing.hero.subtitle')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button size="lg" to="/register">{t('landing.hero.cta')}</Button>
              {/* No account needed to read: the mushaf, the recitation and the
                  tafsir are open to anyone. */}
              <Button size="lg" variant="secondary" to="/library">{t('landing.hero.browseMushaf')}</Button>
            </div>
            <p className="mt-4 text-sm text-muted">{t('landing.hero.note')}</p>
          </div>
          <SampleDay />
        </section>

        {/* The negative margins take back what the page's scroll-padding leaves over the
            bar's height, so a section starts right under the bar. */}
        <section id="how" className="bg-surface border-y border-line -scroll-mt-6 md:-scroll-mt-4">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <h2 className={h2Cls}>{t('landing.how.title')}</h2>
            <ol className="mt-8 grid md:grid-cols-3 gap-8 md:gap-10">
              {steps.map(({ n, title, text }) => (
                <li key={n} className="flex md:block gap-4">
                  <span className="w-9 h-9 shrink-0 rounded-full bg-brand-soft text-brand-ink inline-flex items-center justify-center font-semibold" aria-hidden="true">{fmtNum(n)}</span>
                  <div className="md:mt-4">
                    <h3 className="text-lg font-semibold text-ink">{title}</h3>
                    <p className="mt-1 text-base leading-relaxed text-ink-2">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="mushaf" className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 grid lg:grid-cols-2 gap-10 lg:gap-16 items-center -scroll-mt-6 md:-scroll-mt-4">
          <div className="lg:order-2">
            <h2 className={h2Cls}>{t('landing.mushaf.title')}</h2>
            <ul className="mt-6 space-y-4">
              {reader.map(({ icon, text }) => {
                const Icon = icon;
                return (
                  <li key={text} className="flex gap-3.5">
                    <Icon className="w-5 h-5 mt-1 shrink-0 text-brand-ink" aria-hidden="true" />
                    <span className="text-base sm:text-lg leading-relaxed text-ink-2">{text}</span>
                  </li>
                );
              })}
            </ul>
            <Button size="lg" variant="secondary" to="/library" className="mt-7">{t('landing.hero.browseMushaf')}</Button>
          </div>
          {/* Page 50 as the reader draws it, once for each theme. */}
          <div className="mx-auto w-full max-w-sm">
            {['light', 'dark'].map((theme) => (
              <img
                key={theme}
                src={`/landing/mushaf-page-50-${theme}.webp`}
                alt={t('landing.mushaf.imageAlt')}
                width="800"
                height="1183"
                loading="lazy"
                decoding="async"
                className={`w-full h-auto rounded-lg shadow-float ${theme === 'light' ? 'dark:hidden' : 'hidden dark:block'}`}
              />
            ))}
          </div>
        </section>

        <section id="faq" className="bg-surface border-t border-line -scroll-mt-6 md:-scroll-mt-4">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <h2 className={h2Cls}>{t('landing.faq.title')}</h2>
            <div className="mt-6 divide-y divide-line border-y border-line">
              {(Array.isArray(faq) ? faq : []).map(({ q, a }) => (
                <Disclosure key={q} title={q} level={3} buttonClassName="min-h-14" bodyClassName="pb-5 pe-8 text-base leading-relaxed text-ink-2">
                  {a}
                </Disclosure>
              ))}
            </div>
          </div>
        </section>

        <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 sm:py-24 text-center">
          <h2 className={h2Cls}>{t('landing.close.title')}</h2>
          <Button size="lg" to="/register" className="mt-6">{t('landing.hero.cta')}</Button>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Landing;
