// 数式表示ライブラリ（MathJax）の設定。index.html から、MathJax本体より先に読み込まれる。
// 数式の組版は、解説ページの表示時に src/pages/ExplainDetail.tsx から明示的に実行する
// （startup.typeset: false は、読み込み直後の自動組版を止める指定）。
window.MathJax = {
  tex: {
    inlineMath: [['\\(', '\\)']],
    displayMath: [['$$', '$$'], ['\\[', '\\]']],
  },
  startup: { typeset: false },
};
