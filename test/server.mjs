// A stand-in for Supabase's address: POST /rest/v1/rpc/<function>, run as the anonymous role.
import http from 'node:http'; import pg from 'pg';
const pool = new pg.Pool({ host: '127.0.0.1', user: 'postgres', password: 'x', database: 'tour_test', max: 20 });
pool.on('connect', (c) => c.query('set role anon'));
export const rpc = async (f, a) => { const k = Object.keys(a); const r = await pool.query(`select public.${f.replace(/\W/g, '')}(${k.map((x, i) => `${x.replace(/\W/g, '')} => $${i + 1}`).join(', ')}) as r`, k.map((x) => (a[x] && typeof a[x] === 'object' ? JSON.stringify(a[x]) : a[x]))); return r.rows[0].r; };
export const serve = (port) => http.createServer(async (q, s) => { const h = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'content-type': 'application/json' }; if (q.method === 'OPTIONS') { s.writeHead(204, h); return s.end(); } let b = ''; for await (const c of q) b += c; try { const r = await rpc(q.url.split('/').pop(), JSON.parse(b || '{}')); s.writeHead(200, h); s.end(JSON.stringify(r)); } catch (e) { s.writeHead(400, h); s.end(JSON.stringify({ message: e.message })); } }).listen(port);
export const end = () => pool.end();
export const raw = (sql) => pool.query(sql);
if (process.argv[2]) serve(Number(process.argv[2]));
