import { useTranslation } from 'react-i18next';
import { FiMail } from 'react-icons/fi';
import Button from '../components/ui/Button';
import PageHeader from '../components/ui/PageHeader';
import PageShell from '../components/ui/PageShell';

const About = () => {
  const { t } = useTranslation();
  return (
    <PageShell width="max-w-2xl">
      <PageHeader title={t('about.title')} />
      <div className="space-y-8 text-base leading-relaxed text-ink-2">
        <p className="text-lg leading-relaxed">{t('about.intro')}</p>
        {['method', 'project', 'contact'].map((part) => (
          <section key={part}>
            <h2 className="mb-1.5 text-lg font-semibold text-ink">{t(`about.${part}Title`)}</h2>
            <p>{t(`about.${part}Text`)}</p>
          </section>
        ))}
        <Button variant="secondary" href="mailto:ahmedelhappy@gmail.com" icon={FiMail}>{t('about.contactLink')}</Button>
      </div>
    </PageShell>
  );
};

export default About;
