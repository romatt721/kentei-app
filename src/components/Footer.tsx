import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext';

export default function Footer() {
  const { t } = useLocale();
  return (
    <footer className="mt-12 border-t border-border bg-card">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-3 px-4 py-6 text-sm text-textSub">
        <p>{t('footer.privacy')}</p>
        <nav className="flex flex-wrap justify-center gap-x-4" aria-label={t('footer.navLabel')}>
          <Link to="/about" className="py-1 text-primary hover:underline">
            {t('footer.about')}
          </Link>
          <Link to="/faq" className="py-1 text-primary hover:underline">
            {t('footer.faq')}
          </Link>
          <Link to="/verification" className="py-1 text-primary hover:underline">
            {t('footer.verification')}
          </Link>
          <Link to="/contact" className="py-1 text-primary hover:underline">
            {t('footer.contact')}
          </Link>
          <Link to="/privacy" className="py-1 text-primary hover:underline">
            {t('footer.privacyPolicy')}
          </Link>
          <Link to="/terms" className="py-1 text-primary hover:underline">
            {t('footer.termsOfUse')}
          </Link>
          <Link to="/credits" className="py-1 text-primary hover:underline">
            {t('footer.credits')}
          </Link>
        </nav>
        <p>{t('footer.copyright')}</p>
      </div>
    </footer>
  );
}
