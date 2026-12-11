import { Link, NavLink } from 'react-router-dom';
import { useLocale } from '../i18n/LocaleContext';

export default function Header() {
  const { t } = useLocale();

  return (
    <header className="border-b border-border bg-card">
      {/* スマートフォンではサイト名とメニューを2段に分ける（1段だと収まらず不揃いに折り返すため） */}
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-2 px-4 py-3 sm:flex-row sm:justify-between">
        <Link to="/" className="flex items-center gap-2">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary font-bold text-white"
            aria-hidden="true"
          >
            σ
          </span>
          <span className="text-lg font-bold text-textMain">{t('header.appName')}</span>
        </Link>
        <nav
          className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 whitespace-nowrap text-sm"
          aria-label={t('header.navLabel')}
        >
          <NavLink
            to="/"
            className={({ isActive }) =>
              `py-1 ${isActive ? 'font-bold text-primary' : 'text-textSub hover:text-primary'}`
            }
          >
            {t('header.selectTest')}
          </NavLink>
          <NavLink
            to="/explain"
            className={({ isActive }) =>
              `py-1 ${isActive ? 'font-bold text-primary' : 'text-textSub hover:text-primary'}`
            }
          >
            {t('header.explainList')}
          </NavLink>
          <NavLink
            to="/guide"
            className={({ isActive }) =>
              `py-1 ${isActive ? 'font-bold text-primary' : 'text-textSub hover:text-primary'}`
            }
          >
            {t('header.guide')}
          </NavLink>
        </nav>
      </div>
    </header>
  );
}
