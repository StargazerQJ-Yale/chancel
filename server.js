// Load .env for local runs; hosting platforms inject env vars directly, so a
// missing file there (no .env deployed) is expected, not an error.
try { process.loadEnvFile(); } catch (err) { if (err.code !== 'ENOENT') throw err; }

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');
const { createClient } = require('@supabase/supabase-js');

const PORT = process.env.PORT || 4247;
const PUBLIC_DIR = path.join(__dirname, 'public');
const PUBLIC_CONFIG_KEYS = ['ClubName', 'Venmo', 'Zelle', 'PayPal', 'Message', 'ShowTotal'];

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY) {
  console.error('\nMissing SUPABASE_URL / SUPABASE_SECRET_KEY in .env — see SETUP.md.\n');
  process.exit(1);
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false }
});

// ---------- data access (Supabase) ----------

async function getEntries() {
  const { data, error } = await supabase.from('entries').select('*').order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

async function insertEntry(fields) {
  const { error } = await supabase.from('entries').insert(fields);
  if (error) throw new Error(error.message);
}

async function updateEntry(id, fields) {
  const { error } = await supabase.from('entries').update(fields).eq('id', id);
  if (error) throw new Error(error.message);
}

async function deleteEntryById(id) {
  const { error } = await supabase.from('entries').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

async function getConfigMap() {
  const { data, error } = await supabase.from('config').select('*');
  if (error) throw new Error(error.message);
  const map = {};
  data.forEach(row => { map[row.key] = row.value; });
  return map;
}

async function setConfigValue(key, value) {
  const { error } = await supabase.from('config').upsert({ key, value });
  if (error) throw new Error(error.message);
}

function pickPublicConfig(config) {
  const out = {};
  PUBLIC_CONFIG_KEYS.forEach(key => { out[key] = config[key]; });
  return out;
}

function computeTotals(entries) {
  let totalReceived = 0, totalInProgress = 0, totalPoints = 0;
  entries.forEach(e => {
    const amt = Number(e.amount) || 0;
    if (e.status === 'Received') {
      totalReceived += amt;
      totalPoints += Number(e.points) || 0;
    } else {
      totalInProgress += amt;
    }
  });
  return { totalReceived, totalInProgress, totalPoints };
}

function getLeaderboard(entries) {
  const map = new Map();
  entries.forEach(e => {
    if (e.status !== 'Received') return;
    const name = (e.name || '').trim() || 'Anonymous';
    const points = Number(e.points) || 0;
    const amount = Number(e.amount) || 0;
    const cur = map.get(name) || { name, points: 0, totalDonated: 0, donationCount: 0 };
    cur.points += points;
    cur.totalDonated += amount;
    cur.donationCount += 1;
    map.set(name, cur);
  });
  return Array.from(map.values()).sort((a, b) => b.points - a.points);
}

// ---------- sessions ----------

const sessions = new Map(); // token -> expiry timestamp
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function createSession() {
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

function isValidSession(token) {
  if (!token) return false;
  const expiry = sessions.get(token);
  if (!expiry || expiry < Date.now()) { sessions.delete(token); return false; }
  return true;
}

function getCookie(req, name) {
  const header = req.headers.cookie;
  if (!header) return null;
  const match = header.split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
}

// ---------- login security ----------

const loginAttempts = new Map(); // ip -> { count, firstAttempt, lockedUntil }
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const LOCKOUT_MS = 15 * 60 * 1000;

function getClientIp(req) {
  return req.socket.remoteAddress || 'unknown';
}

function checkRateLimit(ip) {
  const rec = loginAttempts.get(ip);
  if (!rec) return { limited: false };
  if (rec.lockedUntil) {
    if (rec.lockedUntil > Date.now()) return { limited: true, retryAfterMs: rec.lockedUntil - Date.now() };
    loginAttempts.delete(ip);
  }
  return { limited: false };
}

function recordFailedAttempt(ip) {
  const rec = loginAttempts.get(ip) || { count: 0, firstAttempt: Date.now() };
  if (Date.now() - rec.firstAttempt > ATTEMPT_WINDOW_MS) {
    rec.count = 0;
    rec.firstAttempt = Date.now();
  }
  rec.count += 1;
  if (rec.count >= MAX_ATTEMPTS) rec.lockedUntil = Date.now() + LOCKOUT_MS;
  loginAttempts.set(ip, rec);
}

function recordSuccessfulLogin(ip) {
  loginAttempts.delete(ip);
}

function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

// Fixed-length hash comparison so neither the password's length nor its
// content can be inferred from how long the comparison takes.
function safeCompareHex(a, b) {
  const ba = Buffer.from(String(a), 'hex');
  const bb = Buffer.from(String(b), 'hex');
  if (ba.length !== bb.length || ba.length === 0) return false;
  return crypto.timingSafeEqual(ba, bb);
}

// ---------- http helpers ----------

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', chunk => {
      data += chunk;
      if (data.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      if (!data) return resolve({});
      try { resolve(JSON.parse(data)); } catch (e) { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
  );
}

const MIME = { '.html': 'text/html', '.css': 'text/css', '.js': 'application/javascript' };

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  if (filePath === '/admin') filePath = '/admin.html';
  const resolved = path.join(PUBLIC_DIR, filePath);
  if (!resolved.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(resolved, (err, content) => {
    if (err) { res.writeHead(404); return res.end('Not found'); }
    const ext = path.extname(resolved);
    res.writeHead(200, { 'Content-Type': (MIME[ext] || 'application/octet-stream') + '; charset=utf-8' });
    res.end(content);
  });
}

// ---------- request handling ----------

async function handleApi(req, res, pathname) {
  const token = getCookie(req, 'session');
  const authed = isValidSession(token);

  if (pathname === '/api/public-config' && req.method === 'GET') {
    const [config, entries] = await Promise.all([getConfigMap(), getEntries()]);
    const publicConfig = pickPublicConfig(config);
    publicConfig.totalRaised = computeTotals(entries).totalReceived;
    return sendJson(res, 200, publicConfig);
  }

  if (pathname === '/api/leaderboard' && req.method === 'GET') {
    const entries = await getEntries();
    return sendJson(res, 200, getLeaderboard(entries));
  }

  if (pathname === '/api/login' && req.method === 'POST') {
    const ip = getClientIp(req);
    const rl = checkRateLimit(ip);
    if (rl.limited) {
      return sendJson(res, 429, { error: `Too many attempts. Try again in ${Math.ceil(rl.retryAfterMs / 60000)} minute(s).` });
    }
    const body = await readJsonBody(req);
    const config = await getConfigMap();
    const storedHash = config.AdminPasswordHash || '';
    if (storedHash && safeCompareHex(sha256Hex(body.password || ''), storedHash)) {
      recordSuccessfulLogin(ip);
      const newToken = createSession();
      res.setHeader('Set-Cookie', `session=${newToken}; HttpOnly; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; SameSite=Lax`);
      return sendJson(res, 200, { ok: true });
    }
    recordFailedAttempt(ip);
    return sendJson(res, 401, { error: 'Incorrect password.' });
  }

  if (pathname === '/api/logout' && req.method === 'POST') {
    if (token) sessions.delete(token);
    res.setHeader('Set-Cookie', 'session=; HttpOnly; Path=/; Max-Age=0');
    return sendJson(res, 200, { ok: true });
  }

  // everything below requires auth
  if (!authed) return sendJson(res, 401, { error: 'Not logged in.' });

  if (pathname === '/api/admin/data' && req.method === 'GET') {
    const [entries, config] = await Promise.all([getEntries(), getConfigMap()]);
    const publicConfig = pickPublicConfig(config);
    publicConfig.totalRaised = computeTotals(entries).totalReceived;
    return sendJson(res, 200, {
      entries,
      totals: computeTotals(entries),
      config: publicConfig,
      leaderboard: getLeaderboard(entries)
    });
  }

  if (pathname === '/api/admin/entries' && req.method === 'POST') {
    const body = await readJsonBody(req);
    const amount = Number(body.amount);
    if (!body.name || !amount || amount <= 0) return sendJson(res, 400, { error: 'Name and a positive amount are required.' });
    const status = body.status === 'In Progress' ? 'In Progress' : 'Received';
    let points = (body.points !== undefined && body.points !== null && body.points !== '') ? Number(body.points) : amount;
    if (!Number.isFinite(points) || points < 0) points = amount;
    await insertEntry({ name: body.name, amount, description: body.description || '', status, notes: '', points });
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/admin/change-password' && req.method === 'POST') {
    const body = await readJsonBody(req);
    if (!body.newPassword || String(body.newPassword).length < 4) {
      return sendJson(res, 400, { error: 'Password must be at least 4 characters.' });
    }
    await setConfigValue('AdminPasswordHash', sha256Hex(body.newPassword));
    return sendJson(res, 200, { ok: true });
  }

  const receiveMatch = pathname.match(/^\/api\/admin\/entries\/([^/]+)\/receive$/);
  if (receiveMatch && req.method === 'POST') {
    await updateEntry(receiveMatch[1], { status: 'Received' });
    return sendJson(res, 200, { ok: true });
  }

  const idMatch = pathname.match(/^\/api\/admin\/entries\/([^/]+)$/);

  if (idMatch && req.method === 'PUT') {
    const body = await readJsonBody(req);
    const amount = Number(body.amount);
    if (!body.name || !amount || amount <= 0) return sendJson(res, 400, { error: 'Name and a positive amount are required.' });
    let points = (body.points !== undefined && body.points !== null && body.points !== '') ? Number(body.points) : amount;
    if (!Number.isFinite(points) || points < 0) points = amount;
    const fields = { name: body.name, amount, description: body.description || '', points };
    if (body.status === 'Received' || body.status === 'In Progress') fields.status = body.status;
    await updateEntry(idMatch[1], fields);
    return sendJson(res, 200, { ok: true });
  }

  if (idMatch && req.method === 'DELETE') {
    await deleteEntryById(idMatch[1]);
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/admin/config' && req.method === 'POST') {
    const body = await readJsonBody(req);
    for (const key of PUBLIC_CONFIG_KEYS) {
      if (body[key] !== undefined) await setConfigValue(key, body[key]);
    }
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'Not found.' });
}

const server = http.createServer((req, res) => {
  setSecurityHeaders(res);
  const pathname = decodeURIComponent(req.url.split('?')[0]);
  if (pathname.startsWith('/api/')) {
    handleApi(req, res, pathname).catch(err => sendJson(res, 500, { error: err.message }));
  } else {
    serveStatic(req, res, pathname);
  }
});

server.listen(PORT, async () => {
  const nets = os.networkInterfaces();
  const lanIps = [];
  Object.values(nets).forEach(ifaces => {
    (ifaces || []).forEach(iface => {
      if (iface.family === 'IPv4' && !iface.internal) lanIps.push(iface.address);
    });
  });
  console.log('\nChancellery fund tracker running (data stored in Supabase).');
  console.log(`  On this computer:  http://localhost:${PORT}/`);
  lanIps.forEach(ip => console.log(`  On your wifi:      http://${ip}:${PORT}/`));
  console.log(`  Admin login:       add /admin to either URL above`);

  try {
    const config = await getConfigMap();
    if (!config.AdminPasswordHash) {
      console.log('\n  !! No admin password set in Supabase yet — run supabase-schema.sql in the SQL Editor. !!');
    } else if (config.AdminPasswordHash === sha256Hex('changeme')) {
      console.log('\n  !! Admin password is still the default "changeme" — change it from the Settings tab. !!');
    }
  } catch (err) {
    console.log('\n  !! Could not reach Supabase: ' + err.message + ' !!');
    console.log('  Check .env and make sure you ran supabase-schema.sql in the SQL Editor.');
  }

  console.log('\nPress Ctrl+C to stop the server.\n');
});
