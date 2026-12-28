// A stand-in for Supabase's address: POST /rest/v1/rpc/<function>, run as the anonymous role.
import http from 'node:http'; import pg from 'pg';
const pool = new pg.Pool({ host: '127.0.0.1', user: 'postgres', password: 'x', database: 'tour_test', max: 20 });
pool.on('connect', (c) => c.query('set role anon'));
const sql = (v) => (v && typeof v === 'object' ? JSON.stringify(v) : v);
/** Runs something as somebody who is logged in, or as nobody. */
export async function as(user, work) {
  if (!user) return work(pool);
  const c = await pool.connect();
  try {
    await c.query('begin'); await c.query('set local role authenticated'); await c.query("select set_config('request.jwt.sub', $1, true)", [user]);
    const done = await work(c); await c.query('commit'); return done;
  } catch (e) { await c.query('rollback'); throw e; } finally { c.release(); }
}
export const rpc = (f, a = {}, user = null) => as(user, async (c) => { const k = Object.keys(a); const r = await c.query(`select public.${f.replace(/\W/g, '')}(${k.map((x, i) => `${x.replace(/\W/g, '')} => $${i + 1}`).join(', ')}) as r`, k.map((x) => (x === 'p_ids' ? a[x] : sql(a[x])))); return r.rows[0].r; });
const boss = new pg.Pool({ host: '127.0.0.1', user: 'postgres', password: 'x', database: 'tour_test', max: 4 });
export const admin = (text, values) => boss.query(text, values);

// ---- accounts: only as much of Supabase as the app uses. The code in every email is 123456.
const waiting = new Map();
const called = new Map();   // user_metadata
const bad = (code, status = 400) => Object.assign(new Error(code), { code, status });
const session = (u) => ({ access_token: `x.${Buffer.from(JSON.stringify({ sub: u.id, exp: 4102444800 })).toString('base64url')}.x`, refresh_token: u.id, token_type: 'bearer', expires_in: 360000, expires_at: Math.floor(Date.now() / 1000) + 360000, user: { id: u.id, aud: 'authenticated', email: u.email, app_metadata: { providers: ['email'] }, user_metadata: called.get(u.id) || {} } });
const whose = (q) => { try { return JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url')).sub; } catch { return null; } };
const find = async (email) => (await admin('select * from auth.users where email = $1', [email])).rows[0];
async function accounts(q, path, query, b) {
  if (path === 'token' && query.get('grant_type') === 'refresh_token') return session((await admin('select * from auth.users where id = $1', [b.refresh_token])).rows[0]);
  if (path === 'token') { const u = await find(b.email); if (!u || u.password !== b.password) throw bad('invalid_credentials'); return session(u); }
  if (path === 'signup') { waiting.set(b.email, b.password); return { id: '00000000-0000-0000-0000-000000000000', email: b.email }; }
  if (path === 'recover' || path === 'resend') return {};
  if (path === 'verify') {
    if (b.token !== '123456') throw bad('otp_expired', 403);
    if (b.type === 'signup') await admin('insert into auth.users (email, password) values ($1, $2)', [b.email, waiting.get(b.email)]);
    return session(await find(b.email));
  }
  if (path === 'user') { const id = whose(q); if (b.data) called.set(id, { ...called.get(id), ...b.data }); if (b.password) await admin('update auth.users set password = $1 where id = $2', [b.password, id]); return session((await admin('select * from auth.users where id = $1', [id])).rows[0]).user; }
  return {};   // logout
}
async function tables(q, path, query, b) {
  const user = whose(q); const table = path.replace(/\W/g, ''); const where = []; const values = [];
  for (const [k, v] of query) { const m = /^(eq|is|in)\.(.*)$/.exec(v); if (!m || k === 'order') continue; const col = k.replace(/[^\w>'-]/g, ''); values.push(m[2]); where.push(`${col.includes('->>') ? col.replace(/->>(\w+)/, "->>'$1'") : `${col}::text`} = $${values.length}`); }
  const cond = where.length ? ` where ${where.join(' and ')}` : '';
  return as(user, async (c) => {
    if (q.method === 'GET') return (await c.query(`select * from public.${table}${cond}`, values)).rows;
    if (q.method === 'DELETE') { await c.query(`delete from public.${table}${cond}`, values); return []; }
    for (const row of [b].flat()) { const k = Object.keys(row); await c.query(`insert into public.${table} (${k.join(', ')}) values (${k.map((_, i) => `$${i + 1}`).join(', ')}) on conflict (user_id, id) do update set data = excluded.data`, k.map((x) => sql(row[x]))); }
    return [];
  });
}
async function removal(q, b) {
  const { rows: [u] } = await admin('select * from auth.users where id = $1', [whose(q)]);
  if (b.password !== u.password) throw bad('wrong_password', 403);
  await admin('delete from auth.users where id = $1', [u.id]); return { deleted: true };
}
export const serve = (port) => http.createServer(async (q, s) => {
  const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'content-type': 'application/json' };
  if (q.method === 'OPTIONS') { s.writeHead(204, h); return s.end(); }
  let text = ''; for await (const c of q) text += c;
  const { pathname: p, searchParams: query } = new URL(q.url, 'http://x');
  try {
    const b = JSON.parse(text || '{}');
    const r = p === '/admin' ? (await admin(b.sql)).rows : p.includes('/auth/v1/') ? await accounts(q, p.split('/').pop(), query, b) : p.includes('/functions/') ? await removal(q, b) : p.includes('/rpc/') || !p.includes('/rest/') ? await rpc(p.split('/').pop(), b, whose(q)) : await tables(q, p.split('/').pop(), query, b);
    s.writeHead(200, h); s.end(JSON.stringify(r));
  } catch (e) { s.writeHead(e.status || 400, h); s.end(JSON.stringify({ message: e.message, code: e.code, error_code: e.code, error: e.code })); }
}).listen(port);
export const end = async () => { await pool.end(); await boss.end(); };
export const raw = (sql) => pool.query(sql);
if (process.argv[2]) serve(Number(process.argv[2]));
