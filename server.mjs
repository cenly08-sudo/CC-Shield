import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';
import { defaultConfig, normalizeConfig, publicConfig, proxyEnvironment } from './config.mjs';
import { evaluateEgress } from './egress.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = path.resolve(process.env.SHIELD_DATA_DIR || path.join(os.homedir(), '.cc-shield'));
const configPath = path.join(dataDir, 'config.json');
const port = Number(process.env.SHIELD_PORT || 46721);
const appUrl = `http://127.0.0.1:${port}`;
const isPackaged = Boolean(process.pkg);
const shouldOpenBrowser = process.env.SHIELD_OPEN_BROWSER !== '0' && (isPackaged || process.env.SHIELD_OPEN_BROWSER === '1');

if (isPackaged && process.platform === 'win32' && process.env.SHIELD_BACKGROUND !== '1') {
  const background = spawn(process.execPath, [], {
    detached: true,
    windowsHide: true,
    stdio: 'ignore',
    env: { ...process.env, SHIELD_BACKGROUND: '1' }
  });
  background.unref();
  process.exit(0);
}
let config = { ...defaultConfig };
let lastCheck = null;
let monitorTimer = null;
let configRevision = 0;
let checking = null;
const managed = new Map();

function openApp() {
  if (process.platform !== 'win32') return;
  const opener = spawn('cmd.exe', ['/d', '/s', '/c', 'start', '', appUrl], {
    detached: true,
    windowsHide: true,
    stdio: 'ignore'
  });
  opener.unref();
}

async function loadConfig() {
  try {
    const saved = JSON.parse(await fs.readFile(configPath, 'utf8'));
    config = normalizeConfig(saved);
    config.setupComplete = saved.setupComplete === true || (saved.setupComplete === undefined && Boolean(config.proxyUrl || saved.networkMode === 'tun'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw new Error('无法读取个人设置，请检查配置文件格式或权限');
  }
}

async function saveConfig(value = config) {
  await fs.mkdir(dataDir, { recursive: true, mode: 0o700 });
  await fs.writeFile(configPath, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function json(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

function body(req) {
  return new Promise((resolve, reject) => {
    let value = '';
    req.on('data', chunk => { value += chunk; if (value.length > 100000) reject(new Error('request too large')); });
    req.on('end', () => { try { resolve(value ? JSON.parse(value) : {}); } catch (error) { reject(error); } });
    req.on('error', reject);
  });
}

function runCurl(target, { proxyUrl = '', direct = false } = {}) {
  return new Promise((resolve, reject) => {
    const args = ['--disable', '--silent', '--show-error', '--connect-timeout', '8', '--max-time', '15', '--proto', '=https', '--proto-redir', '=https', '--location'];
    if (direct) args.push('--noproxy', '*');
    args.push(target);
    const child = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', args, {
      env: proxyEnvironment(direct ? '' : proxyUrl),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.resume();
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) reject(new Error(`出口查询失败（curl ${code}），请检查代理地址、凭据和网络连接`));
      else resolve(stdout.trim());
    });
  });
}

async function lookupExit(proxyUrl, direct = false) {
  const raw = await runCurl('https://ipwho.is/', { proxyUrl, direct });
  const value = JSON.parse(raw);
  if (value.success === false || !isIP(value.ip)) throw new Error('出口服务未返回有效 IP');
  return {
    ip: value.ip || '',
    country: value.country || '',
    countryCode: value.country_code || '',
    region: value.region || '',
    city: value.city || '',
    isp: value.connection?.isp || '',
    org: value.connection?.org || '',
    asn: value.connection?.asn || ''
  };
}

async function checkEgress() {
  if (!checking) {
    checking = performCheck().finally(() => { checking = null; });
  }
  return checking;
}

async function performCheck() {
  const startedAt = Date.now();
  const revision = configRevision;
  const settings = { ...config, allowedCountries: [...config.allowedCountries] };
  let proxyExit = null;
  let directExit = null;
  let proxyError = '';
  let directError = '';

  if (settings.setupComplete) {
    await Promise.all([
      (async () => {
        if (!settings.proxyUrl) return;
        try { proxyExit = await lookupExit(settings.proxyUrl); } catch (error) { proxyError = error.message; }
      })(),
      (async () => {
        try { directExit = await lookupExit('', true); } catch (error) { directError = error.message; }
      })()
    ]);
  }
  if (revision !== configRevision) throw new Error('设置已更改，请重新检测');
  lastCheck = {
    ...evaluateEgress(settings, { proxyExit, directExit, proxyError, directError }),
    checkedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt
  };
  return lastCheck;
}

function startMonitor() {
  if (monitorTimer) clearInterval(monitorTimer);
  if (!config.monitorEnabled) return;
  monitorTimer = setInterval(async () => {
    if (!managed.size) return;
    try {
      const result = await checkEgress();
      if (!result.ok) await stopManaged('egress-failed');
    } catch { await stopManaged('check-failed'); }
  }, Math.max(15, Number(config.monitorIntervalSeconds) || 60) * 1000);
}

function startManaged(kind) {
  const command = kind === 'claudeCode' ? config.claudeCodeCommand : config.claudeCommand;
  if (!command) throw new Error('未配置启动命令');
  const child = spawn(command, { shell: true, detached: true, windowsHide: false, stdio: 'ignore', env: proxyEnvironment(config.proxyUrl) });
  child.unref();
  managed.set(kind, child);
  child.once('exit', () => { if (managed.get(kind) === child) managed.delete(kind); });
  return { kind, pid: child.pid, command };
}

async function stopManaged(reason = 'manual') {
  const stopped = [];
  for (const [kind, child] of managed) {
    if (process.platform === 'win32') {
      await new Promise(resolve => {
        const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { windowsHide: true, stdio: 'ignore' });
        killer.once('close', resolve);
        killer.once('error', resolve);
      });
    } else {
      try { process.kill(-child.pid, 'SIGTERM'); } catch {}
    }
    stopped.push({ kind, pid: child.pid, reason });
    managed.delete(kind);
  }
  return stopped;
}

async function api(req, res, pathname) {
  if (pathname === '/api/state' && req.method === 'GET') {
    return json(res, 200, { version: '0.2.0', license: 'MIT', setupRequired: !config.setupComplete, config: publicConfig(config), lastCheck, managed: [...managed].map(([kind, child]) => ({ kind, pid: child.pid })) });
  }
  if (pathname === '/api/config' && req.method === 'POST') {
    const input = await body(req);
    let next;
    try {
      next = normalizeConfig(input, config);
      if (next.networkMode === 'proxy' && next.requireProxy && !next.proxyUrl) throw new Error('请填写你自己的代理地址，或选择 TUN 全局接管模式');
    } catch (error) { return json(res, 400, { error: error.message }); }
    next.setupComplete = true;
    await saveConfig(next);
    config = next;
    configRevision += 1;
    lastCheck = null;
    await stopManaged('config-changed');
    startMonitor();
    return json(res, 200, { config: publicConfig(config), setupRequired: false });
  }
  if (pathname === '/api/check' && req.method === 'POST') return json(res, 200, await checkEgress());
  if (pathname === '/api/start' && req.method === 'POST') {
    const input = await body(req);
    const kind = input.kind === 'claudeCode' ? 'claudeCode' : 'claude';
    const result = await checkEgress();
    if (!result.ok) return json(res, 412, { error: '出口检查未通过，已阻止启动', check: result });
    if (managed.has(kind)) return json(res, 200, { alreadyRunning: true, kind, pid: managed.get(kind).pid });
    return json(res, 200, { started: true, process: startManaged(kind) });
  }
  if (pathname === '/api/stop' && req.method === 'POST') return json(res, 200, { stopped: await stopManaged('manual') });
  return json(res, 404, { error: 'not found' });
}

async function staticFile(res, pathname) {
  const relative = pathname === '/' ? '/index.html' : pathname;
  const file = path.normalize(path.join(publicDir, relative));
  if (!file.startsWith(publicDir + path.sep)) return json(res, 403, { error: 'forbidden' });
  try {
    const content = await fs.readFile(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8';
    res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(content);
  } catch { json(res, 404, { error: 'not found' }); }
}

await loadConfig();
await saveConfig();
startMonitor();
const server = http.createServer(async (req, res) => {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    if (req.headers.host !== `127.0.0.1:${port}` || (req.headers.origin && req.headers.origin !== appUrl) || req.headers['sec-fetch-site'] === 'cross-site') {
      return json(res, 403, { error: '只允许从 CC Shield 本机页面访问' });
    }
    if (req.method !== 'GET' && req.method !== 'HEAD' && (req.headers['x-cc-shield'] !== '1' || req.headers['content-type']?.split(';')[0].trim() !== 'application/json')) {
      return json(res, 403, { error: '请使用 CC Shield 页面提交设置' });
    }
    const url = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
    if (url.pathname.startsWith('/api/')) await api(req, res, url.pathname);
    else await staticFile(res, url.pathname);
  } catch (error) {
    json(res, 500, { error: error.message || 'internal error' });
  }
});

server.on('error', error => {
  if (error.code === 'EADDRINUSE' && shouldOpenBrowser) {
    openApp();
    process.exit(0);
  }
  throw error;
});

server.listen(port, '127.0.0.1', () => {
  console.log(`CC Shield running at ${appUrl}`);
  if (shouldOpenBrowser) setTimeout(openApp, 300);
});
