// Built-in Node HTTP + SQLite server. No npm dependencies required.
// node:sqlite is experimental in some Node 22 releases; use a current Node 22+ / 24 build.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

function loadEnv() {
  const file = path.join(__dirname, '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}
loadEnv();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC = path.join(__dirname, 'public');
const DATA = path.join(__dirname, 'data');
fs.mkdirSync(DATA, { recursive: true });
const db = new DatabaseSync(path.join(DATA, 'bluehouse.sqlite'));
db.exec(`PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS appointments (
 id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT NOT NULL UNIQUE,
 patient_name TEXT NOT NULL, phone TEXT NOT NULL, visit_type TEXT NOT NULL,
 visit_note TEXT NOT NULL DEFAULT '', visit_date TEXT NOT NULL, visit_time TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'Pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS feedback (
 id INTEGER PRIMARY KEY AUTOINCREMENT, first_name TEXT NOT NULL, rating INTEGER NOT NULL,
 message TEXT NOT NULL, consent_to_contact INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 consent_to_publish INTEGER NOT NULL DEFAULT 0, approved INTEGER NOT NULL DEFAULT 0
);`);
const feedbackColumns=db.prepare('PRAGMA table_info(feedback)').all().map(c=>c.name);
if(!feedbackColumns.includes('consent_to_publish')) db.exec('ALTER TABLE feedback ADD COLUMN consent_to_publish INTEGER NOT NULL DEFAULT 0');
if(!feedbackColumns.includes('approved')) db.exec('ALTER TABLE feedback ADD COLUMN approved INTEGER NOT NULL DEFAULT 0');
const rate = new Map();
const mime = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.svg':'image/svg+xml', '.ico':'image/x-icon' };
const json = (res, status, data) => { res.writeHead(status, { 'Content-Type':'application/json; charset=utf-8', 'Cache-Control':'no-store' }); res.end(JSON.stringify(data)); };
function headers(res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'");
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw=''; req.on('data', chunk => { raw += chunk; if (raw.length > 20000) { reject(new Error('Request is too large.')); req.destroy(); } });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON.')); } });
    req.on('error', reject);
  });
}
function clean(v, max) { return typeof v === 'string' ? v.trim().slice(0,max) : ''; }
function validDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v+'T00:00:00Z')); }
function validTime(v) { return /^(0[9]|1\d|2[01]):[0-5]\d$/.test(v); }
function admin(req) {
  const secret = process.env.ADMIN_KEY || '';
  const supplied = req.headers['x-admin-key'] || '';
  if (secret.length < 20 || supplied.length !== secret.length) return false;
  return crypto.timingSafeEqual(Buffer.from(supplied), Buffer.from(secret));
}
function rateLimited(req) {
  const ip = req.socket.remoteAddress || 'unknown'; const now = Date.now();
  const item = rate.get(ip) || { start:now, count:0 };
  if (now - item.start > 60000) { item.start=now; item.count=0; }
  item.count++; rate.set(ip,item); return item.count > 35;
}
async function handle(req,res) {
  headers(res);
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/') && rateLimited(req)) return json(res,429,{error:'Too many requests. Please wait a moment and try again.'});
  if (req.method === 'GET' && url.pathname === '/api/health') return json(res,200,{ok:true,service:'Bluehouse prototype',database:'connected'});
  if (req.method === 'POST' && url.pathname === '/api/appointments') {
    let b; try { b=await readBody(req); } catch(e) { return json(res,400,{error:e.message}); }
    const name=clean(b.name,90), phone=clean(b.phone,24), type=clean(b.type,80), note=clean(b.note,700), date=clean(b.date,10), time=clean(b.time,5);
    if(name.length<2 || phone.length<7 || !/[0-9]/.test(phone) || type.length<2 || !validDate(date) || !validTime(time)) return json(res,400,{error:'Please check your name, phone number, visit type, date and time.'});
    if(date < new Date().toISOString().slice(0,10)) return json(res,400,{error:'Please choose today or a future date.'});
    const reference='BH-'+Date.now().toString(36).toUpperCase()+'-'+crypto.randomBytes(2).toString('hex').toUpperCase();
    try { db.prepare('INSERT INTO appointments (reference,patient_name,phone,visit_type,visit_note,visit_date,visit_time) VALUES (?,?,?,?,?,?,?)').run(reference,name,phone,type,note,date,time); return json(res,201,{ok:true,reference,status:'Pending',message:'Your appointment request has been received. The clinic must confirm it.'}); }
    catch(e) { console.error(e); return json(res,500,{error:'We could not save your request. Please call the clinic.'}); }
  }
  if (req.method === 'GET' && url.pathname === '/api/reviews') { const reviews=db.prepare('SELECT first_name,rating,message,created_at FROM feedback WHERE approved=1 AND consent_to_publish=1 ORDER BY created_at DESC LIMIT 12').all(); return json(res,200,{reviews}); }
  if (req.method === 'POST' && url.pathname === '/api/feedback') {
    let b; try { b=await readBody(req); } catch(e) { return json(res,400,{error:e.message}); }
    const first=clean(b.firstName,40), rating=Number(b.rating), message=clean(b.message,700), consent=!!b.consent, publishConsent=!!b.publishConsent;
    if(!first || !Number.isInteger(rating) || rating<1 || rating>5 || message.length<5) return json(res,400,{error:'Please check your name, rating and message.'});
    db.prepare('INSERT INTO feedback (first_name,rating,message,consent_to_contact,consent_to_publish,approved) VALUES (?,?,?,?,?,0)').run(first,rating,message,consent?1:0,publishConsent?1:0);
    return json(res,201,{ok:true,message:publishConsent?'Thank you. Your feedback is awaiting clinic review. It will only be shown publicly if approved.':'Thank you. Your private feedback has been sent to the clinic team.'});
  }
  if (url.pathname.startsWith('/api/staff/')) {
    if (!admin(req)) return json(res,401,{error:'Staff access key is incorrect or has not been configured.'});
    if (req.method==='GET' && url.pathname==='/api/staff/appointments') return json(res,200,{appointments:db.prepare('SELECT * FROM appointments ORDER BY visit_date ASC, visit_time ASC').all()});
    if (req.method==='GET' && url.pathname==='/api/staff/feedback') return json(res,200,{feedback:db.prepare('SELECT * FROM feedback ORDER BY created_at DESC').all()});
    const reviewPatch=url.pathname.match(/^\/api\/staff\/feedback\/(\d+)$/);
    if(reviewPatch && req.method==='PATCH'){let b;try{b=await readBody(req)}catch(e){return json(res,400,{error:e.message})};if(!['approve','hide','delete'].includes(b.action))return json(res,400,{error:'Invalid review action.'});let result;if(b.action==='delete')result=db.prepare('DELETE FROM feedback WHERE id=?').run(Number(reviewPatch[1]));else result=db.prepare('UPDATE feedback SET approved=? WHERE id=? AND consent_to_publish=1').run(b.action==='approve'?1:0,Number(reviewPatch[1]));return result.changes?json(res,200,{ok:true}):json(res,404,{error:'Review not found or publication permission was not given.'});}
    const patch=url.pathname.match(/^\/api\/staff\/appointments\/(\d+)$/);
    if (patch && req.method==='PATCH') { let b;try{b=await readBody(req)}catch(e){return json(res,400,{error:e.message})};if(!['Pending','Confirmed','Seen','Cancelled'].includes(b.status))return json(res,400,{error:'Invalid status.'});const r=db.prepare('UPDATE appointments SET status=? WHERE id=?').run(b.status,Number(patch[1]));return r.changes?json(res,200,{ok:true}):json(res,404,{error:'Appointment not found.'}); }
    if (patch && req.method==='DELETE') { const r=db.prepare('DELETE FROM appointments WHERE id=?').run(Number(patch[1]));return r.changes?json(res,200,{ok:true}):json(res,404,{error:'Appointment not found.'}); }
    return json(res,404,{error:'Staff endpoint not found.'});
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res,405,{error:'Method not allowed.'});
  let rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname === '/staff' ? '/staff.html' : url.pathname);
  const file = path.resolve(PUBLIC, '.'+rel);
  if (!file.startsWith(PUBLIC + path.sep) && file !== path.join(PUBLIC,'index.html')) return json(res,403,{error:'Forbidden'});
  fs.stat(file,(err,stat)=>{
    if(err || !stat.isFile()) { const fallback=path.join(PUBLIC,'index.html');return fs.createReadStream(fallback).on('error',()=>{res.writeHead(404);res.end('Not found')}).pipe(res); }
    res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':path.extname(file)==='.html'?'no-store':'public, max-age=3600'});
    if(req.method==='HEAD')return res.end(); fs.createReadStream(file).pipe(res);
  });
}
http.createServer((req,res)=>handle(req,res).catch(e=>{console.error(e);if(!res.headersSent)json(res,500,{error:'Unexpected server error.'});else res.end();})).listen(PORT,()=>console.log(`Bluehouse prototype running at http://localhost:${PORT}`));
