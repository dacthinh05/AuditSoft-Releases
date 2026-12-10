/* Đưa cỡ chữ và bo góc viết tay về bậc gần nhất trong token-chung.css.
   Trang ở gốc repo do nơi khác sinh ra và có thể bị ghi đè, nên việc này làm ở bước dựng chứ không sửa tay từng trang. */
import { readFileSync } from 'node:fs';

export const tokenCss = readFileSync(new URL('./token-chung.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n').replace(/\/\*[\s\S]*?\*\//g, '').trim();

// So ở hai bề rộng, điện thoại và máy tính, vì các bậc tiêu đề co giãn theo màn hình.
const WIDTHS = [390, 1440];
const UNIT = { px: 1, rem: 16, vw: null };
const length = (text, width) => {
  const parts = text.trim().split(/\s*\+\s*/).map((p) => p.match(/^(-?[\d.]+)(px|rem|vw)$/));
  if (parts.some((m) => !m)) return NaN;
  return parts.reduce((sum, [, n, unit]) => sum + n * (UNIT[unit] ?? width / 100), 0);
};
const pixels = (text) => {
  const clamp = text.match(/^clamp\(([^,]+),([^,]+),([^,]+)\)$/);
  return WIDTHS.map((w) => (clamp ? Math.min(Math.max(length(clamp[1], w), length(clamp[2], w)), length(clamp[3], w)) : length(text, w)));
};
const steps = (prefix) => [...tokenCss.matchAll(/--(\w+)-(\d+):\s*([^;]+);/g)].filter((m) => m[1] === prefix).map(([, , n, value]) => ({ name: `--${prefix}-${n}`, px: pixels(value) }));
const FONT = steps('chu');
const RADIUS = [{ name: null, px: [0, 0] }, ...steps('bo')];
if (FONT.length < 2 || RADIUS.length < 2 || [...FONT, ...RADIUS].some((s) => s.px.some(Number.isNaN))) throw new Error('token-chung.css hỏng');

export const snapped = new Map();
function nearest(list, value) {
  const px = pixels(value);
  if (px.some(Number.isNaN)) return value; // var(), em, phần trăm: để nguyên, bước đo sẽ soát giá trị thật
  let best;
  for (const step of list) {
    const gap = step.px.reduce((sum, p, i) => sum + Math.abs(p - px[i]), 0);
    if (!best || gap <= best.gap) best = { gap, name: step.name }; // bằng nhau thì lấy bậc lớn hơn cho dễ đọc
  }
  const out = best.name ? `var(${best.name})` : '0';
  if (value !== '0') snapped.set(value, best.name ?? '0');
  return out;
}

const END = String.raw`(?=\s*(?:!important\s*)?[;"}])`;
export const snap = (text) => text
  .replace(new RegExp(String.raw`(font-size:\s*)([\d.]+(?:px|rem)|clamp\([^()]+\))${END}`, 'g'), (_, a, v) => a + nearest(FONT, v))
  .replace(new RegExp(String.raw`(\bfont:[^;{}"]*?\s)([\d.]+(?:px|rem))(?=[/\s])`, 'g'), (_, a, v) => a + nearest(FONT, v))
  .replace(new RegExp(String.raw`(border-radius:\s*|--radius-\w+:\s*)([\d.]+(?:px|rem)?(?:\s+[\d.]+(?:px|rem)?)*)${END}`, 'g'), (_, a, list) =>
    a + list.split(/\s+/).map((v) => (v === '0' || parseFloat(v) >= 999 ? v : nearest(RADIUS, v))).join(' '));
