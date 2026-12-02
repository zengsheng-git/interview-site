/* 构建：把 ../面试问答.md -> qa.html、../前端基础问答.md -> basics.html，
   简历 PDF 复制为 resume.pdf，并生成 index.html */
const fs = require('fs');
const path = require('path');
const MarkdownIt = require('markdown-it');

const ROOT = __dirname;
const SRC_PDF = path.join(ROOT, '..', '简历-曾胜-前端-8年-精简投递版-优化版.pdf');

const mdIt = new MarkdownIt({ html: false, linkify: true });

const LIGHT_VARS = `--bg:#f6f7f9; --card:#ffffff; --ink:#1f2328; --sub:#59636e;
  --line:#e4e7eb; --accent:#085b8f; --accent2:#a2b224;
  --code-bg:#0f172a; --code-ink:#e2e8f0;`;
const DARK_VARS = `--bg:#101418; --card:#1a2026; --ink:#e6eaf0; --sub:#98a2ae;
  --line:#2a323b; --accent:#5aa7d8; --accent2:#b8c74a;
  --code-bg:#0a0e14; --code-ink:#d8e2ee;`;

/* 主题三态：auto=跟随系统自动切换，light/dark=手动固定，localStorage 记忆 */
const THEME_INIT = `<script>(function(){try{var t=localStorage.getItem('wz-theme')||'auto';document.documentElement.setAttribute('data-theme',t);}catch(e){}})();</script>`;
const THEME_JS = `<script>(function(){
  var btn=document.getElementById('themeBtn'); if(!btn) return;
  var ORDER=['auto','light','dark'];
  var LABEL={auto:'主题：跟随系统',light:'主题：浅色',dark:'主题：深色'};
  function cur(){return document.documentElement.getAttribute('data-theme')||'auto';}
  function render(){btn.textContent=LABEL[cur()];}
  btn.addEventListener('click',function(){
    var next=ORDER[(ORDER.indexOf(cur())+1)%3];
    document.documentElement.setAttribute('data-theme',next);
    try{localStorage.setItem('wz-theme',next);}catch(e){}
    render();
  });
  render();
})();</script>`;

const CSS = `
:root{${LIGHT_VARS}}
[data-theme="dark"]{${DARK_VARS}}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){${DARK_VARS}}
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{
  margin:0; background:var(--bg); color:var(--ink);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  line-height:1.75; font-size:16px;
}
.wrap{max-width:760px;margin:0 auto;padding:0 16px 56px}
.topbar{
  position:sticky;top:0;z-index:9;background:var(--card);
  border-bottom:1px solid var(--line);
  padding:10px 16px;display:flex;align-items:center;gap:10px;flex-wrap:wrap;
}
.topbar b{font-size:16px;color:var(--accent)}
.topbar details{flex:1;min-width:0}
.topbar summary{
  cursor:pointer;list-style:none;color:var(--sub);font-size:14px;
  display:inline-block;padding:4px 10px;border:1px solid var(--line);border-radius:8px;
}
.topbar summary::-webkit-details-marker{display:none}
.toc{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}
.toc a{
  font-size:13px;color:var(--accent);text-decoration:none;
  border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:var(--bg);
}
main{padding-top:18px}
h1,h2,h3{line-height:1.4}
h1{font-size:24px;margin:8px 0 16px}
h2{
  font-size:20px;margin:34px 0 12px;padding-left:10px;
  border-left:4px solid var(--accent2);
}
h3{font-size:17px;margin:26px 0 8px;color:var(--accent)}
p{margin:10px 0}
blockquote{
  margin:12px 0;padding:10px 14px;border-left:4px solid var(--accent);
  background:var(--card);border-radius:0 10px 10px 0;color:var(--ink);
}
blockquote p{margin:6px 0}
code{
  font-family:ui-monospace,Consolas,"Cascadia Mono",monospace;font-size:.9em;
  background:var(--code-bg);color:var(--code-ink);
  border-radius:6px;padding:2px 6px;word-break:break-all;
}
pre{margin:12px 0;padding:0}
pre code{display:block;padding:14px;overflow-x:auto;line-height:1.6;word-break:normal}
.tbl{overflow-x:auto;margin:12px 0;border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;min-width:520px;font-size:14px;background:var(--card)}
th,td{border-bottom:1px solid var(--line);padding:9px 12px;text-align:left;vertical-align:top}
th{background:var(--bg);color:var(--sub);font-weight:600;white-space:nowrap}
tr:last-child td{border-bottom:none}
a{color:var(--accent)}
hr{border:none;border-top:1px solid var(--line);margin:28px 0}
ul,ol{padding-left:1.4em}
li{margin:4px 0}
strong{color:var(--accent)}
.meta{color:var(--sub);font-size:13px;margin-top:32px;text-align:center}

/* index 卡片 */
.hero{padding:40px 0 8px}
.hero h1{font-size:28px}
.cards{display:grid;gap:14px;margin-top:22px}
.card{
  display:block;text-decoration:none;color:var(--ink);
  background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;
}
.card:active{transform:scale(.99)}
.card .t{font-size:18px;font-weight:700;color:var(--accent)}
.card .d{color:var(--sub);font-size:14px;margin-top:6px}
.card .arrow{float:right;color:var(--sub)}
.theme-btn{
  cursor:pointer;border:1px solid var(--line);background:var(--bg);color:var(--sub);
  font-size:13px;border-radius:999px;padding:5px 12px;white-space:nowrap;
}
.theme-btn:active{transform:scale(.97)}

/* 小屏适配 */
@media (max-width:520px){
  body{font-size:15px}
  h1{font-size:21px}
  h2{font-size:18px;margin:26px 0 10px}
  h3{font-size:16px}
  .topbar{padding:8px 12px;padding-top:calc(8px + env(safe-area-inset-top))}
  .topbar details{order:5;flex:1 1 100%}
  .topbar details[open] .toc{max-height:45vh;overflow-y:auto}
  .card{padding:16px;border-radius:14px}
  .card .t{font-size:17px}
  .hero{padding:28px 0 4px}
  .hero h1{font-size:24px}
  pre code{font-size:.82em;padding:10px}
  table{font-size:13px}
}
`;

function pageHtml({ title, body, tocHtml, builtAt }) {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
${THEME_INIT}
<style>${CSS}</style>
</head>
<body>
<div class="topbar">
  <b>${title}</b>
  <details>
    <summary>章节目录</summary>
    <nav class="toc">${tocHtml}</nav>
  </details>
  <a href="index.html" style="font-size:14px;text-decoration:none">首页</a>
  <button class="theme-btn" id="themeBtn" type="button"></button>
</div>
<div class="wrap">
<main>${body}</main>
<p class="meta">生成于 ${builtAt}</p>
</div>
${THEME_JS}
</body>
</html>`;
}

function renderDoc(srcPath, outName, title, linkRewrite) {
  let src = fs.readFileSync(srcPath, 'utf8');

  if (linkRewrite) {
    for (const [from, to] of Object.entries(linkRewrite)) {
      src = src.split(`](${from})`).join(`](${to})`);
    }
  }

  let body = mdIt.render(src);

  // 表格包一层实现手机横向滚动
  body = body
    .replace(/<table>/g, '<div class="tbl"><table>')
    .replace(/<\/table>/g, '</table></div>');

  // 给 h2/h3 加锚点 id，收集 h2 做章节目录（跳过纯「目录」占位节）
  const toc = [];
  let n = 0;
  body = body.replace(/<(h[23])>([\s\S]*?)<\/\1>/g, (m, tag, inner) => {
    const text = inner.replace(/<[^>]+>/g, '').trim();
    const id = 'sec-' + n++;
    if (tag === 'h2' && text !== '目录') toc.push({ id, text });
    return `<${tag} id="${id}">${inner}</${tag}>`;
  });

  const tocHtml = toc.map((t) => `<a href="#${t.id}">${t.text}</a>`).join('');
  const builtAt = new Date().toLocaleString('zh-CN', { hour12: false });
  const html = pageHtml({ title, body, tocHtml, builtAt });

  fs.writeFileSync(path.join(ROOT, outName), html);
  return { kb: (html.length / 1024).toFixed(0), sections: toc.length };
}

const r1 = renderDoc(path.join(ROOT, '..', '面试问答.md'), 'qa.html', '面试问答', null);
const r2 = renderDoc(path.join(ROOT, '..', '前端基础问答.md'), 'basics.html', '前端基础问答', {
  '面试问答.md': 'qa.html',
});
const r3 = renderDoc(path.join(ROOT, '速成手册-vcode与WinUI3.md'), 'cheat.html', '速成手册', null);
const r4 = renderDoc('c:/w/智维宝/vcode/vcode项目经历-简历.md', 'vcode.html', 'vcode 项目经历', null);
const r5 = renderDoc('c:/w/智维宝/dnet/dnet项目经历-简历.md', 'dnet.html', 'dnet 项目经历', null);
fs.copyFileSync(SRC_PDF, path.join(ROOT, 'resume.pdf'));

const builtAt = new Date().toLocaleString('zh-CN', { hour12: false });

const indexHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<title>面试准备</title>
${THEME_INIT}
<style>${CSS}</style>
</head>
<body>
<div class="wrap">
  <div class="hero">
    <h1>面试准备</h1>
    <p style="color:var(--sub);margin:0">简历与面试问答，手机随时看</p>
    <p style="margin:12px 0 0"><button class="theme-btn" id="themeBtn" type="button"></button></p>
  </div>
  <div class="cards">
    <a class="card" href="resume.pdf">
      <span class="arrow">›</span>
      <div class="t">简历（PDF）</div>
      <div class="d">前端 7 年 · 精简投递版 · 2 页</div>
    </a>
    <a class="card" href="qa.html">
      <span class="arrow">›</span>
      <div class="t">面试问答</div>
      <div class="d">项目深挖问答 + 技术栈速览表 + 职责边界口径</div>
    </a>
    <a class="card" href="basics.html">
      <span class="arrow">›</span>
      <div class="t">前端基础问答</div>
      <div class="d">AI 结对重点章 + 基础八股：JS / TS / CSS / React / Vue / 跨端 / 可视化 / 工程化 / 测试 / 性能 / 手写</div>
    </a>
    <a class="card" href="cheat.html">
      <span class="arrow">›</span>
      <div class="t">速成手册</div>
      <div class="d">vcode 与 WinUI3 项目速览：经历叙事 / 业务流程 / 技术弹药库 / 数字锚点 / 上下游协作口径</div>
    </a>
    <a class="card" href="vcode.html">
      <span class="arrow">›</span>
      <div class="t">vcode 项目经历</div>
      <div class="d">AI 编程工具国产化交付：协议翻译 / SSE / 六平台打包 / 官网与用户中心</div>
    </a>
    <a class="card" href="dnet.html">
      <span class="arrow">›</span>
      <div class="t">dnet 项目经历（SD-WAN 组网）</div>
      <div class="d">WinUI3 桌面端 + React19 控制台 1:1 重写 / 微信 SSO / FEATURE_PARITY 验收合同</div>
    </a>
  </div>
  <p class="meta">更新于 ${builtAt}</p>
</div>
${THEME_JS}
</body>
</html>`;

fs.writeFileSync(path.join(ROOT, 'index.html'), indexHtml);
fs.writeFileSync(path.join(ROOT, '.nojekyll'), '');

console.log(
  'OK qa.html', r1.kb + 'KB', 'sections:', r1.sections,
  '| basics.html', r2.kb + 'KB', 'sections:', r2.sections,
  '| cheat.html', r3.kb + 'KB', 'sections:', r3.sections,
  '| vcode.html', r4.kb + 'KB', 'sections:', r4.sections,
  '| dnet.html', r5.kb + 'KB', 'sections:', r5.sections
);
