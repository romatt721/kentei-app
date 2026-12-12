/**
 * ビルド時プリレンダリング（SSG）。
 *
 * `vite build`（クライアント）と `vite build --ssr`（サーバー用エントリ）のあとに実行され、
 * インデックス対象の全ルートについて dist/<route>/index.html を生成する。
 * 生成されるHTMLには
 *   - そのページ固有の title / description / canonical / OGP
 *   - Reactでレンダリング済みの本文HTML
 * が含まれるので、クローラーはJavaScriptを実行しなくてもページの中身を読める。
 *
 * あわせて次のファイルも生成する。
 *   - 404.html        存在しないURL用のページ
 *   - app-shell.html  計算の操作途中の画面（/params・/input・/result）用の、本文が空のHTML
 *   - sitemap.xml / robots.txt（SITE_URL から）
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { getRouteMeta, INDEXABLE_ROUTES } from '../src/seo/routeMeta';
import { absoluteUrl, OG_IMAGE, SITE_NAME, SITE_URL } from '../src/seo/siteConfig';
import type { RouteMeta } from '../src/seo/routeMeta';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist');
const SSR_ENTRY = join(ROOT, '.prerender', 'entry-server.js');

const HEAD_START = '<!--seo-head-start-->';
const HEAD_END = '<!--seo-head-end-->';
const SSR_OUTLET = '<!--ssr-outlet-->';
const ROOT_OPEN_TAG = '<div id="root">';
/** この属性が付いた #root は、ブラウザ側でハイドレーションせずに描画し直す（src/main.tsx） */
const ROOT_OPEN_TAG_FRESH = '<div id="root" data-fresh-render>';

/** プリレンダリングは日本語で行う（サイトの主要ターゲットが日本語検索のため） */
const PRERENDER_LOCALE = 'ja' as const;

/** 404.html のレンダリングに使うダミーのパス（どのルートにも一致しなければ何でもよい） */
const NOT_FOUND_ROUTE = '/404';

/** app-shell.html の <head> に使うメタ情報のパス（操作途中の画面はどれも同じ内容でnoindex） */
const APP_SHELL_META_ROUTE = '/params';

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** src/seo/useSeo.ts がクライアント側で作るのと同じタグを静的HTMLとして組み立てる */
function buildHead(meta: RouteMeta): string {
  const tags = [
    `<title>${escapeAttr(meta.title)}</title>`,
    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
    `<link rel="canonical" href="${escapeAttr(meta.canonical)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${escapeAttr(SITE_NAME[PRERENDER_LOCALE])}" />`,
    `<meta property="og:locale" content="ja_JP" />`,
    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
    `<meta property="og:url" content="${escapeAttr(meta.canonical)}" />`,
    `<meta property="og:image" content="${escapeAttr(OG_IMAGE.url)}" />`,
    `<meta property="og:image:width" content="${OG_IMAGE.width}" />`,
    `<meta property="og:image:height" content="${OG_IMAGE.height}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeAttr(OG_IMAGE.url)}" />`,
  ];
  if (meta.noindex) tags.push(`<meta name="robots" content="noindex, follow" />`);
  return tags.map((t) => `    ${t}`).join('\n');
}

/** '/' → dist/index.html、'/explain/foo' → dist/explain/foo/index.html */
function outputPath(route: string): string {
  return route === '/' ? join(DIST, 'index.html') : join(DIST, route, 'index.html');
}

function buildSitemap(routes: string[]): string {
  const urls = routes.map((r) => `  <url><loc>${escapeAttr(absoluteUrl(r))}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

function buildRobots(): string {
  // /params・/input・/result は計算の操作途中の画面で、単独では固有のコンテンツを持たない
  // （本文が空の app-shell.html を返してブラウザ側で描画する）。クロールさせる意味がないので除外する。
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /params',
    'Disallow: /input',
    'Disallow: /result',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

async function main(): Promise<void> {
  const template = await readFile(join(DIST, 'index.html'), 'utf8');

  for (const marker of [HEAD_START, HEAD_END, SSR_OUTLET, ROOT_OPEN_TAG]) {
    if (!template.includes(marker)) {
      throw new Error(
        `dist/index.html に ${marker} が見つかりません。` +
          `index.html を確認するか、先に \`npm run build\` を実行してください。`,
      );
    }
  }

  const { render } = (await import(pathToFileURL(SSR_ENTRY).href)) as {
    render: (url: string) => string;
  };

  const headStart = template.indexOf(HEAD_START);
  const headEnd = template.indexOf(HEAD_END) + HEAD_END.length;

  for (const route of INDEXABLE_ROUTES) {
    const meta = getRouteMeta(route, PRERENDER_LOCALE);
    const body = render(route);

    if (!body.includes('<main')) {
      throw new Error(`${route} のレンダリング結果が空か不完全です。`);
    }

    // 置換文字列ではなく関数を渡すこと。文字列を渡すと本文中の `$$`（MathJaxの
    // ディスプレイ数式デリミタ）が置換パターンとして解釈され `$` に潰れてしまう。
    const html =
      template.slice(0, headStart) +
      buildHead(meta).trimStart() +
      template.slice(headEnd).replace(SSR_OUTLET, () => body);

    const file = outputPath(route);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, html, 'utf8');
  }

  // 存在しないURL用のページ。Vercelは出力ルートの 404.html をステータス404で返す。
  // 中身は「ページが見つかりません」の案内（Appの `*` ルート＝NotFoundPage）で、noindex付き。
  // 実際に開かれるURLはさまざまで、ヘッダーの表示などがビルド時のHTMLと一致するとは
  // 限らないため、ハイドレーションではなく描画し直すよう #root に目印を付けておく。
  const notFoundBody = render(NOT_FOUND_ROUTE);
  if (!notFoundBody.includes('<main')) {
    throw new Error('404ページのレンダリング結果が空か不完全です。');
  }
  const notFoundHtml =
    template.slice(0, headStart) +
    buildHead(getRouteMeta(NOT_FOUND_ROUTE, PRERENDER_LOCALE)).trimStart() +
    template
      .slice(headEnd)
      .replace(ROOT_OPEN_TAG, ROOT_OPEN_TAG_FRESH)
      .replace(SSR_OUTLET, () => notFoundBody);
  await writeFile(join(DIST, '404.html'), notFoundHtml, 'utf8');

  // 計算の操作途中の画面（/params・/input・/result）用のHTML。vercel.json の rewrites で
  // この3つのURLに割り当てる。これらの画面はブラウザ内の入力状態によって表示が変わるので
  // ビルド時にはレンダリングできない。本文（#root）を空にしておき、ブラウザ側で描画する。
  // （以前はトップページのHTMLを返していたが、URLと中身が食い違うためReactの
  //   ハイドレーションエラーが起きていた）
  const appShellHtml =
    template.slice(0, headStart) +
    buildHead(getRouteMeta(APP_SHELL_META_ROUTE, PRERENDER_LOCALE)).trimStart() +
    template.slice(headEnd).replace(SSR_OUTLET, '');
  await writeFile(join(DIST, 'app-shell.html'), appShellHtml, 'utf8');

  await writeFile(join(DIST, 'sitemap.xml'), buildSitemap(INDEXABLE_ROUTES), 'utf8');
  await writeFile(join(DIST, 'robots.txt'), buildRobots(), 'utf8');

  console.log(
    `prerender: ${INDEXABLE_ROUTES.length} ページ + 404.html / app-shell.html / sitemap.xml / robots.txt を生成しました（${SITE_URL}）`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
