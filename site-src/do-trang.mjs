#!/usr/bin/env node
/* Đo mọi trang trong sitemap trước mỗi lần đăng. Cần Node 22 trở lên và Chrome, không cần cài gói nào.
     node do-trang.mjs <thư mục đã dựng> --json so-do.json --anh thu-muc-anh
     node do-trang.mjs https://tenstartup.com --co 360,390,1440
     node do-trang.mjs <thư mục đã dựng> --lighthouse 3     (chỉ chạy Lighthouse di động cho trang chủ)
   Đo: tràn ngang, cỡ chữ nhỏ nhất, cỡ chữ và bo góc ngoài token-chung.css, vùng chạm dưới 44px, liên kết hỏng, lỗi console,
   nút chính ở màn đầu. Liên kết nằm giữa câu văn được miễn mốc 44px nhưng vẫn đếm riêng.
   Mã trả về: 0 đạt, 1 trang không đạt, 2 máy đo hỏng (không mở được Chrome, quá giờ) nên chưa biết trang đạt hay không.
   Phần riêng của từng trang web nằm ở do-trang.json cạnh tệp này.
   BẢN GỐC: site-src/do-trang.mjs trong repo AuditSoft-Releases. Nơi khác là bản chép, sửa ở bản gốc rồi chép sang. */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Mọi lỗi không lường trước là lỗi của máy đo, không phải của trang.
let chrome;
let profile;
const broken = (why) => {
  console.error(`MÁY ĐO HỎNG: ${why}`);
  chrome?.kill();
  if (profile) try { rmSync(profile, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 }); } catch { /* Windows còn giữ tệp tạm */ }
  process.exit(2);
};
process.on('uncaughtException', (e) => broken(e?.message ?? e));
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const target = args[0];
if (!target || target.startsWith('--')) throw new Error('Cần thư mục đã dựng hoặc địa chỉ trang, ví dụ: node do-trang.mjs _site');
const HEIGHT = { 1440: 900, 1024: 768, 768: 1024, 390: 844, 360: 640 };
const widths = (opt('--co') ?? '1440,1024,768,390,360').split(',').map(Number);
const shots = opt('--anh');
const SITE = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'do-trang.json'), 'utf8'));
// Quá số phút này thì dừng và coi như máy đo hỏng.
setTimeout(() => broken('quá giờ'), Number(opt('--han') ?? 20) * 60000).unref();
const PHONE = 480;
const PORT = Number(opt('--cong') ?? 4450);
// Trình chặn quảng cáo trên máy đo có thể chèn script của nó vào trang; không tính vào lỗi của trang.
const FOREIGN = /adguard/i;

/* ---------- Máy chủ tĩnh cho thư mục đã dựng ---------- */
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
let server;
let base = target.replace(/\/$/, '');
if (!/^https?:/.test(target)) {
  const root = resolve(target);
  server = createServer((req, res) => {
    let file = join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!existsSync(file)) { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
  });
  await new Promise((ok, fail) => server.once('error', fail).listen(PORT, '127.0.0.1', ok));
  base = `http://127.0.0.1:${PORT}`;
}

/* ---------- Lighthouse di động trang chủ: dùng bản đã có trong bộ nhớ đệm npx, không tải về ---------- */
if (opt('--lighthouse')) {
  const runs = [];
  for (let i = 0; i < Number(opt('--lighthouse')); i++) {
    const out = join(mkdtempSync(join(tmpdir(), 'do-lh-')), 'lh.json');
    const cmd = `npx --offline --yes=false -- lighthouse@12.8.2 ${base}/ --quiet --output=json --output-path="${out}" --blocked-url-patterns="*adguard*" --chrome-flags="--headless=new --disable-extensions"`;
    await new Promise((r) => spawn(cmd, { shell: true, stdio: ['ignore', 'ignore', 'inherit'] }).once('exit', r));
    // Trên Windows lighthouse có thể trả mã lỗi vì không xóa được thư mục tạm dù đã ghi kết quả.
    if (!existsSync(out)) throw new Error('Lighthouse không ra kết quả');
    const { categories, audits } = JSON.parse(readFileSync(out, 'utf8'));
    if (categories.performance.score === null) throw new Error('Lighthouse không chấm được tốc độ');
    runs.push({ ...Object.fromEntries(Object.values(categories).map((c) => [c.id, Math.round(c.score * 100)])), 'LCP ms': Math.round(audits['largest-contentful-paint'].numericValue), 'TBT ms': Math.round(audits['total-blocking-time'].numericValue), CLS: +audits['cumulative-layout-shift'].numericValue.toFixed(3) });
    console.log(JSON.stringify(runs.at(-1)));
  }
  const mid = (k) => runs.map((r) => r[k]).sort((a, b) => a - b)[runs.length >> 1];
  console.log('Số giữa:', JSON.stringify(Object.fromEntries(Object.keys(runs[0]).map((k) => [k, mid(k)]))));
  server?.close();
  server?.closeAllConnections();
  process.exit(0);
}

/* ---------- Chrome qua giao thức gỡ lỗi ---------- */
const chromePath = [process.env.CHROME_PATH, 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((p) => p && existsSync(p));
if (!chromePath) throw new Error('Không thấy Chrome; đặt biến CHROME_PATH');
profile = mkdtempSync(join(tmpdir(), 'do-trang-'));
chrome = spawn(chromePath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wsUrl = await new Promise((ok, fail) => {
  let text = '';
  chrome.stderr.on('data', (d) => { text += d; const m = text.match(/ws:\/\/\S+/); if (m) ok(m[0]); });
  chrome.once('exit', () => fail(new Error('Chrome tắt sớm')));
  setTimeout(() => fail(new Error('Chrome không mở được sau 60 giây')), 60000).unref();
});
const ws = new WebSocket(wsUrl);
await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
let finished = false;
ws.onclose = () => { if (!finished) broken('Chrome tắt giữa chừng'); };
let nextId = 0;
const waiting = new Map();
const listeners = new Set();
ws.onmessage = ({ data }) => {
  const m = JSON.parse(data);
  if (!m.id) { for (const fn of listeners) fn(m); return; }
  const p = waiting.get(m.id);
  waiting.delete(m.id);
  if (m.error) p.fail(new Error(`${p.method}: ${m.error.message}`)); else p.ok(m.result);
};
const send = (method, params = {}, sessionId) => new Promise((ok, fail) => {
  const id = ++nextId;
  waiting.set(id, { ok, fail, method });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

/* ---------- Phần chạy trong trang ---------- */
function inspect(minTap, site) {
  const visible = (el) => {
    if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1 && r.right > 0;
  };
  const label = (el) => (el.innerText || el.getAttribute('aria-label') || el.id || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 60);

  // Giá trị thật của từng bậc cỡ chữ và bo góc ở bề rộng đang đo.
  const root = getComputedStyle(document.documentElement);
  const tokens = (prefix, prop) => {
    const probe = document.body.appendChild(document.createElement('div'));
    const list = [];
    for (let i = 1; root.getPropertyValue(prefix + i); i++) {
      probe.style[prop] = `var(${prefix}${i})`;
      list.push(parseFloat(getComputedStyle(probe)[prop]));
    }
    probe.remove();
    return list;
  };
  const among = (list, px) => list.some((t) => Math.abs(t - px) < 0.06);
  const steps = { font: tokens('--co-', 'fontSize'), radius: tokens('--bo-', 'borderTopLeftRadius') };

  const sizes = {};
  const small = [];
  const offFont = {};
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.data.trim() || /^(SCRIPT|STYLE|NOSCRIPT|OPTION)$/.test(el.tagName) || !visible(el)) continue;
    const px = Math.round(parseFloat(getComputedStyle(el).fontSize) * 100) / 100;
    sizes[px] = (sizes[px] ?? 0) + 1;
    if (px < 12) small.push(`${px}px ${n.data.trim().slice(0, 40)}`);
    if (!among(steps.font, px)) offFont[px] ??= n.data.trim().slice(0, 40);
  }
  // Bo góc: 0, phần trăm (hình tròn, hình tự do) và viên thuốc từ 999px không tính là một mức.
  const radii = {};
  const offRadius = {};
  for (const el of document.body.querySelectorAll('*')) {
    if (!visible(el)) continue;
    for (const pseudo of [null, '::before', '::after']) {
      const c = getComputedStyle(el, pseudo);
      if (pseudo && (c.content === 'none' || c.content === 'normal')) continue;
      for (const corner of new Set([c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius])) {
        const px = parseFloat(corner);
        if (!px || corner.includes('%') || px >= 999) continue;
        radii[px] = (radii[px] ?? 0) + 1;
        if (!among(steps.radius, px)) offRadius[px] ??= `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? `.${el.className.trim().split(/\s+/)[0]}` : ''}${pseudo ?? ''}`;
      }
    }
  }

  // Giữa câu văn: thẻ a không phải nút, và đoạn chứa nó còn chữ khác ngoài các liên kết.
  const inSentence = (el) => {
    if (el.tagName !== 'A' || el.matches(site.nut)) return false;
    const block = el.closest('p, li, td, dd, .faq-answer, details > div, blockquote, figcaption, span:not(a span)');
    if (!block || block.closest('nav')) return false;
    const rest = block.cloneNode(true);
    rest.querySelectorAll('a').forEach((a) => a.remove());
    // Hai khối chữ đứng riêng trong một hàng flex thì liên kết không nằm trong câu.
    if (/flex|grid/.test(getComputedStyle(block).display)) return false;
    return /[\p{L}\d]/u.test(rest.textContent);
  };
  const taps = [...document.querySelectorAll('a[href], button, summary, select, textarea, input:not([type=hidden]), [onclick], [role=button]')].filter(visible);
  const low = [];
  const exempt = [];
  const boxes = [];
  for (const el of taps) {
    const r = el.getBoundingClientRect();
    const w = Math.round(r.width * 10) / 10;
    const h = Math.round(r.height * 10) / 10;
    boxes.push(...[...el.getClientRects()].map((c) => ({ el, r: c })));
    if (w >= minTap && h >= minTap) continue;
    (inSentence(el) ? exempt : low).push({ t: label(el), w, h, zalo: (el.getAttribute('href') ?? '').includes('zalo.me') || undefined });
  }
  // Hai vùng chạm đè lên nhau là dấu hiệu nới vùng bấm sai cách.
  const overlaps = [];
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
    const a = boxes[i], b = boxes[j];
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el) || (site.dinhTren && (a.el.closest(site.dinhTren) || b.el.closest(site.dinhTren)))) continue;
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left);
    const y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > 1 && y > 1) overlaps.push(`${label(a.el)} | ${label(b.el)}`);
  }

  // Bảng rộng hơn khung cắt mép của nó thì mất chữ mà trang không tràn.
  const cut = [...document.querySelectorAll('table')].filter(visible)
    .filter((t) => getComputedStyle(t.parentElement).overflowX === 'hidden' && t.scrollWidth > t.parentElement.clientWidth)
    .map((t) => `${label(t)} (${t.scrollWidth}/${t.parentElement.clientWidth})`);
  const vw = document.documentElement.clientWidth;
  const primary = [...document.querySelectorAll(site.nutChinh)].filter(visible)
    .map((el) => ({ t: label(el), href: el.getAttribute('href'), r: el.getBoundingClientRect() }))
    .filter(({ r }) => r.top >= 0 && r.bottom <= innerHeight)
    .map(({ t, href, r }) => ({ t, href, top: Math.round(r.top), bottom: Math.round(r.bottom) }));
  return {
    overflow: Math.max(0, document.documentElement.scrollWidth - vw),
    minFont: Math.min(...Object.keys(sizes).map(Number)), sizes, small, radii, offFont, offRadius, steps,
    taps: taps.length, low, exempt, overlaps, cut, primary, height: document.documentElement.scrollHeight,
    links: [...document.querySelectorAll('a[href]')].map((a) => a.href),
    ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
  };
}

/* ---------- Đo ---------- */
const origin = new URL(base).origin;
const sitemap = await (await fetch(`${base}/sitemap.xml`)).text();
const pages = [...sitemap.matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)].map((m) => m[1]).filter((p) => /(\/|\.html)$/.test(p));
if (!pages.length) throw new Error('sitemap.xml không có trang nào');
const rows = [];
const linkSources = new Map();
const idsOf = new Map();
if (shots) mkdirSync(shots, { recursive: true });

try {
  for (const path of pages) {
    for (const width of widths) {
      const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const s = (method, params) => send(method, params, sessionId);
      const errors = [];
      const remote = [];
      let loaded;
      const load = new Promise((r) => { loaded = r; });
      const listen = (m) => {
        if (m.sessionId !== sessionId) return;
        if (m.method === 'Page.loadEventFired') loaded();
        let e;
        if (m.method === 'Runtime.exceptionThrown') e = m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text;
        if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') e = m.params.args.map((a) => a.value ?? a.description).join(' ');
        if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') e = `${m.params.entry.text} ${m.params.entry.url ?? ''}`;
        if (!e || FOREIGN.test(e)) return;
        // Tệp ở máy chủ khác (phông, ảnh bìa video) tải hỏng là do mạng lúc đo, chỉ báo chứ không chặn.
        const url = m.params.entry?.source === 'network' ? m.params.entry.url : '';
        (url && new URL(url, base).origin !== origin ? remote : errors).push(e.slice(0, 300));
      };
      listeners.add(listen);
      await Promise.all([s('Page.enable'), s('Runtime.enable'), s('Log.enable'), s('Network.enable')]);
      await s('Network.setBlockedURLs', { urls: ['*adguard*'] });
      const mobile = width <= 768;
      await s('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT[width] ?? 800, deviceScaleFactor: mobile ? 2 : 1, mobile });
      await s('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      // Không theo chế độ sáng tối của máy đo, để máy nào đo cũng ra cùng một trang.
      await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: args.includes('--toi') ? 'dark' : 'light' }] });
      await s('Page.navigate', { url: base + path });
      if (!await Promise.race([load.then(() => true), sleep(60000)])) throw new Error(`${path} ở ${width} không tải xong sau 60 giây`);
      await s('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => 1)', awaitPromise: true });
      await sleep(200);
      const { result, exceptionDetails } = await s('Runtime.evaluate', { expression: `(${inspect})(44, ${JSON.stringify(SITE)})`, returnByValue: true });
      if (exceptionDetails) throw new Error(`${path} ${width}: ${exceptionDetails.exception?.description}`);
      const { links, ids, ...row } = result.value;
      if (width <= PHONE && SITE.menuDienThoai) {
        // Menu điện thoại chỉ hiện khi bấm nên mở ra đo riêng, sau khi đã lấy số của trang.
        row.menuLow = (await s('Runtime.evaluate', { returnByValue: true, expression: `(() => {
          const menu = document.querySelector(${JSON.stringify(SITE.menuDienThoai)});
          menu.showPopover();
          const low = [...menu.querySelectorAll('a, button')].filter((a) => a.getBoundingClientRect().height < 44).map((a) => a.innerText);
          menu.hidePopover();
          return low;
        })()` })).result.value;
      }
      rows.push({ path, width, errors, remote, ...row });
      idsOf.set(path, new Set([...(idsOf.get(path) ?? []), ...ids]));
      for (const href of links) linkSources.set(href, (linkSources.get(href) ?? new Set()).add(path));
      if (shots) {
        const name = path === '/' ? 'trang-chu' : path.split('/').filter(Boolean).join('-');
        const shot = async (file, params) => writeFileSync(join(shots, file), Buffer.from((await s('Page.captureScreenshot', { format: 'png', ...params })).data, 'base64'));
        await shot(`${name}-${width}-man-dau.png`, {});
        if (args.includes('--ca-trang')) await shot(`${name}-${width}-ca-trang.png`, { captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: row.height, scale: mobile ? 0.5 : 1 } });
      }
      listeners.delete(listen);
      await send('Target.closeTarget', { targetId });
    }
    console.error(`đã đo ${path}`);
  }

  /* Liên kết: trong trang phải trả 200 và có đúng neo; ra ngoài thì hỏi một lần. */
  const dead = [];
  const outside = [];
  for (const [href, from] of linkSources) {
    const u = new URL(href);
    if (!/^https?:$/.test(u.protocol)) continue;
    const inside = u.origin === origin;
    if (!inside && args.includes('--khong-hoi-ngoai')) continue;
    let status = 0;
    for (let turn = 0; turn < 3 && (status === 0 || status >= 500); turn++) {
      try {
        // GET cho cả link ngoài vì có trang trả lỗi với HEAD; chỉ đọc mã trả về, không tải nội dung.
        const r = await fetch(u.href.split('#')[0], { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(30000) });
        await r.body?.cancel();
        status = r.status;
      } catch { status = 0; }
    }
    const anchor = decodeURIComponent(u.hash.slice(1));
    const missing = inside && anchor && idsOf.has(u.pathname) && !idsOf.get(u.pathname).has(anchor);
    if (status !== 200 || missing) (inside ? dead : outside).push({ href, status, missing: missing || undefined, from: [...from] });
  }

  /* ---------- Tổng hợp ---------- */
  const sum = (list, f) => list.reduce((n, r) => n + f(r), 0);
  const by = (width) => rows.filter((r) => r.width === width);
  const kinds = (list, k) => new Set(list.flatMap((r) => Object.keys(r[k]))).size;
  const table = widths.map((width) => {
    const r = by(width);
    const home = r.find((x) => x.path === '/');
    return {
      'cỡ': width, 'trang': r.length, 'tràn ngang': r.filter((x) => x.overflow).length, 'chữ nhỏ nhất': Math.min(...r.map((x) => x.minFont)), 'số cỡ chữ': kinds(r, 'sizes'), 'số mức bo': kinds(r, 'radii'),
      'chạm <44': `${sum(r, (x) => x.low.length)}/${sum(r, (x) => x.taps)}`, 'miễn (giữa câu)': sum(r, (x) => x.exempt.length), 'bảng bị cắt': sum(r, (x) => x.cut.length), 'đè nhau': sum(r, (x) => x.overlaps.length),
      'lỗi console': sum(r, (x) => x.errors.length), 'trang chủ <44': home ? `${home.low.length}/${home.taps}, miễn ${home.exempt.length}` : '', 'nút chính màn đầu': home?.primary.length,
    };
  });
  console.table(table);
  const phone = rows.filter((r) => r.width <= PHONE);
  const fails = [];
  for (const r of rows) {
    if (r.overflow) fails.push(`${r.path} ${r.width}: tràn ngang ${r.overflow}px`);
    for (const c of r.cut) fails.push(`${r.path} ${r.width}: bảng bị cắt mép ${c}`);
    for (const e of r.errors) fails.push(`${r.path} ${r.width}: lỗi console ${e}`);
    if (!r.steps.font.length || !r.steps.radius.length) fails.push(`${r.path} ${r.width}: trang chưa nạp token-chung.css`);
    else {
      for (const [px, where] of Object.entries(r.offFont)) fails.push(`${r.path} ${r.width}: cỡ chữ ${px}px ngoài danh sách, ở "${where}"`);
      for (const [px, where] of Object.entries(r.offRadius)) fails.push(`${r.path} ${r.width}: bo góc ${px}px ngoài danh sách, ở ${where}`);
    }
  }
  for (const r of phone) {
    if (r.small.length) fails.push(`${r.path} ${r.width}: ${r.small.length} chỗ chữ dưới 12px, ví dụ ${r.small[0]}`);
    if (r.low.length) fails.push(`${r.path} ${r.width}: ${r.low.length} vùng chạm dưới 44px, ví dụ ${r.low.slice(0, 4).map((x) => `${x.t} (${x.w}x${x.h})`).join('; ')}`);
    if (r.menuLow?.length) fails.push(`${r.path} ${r.width}: menu điện thoại có ${r.menuLow.length} mục dưới 44px`);
    if (r.overlaps.length) fails.push(`${r.path} ${r.width}: vùng chạm đè nhau ${r.overlaps.slice(0, 3).join('; ')}`);
    const want = SITE.nutChinhManDau[r.path];
    if (want !== undefined && r.primary.length !== want) fails.push(`${r.path} ${r.width}: màn đầu có ${r.primary.length} nút chính, cần đúng ${want}`);
  }
  for (const b of dead) fails.push(`liên kết hỏng ${b.href} (${b.missing ? 'không có neo' : b.status}) ở ${b.from[0]}`);
  for (const e of new Set(rows.flatMap((r) => r.remote))) console.log(`Cần xem: tệp ngoài không tải được ${e}`);
  for (const o of outside) console.log(`Cần xem: liên kết ngoài ${o.href} trả mã ${o.status}, ở ${o.from.join(', ')}`);
  console.log(`Liên kết đã hỏi: ${linkSources.size}, hỏng trong trang: ${dead.length}, ngoài trang cần xem: ${outside.length}`);
  if (opt('--json')) writeFileSync(opt('--json'), JSON.stringify({ base, table, fails, broken: dead, outside, rows }, null, 1));
  console.log(fails.length ? `KHÔNG ĐẠT, ${fails.length} điểm:\n  ${fails.join('\n  ')}` : 'ĐẠT');
  process.exitCode = fails.length ? 1 : 0;
} finally {
  finished = true;
  await send('Browser.close').catch(() => {});
  ws.close();
  server?.close();
  server?.closeAllConnections();
  if (chrome.exitCode === null) await Promise.race([new Promise((r) => chrome.once('exit', r)), sleep(5000)]);
  if (chrome.exitCode === null) chrome.kill();
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 400 }); } catch { /* Windows đôi khi giữ tệp tạm thêm vài giây */ }
}
