import http from 'node:http';
import path from 'node:path';
import express, { Router } from 'express';
import { ROOT, UPLOAD_DIR } from './db.js';
import { authRouter, loadUser, requireAuth } from './auth.js';
import { loadCommunity } from './access.js';
import { communityRouter, publicCommunityRouter } from './community.js';
import { attendanceRouter, checkinRouter } from './attendance.js';
import { contentRouter, publicBulletinRouter } from './content.js';
import { financeRouter } from './finance.js';
import { HttpError } from './util.js';

const PROD = process.argv.includes('--prod') || process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 5173;

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '12mb' }));
app.use(loadUser);

const api = Router();
api.use('/auth', authRouter);
api.use('/checkin', checkinRouter);
api.use('/public/bulletins', publicBulletinRouter);
api.use(publicCommunityRouter);

const scoped = Router({ mergeParams: true });
scoped.use(requireAuth, loadCommunity);
scoped.use(communityRouter);
scoped.use(attendanceRouter);
scoped.use(contentRouter);
scoped.use(financeRouter);
api.use('/c/:cid', scoped);

api.use((_req, _res, next) => next(new HttpError(404, '요청한 주소를 찾을 수 없어요.')));
api.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? '서버에서 문제가 생겼어요. 잠시 후 다시 시도해 주세요.' : err.message });
});

app.use('/api', api);
app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '30d', immutable: true }));

const server = http.createServer(app);

if (PROD) {
  const dist = path.join(ROOT, 'dist');
  app.use(express.static(dist));
  app.get('/{*splat}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer } = await import('vite');
  const vite = await createServer({
    root: ROOT,
    appType: 'spa',
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
}

server.listen(PORT, () => {
  console.log(`SaltyBank ${PROD ? 'production' : 'dev'} server → http://localhost:${PORT}`);
});
