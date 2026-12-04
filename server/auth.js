import crypto from 'node:crypto';
import { Router } from 'express';
import { q } from './db.js';
import { fail, randomToken, required, str } from './util.js';

const SESSION_DAYS = 30;
const COOKIE = 'sid';

export function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}
export function verifyPassword(pw, stored) {
  const [alg, saltB64, hashB64] = String(stored).split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(hashB64, 'base64');
  const actual = crypto.scryptSync(pw, Buffer.from(saltB64, 'base64'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function parseCookies(header = '') {
  const out = {};
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function startSession(res, userId) {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  q.run('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)', token, userId, expires.toISOString());
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.COOKIE_SECURE === '1',
    expires,
    path: '/',
  });
}

/** Attaches req.user when a valid session cookie is present. */
export function loadUser(req, _res, next) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  if (token) {
    const row = q.get(
      `SELECT u.id, u.email, u.name, u.phone, s.expires_at FROM sessions s
       JOIN users u ON u.id = s.user_id WHERE s.token = ?`,
      token,
    );
    if (row && new Date(row.expires_at) > new Date()) {
      req.user = { id: row.id, email: row.email, name: row.name, phone: row.phone };
      req.sessionToken = token;
    }
  }
  next();
}

export function requireAuth(req, _res, next) {
  if (!req.user) fail(401, '로그인이 필요해요.');
  next();
}

export function myCommunities(userId) {
  return q.all(
    `SELECT c.id, c.name, c.church_name, c.kind, c.cell_label, m.role
     FROM memberships m JOIN communities c ON c.id = m.community_id
     WHERE m.user_id = ? ORDER BY m.joined_at`,
    userId,
  );
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authRouter = Router();

authRouter.post('/signup', (req, res) => {
  const name = required(req.body.name, '이름', 40);
  const email = required(req.body.email, '이메일', 120).toLowerCase();
  const password = String(req.body.password || '');
  const phone = str(req.body.phone, 30);
  if (!EMAIL_RE.test(email)) fail(400, '이메일 형식을 확인해 주세요.');
  if (password.length < 8) fail(400, '비밀번호는 8자 이상이어야 해요.');
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) fail(400, '비밀번호에 영문과 숫자를 함께 넣어 주세요.');
  if (!req.body.agree) fail(400, '이용약관과 개인정보 처리방침에 동의해 주세요.');
  if (q.get('SELECT id FROM users WHERE email = ?', email)) fail(409, '이미 가입된 이메일이에요. 로그인해 주세요.');
  const { id } = q.run(
    'INSERT INTO users (email, password_hash, name, phone) VALUES (?, ?, ?, ?)',
    email,
    hashPassword(password),
    name,
    phone,
  );
  startSession(res, id);
  res.status(201).json({ user: { id, email, name, phone }, communities: [] });
});

authRouter.post('/login', (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  const row = q.get('SELECT * FROM users WHERE email = ?', email);
  if (!row || !verifyPassword(password, row.password_hash)) fail(401, '이메일 또는 비밀번호가 맞지 않아요.');
  startSession(res, row.id);
  res.json({
    user: { id: row.id, email: row.email, name: row.name, phone: row.phone },
    communities: myCommunities(row.id),
  });
});

authRouter.post('/logout', (req, res) => {
  if (req.sessionToken) q.run('DELETE FROM sessions WHERE token = ?', req.sessionToken);
  res.clearCookie(COOKIE, { path: '/' });
  res.json({ ok: true });
});

authRouter.get('/me', (req, res) => {
  if (!req.user) return res.json({ user: null, communities: [] });
  res.json({ user: req.user, communities: myCommunities(req.user.id) });
});

authRouter.patch('/me', requireAuth, (req, res) => {
  const name = required(req.body.name, '이름', 40);
  const phone = str(req.body.phone, 30);
  q.run('UPDATE users SET name = ?, phone = ? WHERE id = ?', name, phone, req.user.id);
  res.json({ user: { ...req.user, name, phone } });
});

authRouter.post('/password', requireAuth, (req, res) => {
  const row = q.get('SELECT password_hash FROM users WHERE id = ?', req.user.id);
  if (!verifyPassword(String(req.body.current || ''), row.password_hash)) fail(400, '현재 비밀번호가 맞지 않아요.');
  const next = String(req.body.next || '');
  if (next.length < 8 || !/[A-Za-z]/.test(next) || !/\d/.test(next))
    fail(400, '새 비밀번호는 영문과 숫자를 포함해 8자 이상이어야 해요.');
  q.run('UPDATE users SET password_hash = ? WHERE id = ?', hashPassword(next), req.user.id);
  q.run('DELETE FROM sessions WHERE user_id = ? AND token != ?', req.user.id, req.sessionToken);
  res.json({ ok: true });
});
