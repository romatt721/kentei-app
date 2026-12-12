import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const ROOT = dirname(fileURLToPath(import.meta.url))

/**
 * 数式表示ライブラリ（MathJax）を、このサイト自身から配信するための準備。
 *
 * npm パッケージ mathjax の配布ファイルを public/vendor/mathjax にコピーする。
 * public/ 以下はそのままサイトのファイルとして配信されるので、
 * ブラウザは /vendor/mathjax/tex-mml-chtml.js を読み込める（index.html）。
 *
 * 外部の配信元（CDN）から読み込まないのは、配信元で万一ファイルが書き換えられても
 * このサイトが影響を受けないようにするため。コピー先はGitの管理対象外（.gitignore）。
 */
function copyMathJax(): Plugin {
  // 実際に使うものだけをコピーする（パッケージ全体は約24MBある）
  const ENTRIES = [
    'tex-mml-chtml.js', // 本体
    'output/chtml/fonts', // 数式用フォント
    'input/tex/extensions', // 必要になったときに読み込まれるTeXの拡張
    'a11y', // 右クリックメニューから有効にできる読み上げ支援
    'sre',
    'ui',
  ]
  return {
    name: 'copy-mathjax',
    buildStart() {
      const pkgDir = join(ROOT, 'node_modules', 'mathjax')
      const destDir = join(ROOT, 'public', 'vendor', 'mathjax')
      const version = (JSON.parse(readFileSync(join(pkgDir, 'package.json'), 'utf8')) as { version: string }).version
      const marker = join(destDir, 'VERSION')
      // 同じバージョンをコピー済みなら何もしない
      if (existsSync(marker) && readFileSync(marker, 'utf8') === version) return
      rmSync(destDir, { recursive: true, force: true })
      mkdirSync(destDir, { recursive: true })
      for (const entry of ENTRIES) {
        cpSync(join(pkgDir, 'es5', entry), join(destDir, entry), { recursive: true })
      }
      cpSync(join(pkgDir, 'LICENSE'), join(destDir, 'LICENSE'))
      writeFileSync(marker, version)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [copyMathJax(), react()],
})
