import { Analytics } from '@vercel/analytics/react';
import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Footer from './components/Footer';
import Header from './components/Header';
import { AppProvider } from './context/AppContext';
import { LocaleProvider, useLocale } from './i18n/LocaleContext';
import AboutPage from './pages/AboutPage';
import ContactPage from './pages/ContactPage';
import CreditsPage from './pages/CreditsPage';
import ExplainDetail from './pages/ExplainDetail';
import ExplainList from './pages/ExplainList';
import FaqPage from './pages/FaqPage';
import InputPage from './pages/InputPage';
import NotFoundPage from './pages/NotFoundPage';
import ParamsPage from './pages/ParamsPage';
import PrivacyPage from './pages/PrivacyPage';
import ResultPage from './pages/ResultPage';
import TermsPage from './pages/TermsPage';
import TestGuide from './pages/TestGuide';
import TestSelector from './pages/TestSelector';
import VerificationPage from './pages/VerificationPage';
import { useSeo } from './seo/useSeo';

/**
 * ルーターの内側の画面全体。
 * ブラウザでは下のAppがBrowserRouterで、ビルド時のプリレンダリングでは
 * entry-server.tsxがStaticRouterでこれを包む。
 */
export function AppRoutes() {
  // 現在のルートに応じた title / description / canonical / OGP を <head> に反映する
  useSeo();
  const { t } = useLocale();
  const { pathname } = useLocation();

  // 画面を移動したらページの先頭に戻す（SPAは自動では戻らないため、長いページの下の方で
  // リンクを押すと、次の画面が途中から表示されてしまう）
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      {/* キーボード操作・読み上げソフト向け：ヘッダーのリンクを飛ばして本文へ移動する */}
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary focus:shadow"
      >
        {t('common.skipToContent')}
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Routes>
          <Route path="/" element={<TestSelector />} />
          <Route path="/guide" element={<TestGuide />} />
          <Route path="/params" element={<ParamsPage />} />
          <Route path="/input" element={<InputPage />} />
          <Route path="/result" element={<ResultPage />} />
          <Route path="/explain" element={<ExplainList />} />
          <Route path="/explain/:testId" element={<ExplainDetail />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/verification" element={<VerificationPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
      {/* プリレンダリング結果とハイドレーション結果を一致させるため、
          Analyticsもルーターの内側（＝SSR対象）に置く */}
      <Analytics />
    </div>
  );
}

export default function App() {
  return (
    <LocaleProvider>
      <AppProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AppProvider>
    </LocaleProvider>
  );
}
