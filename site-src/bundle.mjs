#!/usr/bin/env node
/* Gói trang chủ đã dựng thành một tệp HTML tự mở được: node site-src/bundle.mjs <thư mục dựng> <tệp ra>
   Ảnh, phông, CSS, JavaScript và video nhúng sẵn. Liên kết tới trang con trỏ về tenstartup.com. */
import { readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const [dir, out] = process.argv.slice(2);
if (!dir || !out) throw new Error('Cách dùng: node site-src/bundle.mjs <thư mục dựng> <tệp ra>');
const TYPES = { '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.mp4': 'video/mp4' };
const text = (p) => readFileSync(join(dir, p), 'utf8');
const dataUri = (p) => `data:${TYPES[extname(p)]};base64,${readFileSync(join(dir, p)).toString('base64')}`;

let html = text('index.html');
// Mỗi ảnh chỉ giữ một cỡ để tệp gọn: cỡ lớn nhất, định dạng AVIF.
html = html.replace(/srcset="([^"]+)"/g, (_, set) => `srcset="${set.split(',').pop().trim().split(' ')[0]}"`);
html = html.replace(/<source [^>]*type="image\/webp"[^>]*>\s*/g, '');
html = html.replace(/<img ([^>]*?)srcset="[^"]*" sizes="[^"]*"/g, '<img $1');
html = html.replace(/ sizes="[^"]*"/g, '');
html = html.replace(/\s*<link rel="preload"[^>]*>/g, '').replace(/\s*<script type="speculationrules">[\s\S]*?<\/script>/, '');
html = html.replace(/<link rel="stylesheet" href="\.\/(assets\/[^"?]+)[^"]*">/, (_, p) => `<style>\n${text(p).replace(/url\((fonts\/[^)]+)\)/g, (_m, f) => `url(${dataUri(`assets/${f}`)})`)}</style>`);
html = html.replace(/<script src="\.\/(assets\/[^"?]+)[^"]*" defer><\/script>/, (_, p) => `<script>\n${text(p)}</script>`);
// Video nhúng một lần trong JavaScript; liên kết chỉ mở khung xem.
const video = html.match(/\.\/(assets\/[^"]+\.mp4)/)[1];
html = html.replaceAll(`./${video}`, '#xem-video').replace('video.src = a.href;', `video.src = '${dataUri(video)}';`);
html = html.replace(/(src|srcset|data-poster)="\.\/(assets\/[^"]+)"/g, (_, k, p) => `${k}="${dataUri(p)}"`);
html = html.replace(/href="\.\/#/g, 'href="#').replace(/href="\.\/([^"]*)"/g, 'href="https://tenstartup.com/$1" target="_blank" rel="noopener"');
const left = html.match(/(?:src|href|srcset)="\.\.?\/[^"]*"/g);
if (left) throw new Error(`Còn tài nguyên chưa nhúng: ${left.join(', ')}`);
writeFileSync(out, html);
console.log(`${out}: ${(statSync(out).size / 1048576).toFixed(2)} MB`);
