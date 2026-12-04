import { randomBytes, storeImage, toBase64Url } from './platform.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export const fail = (status, message) => {
  throw new HttpError(status, message);
};

const pad = (n) => String(n).padStart(2, '0');
/** YYYY-MM-DD in the server's local time zone. */
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export function addDays(dateStr, n) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return localDate(new Date(y, m - 1, d + n));
}
export const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function randomCode(len = 6) {
  const bytes = randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i++) s += CODE_CHARS[bytes[i] % CODE_CHARS.length];
  return s;
}
export const randomToken = (bytes = 18) => toBase64Url(randomBytes(bytes));

export function str(v, max = 2000) {
  if (v === undefined || v === null) return null;
  const s = String(v).trim();
  return s ? s.slice(0, max) : null;
}
export function required(v, label, max = 200) {
  const s = str(v, max);
  if (!s) fail(400, `${label}을(를) 입력해 주세요.`);
  return s;
}
export function int(v) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
}

const MIME_EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };
/** Stores a base64 data URL image and returns its URL, or null when no image was given. */
export function saveImage(dataUrl) {
  if (!dataUrl) return null;
  if (typeof dataUrl === 'string' && dataUrl.startsWith('/uploads/')) return dataUrl; // already stored
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/.exec(dataUrl);
  if (!m || !MIME_EXT[m[1]]) fail(400, '이미지 형식을 확인해 주세요.');
  if ((m[2].length * 3) / 4 > 6 * 1024 * 1024) fail(400, '이미지는 6MB 이하만 올릴 수 있어요.');
  return storeImage(MIME_EXT[m[1]], m[2], m[1]);
}
