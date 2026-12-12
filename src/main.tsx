import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

const container = document.getElementById('root')!

const tree = (
  <StrictMode>
    <App />
  </StrictMode>
)

// 本番ビルドでは scripts/prerender.ts が各ルートのHTMLを #root に埋め込んでいるので
// ハイドレーションする（埋め込み済みのHTMLをそのまま生かして操作できるようにする）。
// 次の場合は通常のレンダリング（描画し直し）を行う。
//   - #root が空のとき（開発サーバー、および /params・/input・/result 用の app-shell.html）
//   - #root に data-fresh-render が付いているとき（404.html。開かれるURLがビルド時と異なる）
if (container.firstElementChild && !container.hasAttribute('data-fresh-render')) {
  hydrateRoot(container, tree)
} else {
  createRoot(container).render(tree)
}
