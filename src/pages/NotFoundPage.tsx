import { Link } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext';

/**
 * 存在しないURL用のページ。
 * ビルド時に 404.html としても出力され、Vercelがステータス404で返す（scripts/prerender.ts）。
 */
export default function NotFoundPage() {
  const { t } = useLocale();
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 text-center">
      <h1 className="mb-3 text-2xl font-bold text-textMain">{t('notFound.title')}</h1>
      <p className="mb-8 text-sm leading-relaxed text-textSub">{t('notFound.body')}</p>
      <ul className="flex flex-col items-center gap-3 text-sm">
        <li>
          <Link
            to="/"
            className="inline-block rounded-lg bg-primary px-6 py-2 font-bold text-white hover:bg-primary/90"
          >
            {t('notFound.home')}
          </Link>
        </li>
        <li>
          <Link to="/explain" className="font-bold text-primary hover:underline">
            {t('header.explainList')}
          </Link>
        </li>
        <li>
          <Link to="/guide" className="font-bold text-primary hover:underline">
            {t('header.guide')}
          </Link>
        </li>
      </ul>
    </div>
  );
}
