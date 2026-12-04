/**
 * Browser replacement for server/db.js (demo build only): SQLite compiled to WebAssembly (sql.js),
 * saved to IndexedDB after every change. Exposes the same `q` / `tx` helpers as the Node version.
 */
import initSqlJs from 'sql.js';
import wasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import { SCHEMA } from '../../server/schema.js';
import { clearAll, loadBytes, saveBytes } from './store.js';

const KEY = 'app.db';
const SQL = await initSqlJs({ locateFile: () => wasmUrl });
const saved = await loadBytes(KEY);
export const db = saved ? new SQL.Database(saved) : new SQL.Database();
db.exec('PRAGMA foreign_keys = ON;');
db.exec(SCHEMA);

const clean = (params) =>
  params.map((v) => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));

function rows(sql, params, limit = Infinity) {
  const stmt = db.prepare(sql);
  try {
    stmt.bind(clean(params));
    const out = [];
    while (out.length < limit && stmt.step()) out.push(stmt.getAsObject());
    return out;
  } finally {
    stmt.free();
  }
}

export const q = {
  get: (sql, ...p) => rows(sql, p, 1)[0],
  all: (sql, ...p) => rows(sql, p),
  run: (sql, ...p) => {
    db.run(sql, clean(p));
    const changes = db.getRowsModified();
    const id = db.exec('SELECT last_insert_rowid()')[0].values[0][0];
    return { changes, id: Number(id) };
  },
};

export function tx(fn) {
  db.exec('BEGIN');
  try {
    const r = fn();
    db.exec('COMMIT');
    return r;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

let timer = null;
/** Saves the database to IndexedDB shortly after a change. */
export function persistSoon() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const bytes = db.export(); // export() resets pragmas, so turn foreign keys back on
    db.exec('PRAGMA foreign_keys = ON;');
    saveBytes(KEY, bytes).catch((e) => console.warn('데모 데이터 저장 실패', e));
  }, 250);
}

export async function resetDemoData() {
  clearTimeout(timer);
  await clearAll();
}
