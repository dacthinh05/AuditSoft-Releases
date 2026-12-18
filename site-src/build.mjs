#!/usr/bin/env node
/* Dựng tenstartup.com vào một thư mục riêng, không sửa tệp nguồn nào:
     node site-src/build.mjs --out _site
   Các trang HTML ở gốc repo do script bên AuditSoft-Source sinh ra và có thể bị ghi đè ở lần đăng sau.
   Lệnh này giữ nguyên phần đầu trang (tiêu đề, mô tả, Open Graph, dữ liệu có cấu trúc), thanh menu và chân trang
   của các tệp đó, thay thân trang chủ, nối bộ giao diện chung và đổi mọi chỗ ghi giá thành "Liên hệ". */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeAgentResources } from './agent-ready.mjs';
import { snap, snapped, tokenCss } from './token.mjs';

const SRC = dirname(fileURLToPath(import.meta.url));
const ROOT = dirname(SRC);
const outArg = process.argv.indexOf('--out');
const OUT = resolve(outArg > 0 ? process.argv[outArg + 1] : join(ROOT, '_site'));
if (OUT === ROOT || ROOT.startsWith(OUT + sep)) throw new Error('--out phải là một thư mục con hoặc thư mục riêng');
// Chỉ xóa thư mục do chính lệnh này tạo ra.
const MARKER = 'assets/fonts/OFL.txt';
if (existsSync(OUT) && readdirSync(OUT).length && !existsSync(join(OUT, MARKER))) throw new Error(`${OUT} đã có tệp khác, không ghi đè`);

const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const write = (p, s) => { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, s); };
const hash = (s) => createHash('sha256').update(s).digest('hex').slice(0, 10);
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
const fill = (s, data) => s.replace(/\{\{([\w.]+)\}\}/g, (_, k) => {
  if (!(k in data)) throw new Error(`Thiếu dữ liệu cho {{${k}}}`);
  return data[k];
});
function mustMatch(s, re, what) {
  const m = s.match(re);
  if (!m) throw new Error(`Không thấy ${what}; trang nguồn đã đổi cấu trúc`);
  return m;
}

const ZALO = 'https://zalo.me/0817567008';
const ZALO_LINK = `<a href="${ZALO}" target="_blank" rel="noopener noreferrer" class="nowrap">0817.567.008</a>`;

/* ---------- Bộ cài: link và dung lượng lấy từ bản phát hành mới nhất ---------- */
const PRODUCTS = [
  { key: 'auditsoft', name: 'AuditSoft', repo: 'dacthinh05/AuditSoft-Releases' },
  { key: 'invoicedesk', name: 'InvoiceDesk', repo: 'dacthinh05/InvoiceDesk' },
  { key: 'taxinsight', name: 'TaxInsight', repo: 'dacthinh05/TaxInsight-Releases' },
];

async function installer({ name, repo }) {
  const page = `https://github.com/${repo}/releases/latest`;
  try {
    const token = process.env.GITHUB_TOKEN;
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { accept: 'application/vnd.github+json', ...(token && { authorization: `Bearer ${token}` }) },
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) throw new Error(`GitHub trả mã ${res.status}`);
    const asset = (await res.json()).assets.find((a) => /setup.*\.exe$/i.test(a.name) && a.state === 'uploaded');
    if (!asset) throw new Error('bản phát hành không có bộ cài Setup .exe');
    // Hỏi đúng tệp sẽ tải (chỉ đọc phần đầu phản hồi) rồi so với dung lượng đã công bố.
    const head = await fetch(asset.browser_download_url, { method: 'HEAD', signal: AbortSignal.timeout(20000) });
    const length = Number(head.headers.get('content-length'));
    if (!head.ok || length !== asset.size) throw new Error(`link tải trả mã ${head.status}, ${length} byte, khác ${asset.size} byte đã công bố`);
    return { url: asset.browser_download_url, file: asset.name, bytes: asset.size, mb: Math.round(asset.size / 1048576) };
  } catch (e) {
    console.warn(`CẢNH BÁO ${name}: ${e.message}. Ẩn dung lượng, nút dẫn tới trang phát hành.`);
    return { url: page, mb: null };
  }
}

/* ---------- Giá: đổi thành "Liên hệ" ở mọi trang ---------- */
const contactSection = (name, trial) => `<section id="pricing" class="section">
      <div class="container">
        <div class="contact">
          <div>
            <h2>Giá bản quyền ${name}: Liên hệ</h2>
            <p>${trial} Khi cần mua hoặc gia hạn, nhắn Zalo&nbsp;0817.567.008 để được báo&nbsp;giá.</p>
          </div>
          <div class="contact-actions">
            <a href="${ZALO}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">Nhắn Zalo 0817.567.008</a>
          </div>
        </div>
      </div>
    </section>`;

function dropOffers(node) {
  if (Array.isArray(node)) node.forEach(dropOffers);
  else if (node && typeof node === 'object') {
    delete node.offers;
    Object.values(node).forEach(dropOffers);
  }
}

function contactInsteadOfPrice(html, file) {
  let s = html;
  // Dữ liệu có cấu trúc: bỏ khối offers.
  s = s.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (all, a, json, b) => {
    if (!json.includes('"offers"')) return all;
    const data = JSON.parse(json);
    dropOffers(data);
    return `${a}\n${JSON.stringify(data, null, 2)}\n  ${b}`;
  });
  // Trang sản phẩm: cả khối bảng giá, mã QR và số tài khoản thành khối liên hệ.
  if (/^tools\/\w+\/index\.html$/.test(file)) {
    const name = { auditsoft: 'AuditSoft', invoicedesk: 'InvoiceDesk', taxinsight: 'TaxInsight', vietstock: 'Vietstock TP' }[file.split('/')[1]];
    s = s.replace(/<section id="pricing"[\s\S]*?<\/section>/, (block) => {
      if (!/vietqr|price|VNĐ/i.test(block)) return block;
      const trial = name === 'Vietstock TP'
        ? 'Đang mở dùng thử trực tuyến miễn phí.'
        : mustMatch(block, /<p>(Dùng thử[^.<]*\.)/, `câu dùng thử ở ${file}`)[1];
      return contactSection(name, trial);
    });
    s = s.replace(/\n[ \t]*\/\/ Dynamic VietQR Plan Selector[\s\S]*?(?=\n[ \t]*\/\/ FAQ Accordion)/, '');
    s = s.replace(' & Payment (thanh menu', ' (thanh menu');
    s = s.replace('<!-- 8. Pricing & VietQR Section -->', '<!-- 8. Liên hệ mua -->');
    s = s.replace(/Từ 1\.890\.000 đ\/năm \(tiết kiệm 99%\)/, 'Liên hệ');
    s = s.replace(/Mua Bản Quyền Ngay/, 'Liên hệ mua bản quyền');
  }
  // Cẩm nang: bảng các gói thành một câu liên hệ; các bảng mức phạt không có ô price-cell nên giữ nguyên.
  s = s.replace(/<div class="table-responsive">(?:(?!<\/table>)[\s\S])*?class="price-cell"[\s\S]*?<\/table>\s*<\/div>\s*<p><a href="[^"]*#pricing">[^<]*<\/a><\/p>/g,
    `<p><strong>Giá bản quyền: Liên hệ.</strong> Nhắn Zalo ${ZALO_LINK} để được báo giá.</p>`);
  s = s.replace(/ Giá tính theo máy và trùng với màn hình Bản quyền trong phần mềm\./g, '');
  s = s.replace(/Mỗi phần mềm mua riêng, giá tính theo máy và trùng với màn hình Bản quyền trong phần mềm\./g, 'Mỗi phần mềm cài và mua riêng.');
  s = s.replace(/(\d\. )Bảng giá( \w+)?(?=<)/g, (_, n, p) => `${n}Giá bản quyền${p ?? ''}`);
  s = s.replace(/\(890\.000 đ, 1 năm \/ 2 máy\)/g, 'dùng cho 2 máy');
  s = s.replace(/Các gói còn lại tính theo máy, xem chi tiết ở bảng giá\./g, 'Giá: Liên hệ qua Zalo 0817.567.008.');
  s = s.replace(/2 máy, giá 890\.000 đ\./g, '2 máy. Giá: Liên hệ qua Zalo 0817.567.008.');
  // Menu, chân trang và nút dẫn tới khối giá.
  s = s.replace(/(<a [^>]*#pricing"[^>]*>)\s*(?:Xem bảng giá|Bảng giá)\s*(?=<\/a>)/g, (_, a) => `${a}${a.includes('btn') ? 'Liên hệ mua' : 'Liên hệ'}`);
  return s;
}

function contactInLlms(text) {
  const out = [];
  let inPrices = false;
  for (const line of text.split('\n')) {
    if (line.startsWith('- Bảng giá')) {
      inPrices = true;
      out.push('- Giá bản quyền: Liên hệ qua Zalo 0817.567.008');
    } else if (!(inPrices && line.startsWith('  - '))) {
      inPrices = false;
      out.push(line);
    }
  }
  return out.join('\n');
}

/* ---------- Trang chủ ---------- */
const DOWNLOAD_ICON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.25" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>';
const vnDate = (iso) => iso.slice(0, 10).split('-').reverse().join('/');

/* Ba bài mới nhất: tên và nhóm lấy từ trang danh sách cẩm nang, ngày lấy từ chính bài viết. */
function latestPosts(list, count = 3) {
  const cards = [...list.matchAll(/<a href="\.\.\/(cam-nang\/[^"]+\/)" class="card">\s*<span class="eyebrow">([^<]*)<\/span>\s*<h2[^>]*>([^<]*)<\/h2>/g)];
  if (cards.length < count) throw new Error('Danh sách cẩm nang đã đổi cấu trúc');
  return cards.map(([, href, group, title], order) => ({
    href, title, order,
    group: group.split('·')[0].replace(/^Cẩm nang /, '').trim().replace(/^./, (c) => c.toUpperCase()),
    date: mustMatch(read(join(ROOT, href, 'index.html')), /"datePublished": "([^"]+)"/, `ngày đăng ở ${href}`)[1],
  })).sort((a, b) => b.date.localeCompare(a.date) || b.order - a.order).slice(0, count);
}

// Chỉ làm gọn các lối vào, không sửa tiêu đề bài gốc hoặc bỏ trang cẩm nang.
const GUIDE_SHORTCUTS = [
  ['cam-nang/so-khop-nkc/', 'Đối chiếu sổ nhật ký'],
  ['cam-nang/tai-hoa-don-dien-tu-ca-nam/', 'Tải hóa đơn điện tử'],
  ['cam-nang/tai-to-khai-khong-can-usb-token/', 'Tải tờ khai thuế'],
  ['cam-nang/', 'Tất cả cẩm nang'],
];
const PRODUCT_SHORT = [
  ['AuditSoft', 'Hồ sơ kiểm toán'],
  ['InvoiceDesk', 'Tải và đối soát hóa đơn'],
  ['TaxInsight', 'Tờ khai và giấy nộp tiền'],
  ['Vietstock TP', 'Giao dịch liên kết'],
];
const HOME_POST_TITLES = {
  'doi-chieu-hoa-don-dien-tu-cuoi-nam': 'Đối chiếu hóa đơn cuối năm',
  'khoa-so-ke-toan-cuoi-nam-2026': 'Checklist khóa sổ cuối năm',
  'xu-phat-ke-toan-kiem-toan-2026': 'Xử phạt kế toán, kiểm toán',
};
function withCompactNavigation(html, base) {
  const guideLink = ([href, title]) => '<a class="nav-dropdown-item" href="' + base + href +
    '"><div class="nav-dropdown-title">' + title + '</div></a>';
  const listLink = ([href, title]) => '<li><a class="nav-link" href="' + base + href + '">' + title + '</a></li>';
  let s = html.replace(/(<div id="navMenuProducts"[^>]*>)([\s\S]*?)(?=<\/li>)/,
    (_, open, menu) => open + menu.replace(/<div class="nav-dropdown-title">[\s\S]*?<\/div>\s*<div class="nav-dropdown-desc">[\s\S]*?<\/div>/g,
      item => {
        const exact = PRODUCT_SHORT.find(([name]) => item.includes('>' + name + '<') || item.includes('>' + name + ' <span'));
        return exact ? '<div class="nav-dropdown-title">' + exact[0] + '</div>\n                <div class="nav-dropdown-desc">' + exact[1] + '</div>' : item;
      }));
  s = s.replace(/(<div id="navMenuGuides"[^>]*>)[\s\S]*?(<\/div>\s*<\/li>)/,
    (_, open, close) => open + '\n            ' + GUIDE_SHORTCUTS.map(guideLink).join('\n            ') + '\n          ' + close);
  s = s.replace(/(<div id="navMobileDrawer"[^>]*>)([\s\S]*?)(?=<\/header>)/,
    (_, open, drawer) => {
      const clean = drawer.replace(/(<div class="nav-drawer-title">Hỗ trợ<\/div>\s*<ul>)[\s\S]*?(<\/ul>)/,
        (_, list, close) => list + '\n        ' + [
          GUIDE_SHORTCUTS.at(-1), ['#pricing','Liên hệ'], ['#faq','Câu hỏi thường gặp']
        ].map(listLink).join('\n        ') + '\n      ' + close);
      return open + clean.replace(/(<a href="[^"]*\/tools\/(auditsoft|invoicedesk|taxinsight|vietstock)\/"[^>]*>)[^<]*(<\/a>)/g,
        (all, a, id, close) => {
          const index=['auditsoft','invoicedesk','taxinsight','vietstock'].indexOf(id);
          const [name, kind]=PRODUCT_SHORT[index];
          return a + name + ' · ' + kind + close;
        });
    });
  return s.replace(/(<footer class="footer">[\s\S]*?<\/footer>)/,
    footer => footer.replace(/(<div class="footer-heading">Cẩm nang<\/div>\s*<ul class="footer-list">)[\s\S]*?(<\/ul>)/,
      (_, list, close) => list + '\n            ' + GUIDE_SHORTCUTS.map(listLink).join('\n            ') + '\n          ' + close));
}

const LYNX_SITE = 'https://lynxai.vn/';
function withLynxFooter(html) {
  return html.replace(/<footer class="footer">[\s\S]*?<\/footer>/, (footer) => {
    const afterBrand = /(<div class="footer-brand">[\s\S]*?<\/div>\s*<p>[\s\S]*?<\/p>)/;
    return footer.replace(afterBrand, '$1\n          <a class="footer-lynx" href="' + LYNX_SITE + '">Lynx AI <span aria-hidden="true">↗</span></a>');
  });
}

function homePage(source, list, files, theme) {
  const html = contactInsteadOfPrice(source, 'index.html');
  const faq = [...mustMatch(html, /<section id="faq"[\s\S]*?<\/section>/, 'mục hỏi đáp')[0]
    .matchAll(/<summary>([\s\S]*?)<\/summary>\s*<div>([\s\S]*?)<\/div>/g)];
  if (!faq.length) throw new Error('Mục hỏi đáp đã đổi cấu trúc');

  const data = {
    'icon.download': DOWNLOAD_ICON,
    posts: latestPosts(list).map((p) => `          <a class="h-post" href="./${p.href}"><small>${p.group}</small><h3>${HOME_POST_TITLES[p.href.split("/").filter(Boolean).at(-1)] || p.title}</h3><time datetime="${p.date.slice(0, 10)}">${vnDate(p.date)}</time></a>`).join('\n'),
    faq: faq.map(([, q, a]) => `            <details name="hoi-dap"><summary>${q}</summary><div>${a}</div></details>`).join('\n'),
  };
  for (const { key, name } of PRODUCTS) {
    const f = files[key];
    data[`${key}.url`] = f.url;
    data[`${key}.attrs`] = f.mb ? ` data-bytes="${f.bytes}"` : ' target="_blank" rel="noopener noreferrer"';
    data[`${key}.label`] = f.mb ? `Tải dùng thử · ${f.mb} MB` : 'Mở trang tải bản dùng thử';
    data[`${key}.heroLabel`] = f.mb ? `Tải ${name} dùng thử` : `Mở trang tải ${name}`;
    data[`${key}.heroNote`] = f.mb
      ? `Windows 10/11 · tải thẳng bộ cài ${f.mb} MB · không&nbsp;cần&nbsp;đăng&nbsp;ký`
      : 'Windows 10/11 · không cần đăng ký · dùng thử đủ tính năng';
  }

  const head = mustMatch(html, /^[\s\S]*?<!-- Fonts & Styles -->/, 'phần đầu trang chủ')[0];
  const header = mustMatch(html, /<header class="navbar">[\s\S]*?<\/header>/, 'thanh menu')[0];
  // Chân trang lấy từ trang cẩm nang để mọi trang dùng đúng một mẫu; dòng số phiên bản viết tay thì bỏ ở trang chủ.
  const footer = mustMatch(contactInsteadOfPrice(list, 'cam-nang/index.html'), /<footer class="footer">[\s\S]*?<\/footer>/, 'chân trang')[0]
    .replaceAll('"../', '"./').replace(/\s*<span>Phiên bản mới nhất:[^<]*<\/span>/, '');
  const css = read(join(SRC, 'home.css')).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();
  return withCompactNavigation(withProductIcons(`${head}
  <link rel="ai-catalog" href="/.well-known/ai-catalog.json" type="application/json">
  <link rel="api-catalog" href="/.well-known/api-catalog.json" type="application/json">
  <link rel="alternate" href="/index.md" type="text/markdown">
  <script src="/assets/tenstartup-agent-tools.js?v=${hash(read(join(ROOT, 'assets/tenstartup-agent-tools.js')))}" defer></script>
  <link rel="preload" href="./assets/fonts/be-vietnam-pro-700-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="./assets/fonts/be-vietnam-pro-700-vietnamese.woff2" as="font" type="font/woff2" crossorigin>
  <style>
${inlineCss(theme, './')}
${css}
  </style>
</head>
<body>
  <a href="#noi-dung" class="skip-to-content">Bỏ qua, tới nội dung</a>
  ${header}

${fill(read(join(SRC, 'home.html')), data)}
  ${withLynxFooter(footer)}

  <script src="./assets/nav.js?v=${hash(read(join(ROOT, 'assets/nav.js')))}" defer></script>
  <script>
${read(join(SRC, 'home.js')).trim()}
  </script>
</body>
</html>
`), './');
}

/* ---------- CSS nhúng thẳng vào trang để không phải chờ thêm một lượt tải ---------- */
function withProductIcons(html) {
  // Chỉ thay đường dẫn của icon; giữ nguyên ảnh chụp màn hình, video và logo TenStartup.
  return html.replace(/\bsrc="((?:\.{1,2}\/)*assets\/)(invoicedesk\.png|taxinsight\.svg)"/g,
    (_, base, name) => 'src="' + base + 'trang-chu/app-' + name.split('.')[0] + '.png"');
}
const compact = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s*\n\s*/g, '\n').trim();
// Khối chuyển khoản không còn trên trang nào nên bỏ luôn các dòng CSS của nó.
const inlineCss = (css, base) => compact(css)
  .replace(/,\s*\.vietqr[\w-]*(?=\s*[,{])/g, '')
  .replace(/^\.vietqr[^{}]*\{[^{}]*\}\n?/gm, '')
  .replace(/url\(fonts\//g, `url(${base}assets/fonts/`);

/* ---------- Trang con: cùng bộ giao diện, không đổi đầu ra trang chủ ---------- */
const productCrumb = {
  auditsoft: 'AuditSoft', invoicedesk: 'InvoiceDesk', taxinsight: 'TaxInsight', vietstock: 'Vietstock TP',
};
const themedPages = new Set();
function subpageChrome(s, file, extra) {
  const product = file.match(/^tools\/(\w+)\/index\.html$/)?.[1];
  const kind = product ? 'product' : file === 'cam-nang/index.html' ? 'guides' : file.startsWith('cam-nang/') ? 'article' : 'standard';
  const opening = mustMatch(s, /<body(?:\s[^>]*)?>/i, `thân trang ở ${file}`)[0];
  const main = mustMatch(s, /<main(?:\s[^>]*)?>/i, `nội dung chính ở ${file}`)[0];
  const id = main.match(/\sid="([^"]+)"/)?.[1] ?? 'noi-dung';
  const skip = /class="[^"]*\bskip-to-content\b/.test(s) ? '' : `\n  <a href="#${id}" class="skip-to-content">Bỏ qua, tới nội dung</a>`;
  s = s.replace(opening, `${opening.slice(0, -1)} data-site-page="${kind}">${skip}`);
  const mainAttrs = `${main.includes(' id=') ? '' : ` id="${id}"`}${/\stabindex=/.test(main) ? '' : ' tabindex="-1"'}`;
  s = s.replace(main, `${main.slice(0, -1)}${mainAttrs}>`);
  s = s.replaceAll('class="article-breadcrumbs-current"', 'class="article-breadcrumbs-current" aria-current="page"');
  if (product && productCrumb[product] && !s.includes('class="article-breadcrumbs"')) {
    const grid = mustMatch(s, /<div class="container hero-grid">/, `mở đầu sản phẩm ở ${file}`)[0];
    const here = '../../';
    const crumb = `<nav class="article-breadcrumbs subpage-product-crumb" aria-label="Đường dẫn điều hướng"><a href="${here}">Trang chủ</a><span aria-hidden="true">/</span><a href="${here}#downloads">Sản phẩm</a><span aria-hidden="true">/</span><span aria-current="page">${productCrumb[product]}</span></nav>`;
    s = s.replace(grid, `${grid}\n        ${crumb}`);
  }
  if (kind === 'article') {
    const toc = s.match(/<ul class="article-toc-list">[\s\S]*?<\/ul>/)?.[0];
    const articleHeader = s.match(/<header class="article-header">[\s\S]*?<\/header>/)?.[0];
    // Identical links; CSS exposes only one menu to readers at each viewport.
    if (toc && articleHeader && !/\bid=/.test(toc)) {
      const mobile = `<details class="article-toc-mobile"><summary>Mục lục bài viết</summary>${toc}</details>`;
      s = s.replace(articleHeader, `${articleHeader}\n      ${mobile}`);
    }
  }
  themedPages.add(file);
  return s.replace('</head>', `  <style id="tenstartup-subpages">\n${extra}\n  </style>\n</head>`);
}
function subPage(html, file, theme, extra) {
  if (!html.includes('assets/theme.css')) return html; // trang chuyển hướng cũ
  let s = contactInsteadOfPrice(html, file);
  s = s.replace(/[ \t]*<link rel="preconnect" href="https:\/\/fonts\.[^>]*>\n/g, '');
  s = s.replace(/[ \t]*<link [^>]*fonts\.googleapis\.com[^>]*>\n/g, '');
  s = withProductIcons(s);
  s = s.replaceAll('assets/poster-invoicedesk.jpg" width', 'assets/trang-chu/poster-invoicedesk.webp" width');
  s = s.replace(/<img src="((?:\.\.\/)+)assets\/shot-(\w+)\.webp"(?=[^>]*fetchpriority="high")/, (img, base, name) =>
    `${img} srcset="${base}assets/trang-chu/shot-${name}-800.webp 800w, ${base}assets/shot-${name}.webp 1600w" sizes="(max-width: 1200px) calc(100vw - 32px), 1136px"`);
  s = s.replace(/<link rel="stylesheet" href="((?:\.\.\/)+)assets\/theme\.css[^>]*>/, (_, base) => `<style>\n${inlineCss(theme, base)}\n  </style>`);
  return subpageChrome(withCompactNavigation(withLynxFooter(s), '../'.repeat(file.split('/').length - 1)), file, extra);
}

/* ---------- Kiểm bản dựng: còn giá, mã QR hay số tài khoản thì dừng ---------- */
const PAYMENT = /vietqr|MB ?Bank|số tài khoản|chủ tài khoản|"price-cell|"price-val|"offers"|"lowPrice"|"price"/i;
const SOFTWARE_PRICE = /\b(?:1\.990|4\.490|2\.490|1\.490|1\.190|1\.290|1\.890|490|690|890)\.000\b|\d{3}k\)/;
const ANY_PRICE = /\d{1,3}(?:\.\d{3})+(?:&nbsp;|\s)?(?:đ|VNĐ|VND)(?![\wÀ-ỹ])|\b0 VNĐ/;

function leftovers(out) {
  const bad = [];
  for (const path of walk(out).filter((p) => /\.(html|txt|xml|js|json)$/.test(p))) {
    const file = relative(out, path).split(sep).join('/');
    read(path).split('\n').forEach((line, i) => {
      // Cẩm nang được nêu mức phạt, ngưỡng tiền trong luật nên chỉ soát giá phần mềm.
      // Trong nhật ký phát hành đã ký, cụm này chỉ nói tên file sổ 131/331, không phải hướng dẫn thanh toán.
      // Chỉ bỏ cụm từ kế toán cụ thể khỏi phép soát; không sửa version.json hoặc nới các kiểm tra khác.
      const paymentLine = file === 'version.json' && /^\s*"Chốt công nợ nhận đúng sổ 131, 331 khi tên file /.test(line)
        ? line.replace('không ghi số tài khoản (ví dụ', 'không ghi mã TK kế toán (ví dụ')
        : line;
      const hit = paymentLine.match(PAYMENT) ?? line.match(SOFTWARE_PRICE) ?? (file.startsWith('cam-nang/') ? null : line.match(ANY_PRICE));
      if (hit) bad.push(`${file}:${i + 1}: ${hit[0]}`);
    });
  }
  return bad;
}

/* ---------- Dựng ---------- */
const SKIP = new Set(['.git', '.github', '.gitignore', '.claude', 'site-src', 'plans', 'docs', relative(ROOT, OUT).split(sep)[0]]);
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
for (const name of readdirSync(ROOT)) if (!SKIP.has(name)) cpSync(join(ROOT, name), join(OUT, name), { recursive: true });

cpSync(join(SRC, 'fonts'), join(OUT, 'assets/fonts'), { recursive: true });
cpSync(join(SRC, 'images'), join(OUT, 'assets/trang-chu'), { recursive: true });
const theme = `${tokenCss}\n${read(join(ROOT, 'assets/theme.css'))}\n${read(join(SRC, 'so-cai.css'))}\n${read(join(SRC, 'tail.css'))}`;
const subpageCss = compact(read(join(SRC, 'subpages.css')));

const files = Object.fromEntries(await Promise.all(PRODUCTS.map(async (p) => [p.key, await installer(p)])));
const changed = [];
for (const path of walk(OUT).filter((p) => p.endsWith('.html'))) {
  const file = relative(OUT, path).split(sep).join('/');
  if (file === 'index.html') continue;
  const before = read(path);
  if (contactInsteadOfPrice(before, file) !== before) changed.push(file);
  write(path, snap(subPage(before, file, theme, subpageCss)));
}
write(join(OUT, 'index.html'), snap(homePage(read(join(ROOT, 'index.html')), read(join(ROOT, 'cam-nang/index.html')), files, theme)));
for (const name of ['llms.txt', 'llms-full.txt']) write(join(OUT, name), contactInsteadOfPrice(contactInLlms(read(join(ROOT, name))), name));

writeAgentResources(OUT);

const bad = leftovers(OUT);
if (bad.length) {
  console.error(`DỪNG: bản dựng còn giá hoặc thông tin chuyển khoản:\n${bad.join('\n')}`);
  process.exit(1);
}
for (const { key, name } of PRODUCTS) console.log(`${name}: ${files[key].file ?? 'trang phát hành'} ${files[key].bytes ?? ''}`);
console.log(`Trang con dùng giao diện TenStartup: ${themedPages.size}`);
console.log(`Trang con có chữ về giá đã đổi: ${changed.length}\n  ${changed.join('\n  ')}`);
console.log(`Cỡ chữ, bo góc viết tay đã đưa về token-chung.css: ${[...snapped].map(([from, to]) => `${from} → ${to}`).join('; ') || 'không có'}`);
console.log(`Xong: ${walk(OUT).length} tệp, ${(walk(OUT).reduce((n, p) => n + statSync(p).size, 0) / 1048576).toFixed(1)} MB, ở ${OUT}`);
