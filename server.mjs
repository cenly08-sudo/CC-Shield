import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(root, 'public');
const dataDir = path.join(os.homedir(), '.cc-shield');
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
const defaultConfig = {
  proxyUrl: process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '',
  networkMode: 'proxy',
  requireProxy: true,
  blockIpv6: true,
  allowedCountries: ['US', 'GB', 'DE', 'JP', 'SG', 'CA', 'AU', 'NL', 'FR'],
  claudeCommand: 'claude',
  claudeCodeCommand: 'claude',
  monitorEnabled: true,
  monitorIntervalSeconds: 60
};

let config = { ...defaultConfig };
let lastCheck = null;
let monitorTimer = null;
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
    config = { ...defaultConfig, ...JSON.parse(await fs.readFile(configPath, 'utf8')) };
  } catch {}
}

async function saveConfig() {
  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf8');
}

function redactedUrl(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    if (url.username || url.password) {
      url.username = '***';
      url.password = '***';
    }
    return url.toString();
  } catch {
    return value.replace(/:\/\/[^/@]+@/g, '://***@');
  }
}

function publicConfig() {
  return { ...config, proxyUrl: redactedUrl(config.proxyUrl) };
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

function proxyEnvironment(proxyUrl) {
  const env = { ...process.env };
  if (proxyUrl) {
    env.HTTP_PROXY = proxyUrl;
    env.HTTPS_PROXY = proxyUrl;
    env.ALL_PROXY = proxyUrl;
    env.NO_PROXY = '';
    env.http_proxy = proxyUrl;
    env.https_proxy = proxyUrl;
    env.all_proxy = proxyUrl;
    env.no_proxy = '';
  }
  return env;
}

function runCurl(target, { proxyUrl = '', direct = false } = {}) {
  return new Promise((resolve, reject) => {
    const args = ['--silent', '--show-error', '--connect-timeout', '8', '--max-time', '15', '--location', target];
    if (direct) args.unshift('--noproxy', '*');
    const child = spawn(process.platform === 'win32' ? 'curl.exe' : 'curl', args, {
      env: proxyEnvironment(direct ? '' : proxyUrl),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', code => {
      if (code !== 0) reject(new Error(stderr.trim() || `curl exited with ${code}`));
      else resolve(stdout.trim());
    });
  });
}

async function lookupExit(proxyUrl, direct = false) {
  const raw = await runCurl('https://ipwho.is/', { proxyUrl, direct });
  const value = JSON.parse(raw);
  if (value.success === false) throw new Error(value.message || '出口查询失败');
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

function normalizeCountries(value) {
  if (!Array.isArray(value)) return defaultConfig.allowedCountries;
  return value.map(item => String(item).trim().toUpperCase()).filter(item => /^[A-Z]{2}$/.test(item));
}

async function checkEgress() {
  const startedAt = Date.now();
  const proxyUrl = config.proxyUrl || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  const networkMode = config.networkMode === 'tun' ? 'tun' : 'proxy';
  const checks = [];
  let proxyExit = null;
  let directExit = null;
  let proxyError = '';
  let directError = '';

  if (!proxyUrl && config.requireProxy && networkMode === 'proxy') {
    proxyError = '未配置代理出口';
  } else {
    try { proxyExit = await lookupExit(proxyUrl, networkMode === 'tun' && !proxyUrl); } catch (error) { proxyError = error.message; }
  }
  try { directExit = await lookupExit('', true); } catch (error) { directError = error.message; }

  const effectiveExit = proxyExit || directExit;
  if (config.requireProxy) checks.push({ key: 'proxy', label: networkMode === 'tun' ? 'TUN 出口可达' : '代理出口可达', ok: Boolean(effectiveExit), detail: proxyError || (networkMode === 'tun' ? '已通过 TUN 查询出口' : '已通过代理查询出口') });
  const allowed = !effectiveExit || config.allowedCountries.length === 0 || config.allowedCountries.includes(effectiveExit.countryCode);
  checks.push({ key: 'country', label: '地区规则', ok: allowed, detail: effectiveExit ? `${effectiveExit.country} (${effectiveExit.countryCode})` : '等待出口信息' });
  const ipv6Blocked = Boolean(effectiveExit && effectiveExit.ip.includes(':'));
  checks.push({ key: 'ipv6', label: 'IPv6 泄露', ok: !config.blockIpv6 || !ipv6Blocked, detail: ipv6Blocked ? '检测到 IPv6 出口' : '未检测到 IPv6 出口' });
  const sameIp = Boolean(proxyExit?.ip && directExit?.ip && proxyExit.ip === directExit.ip);
  const leak = networkMode === 'proxy' && Boolean(proxyUrl && sameIp);
  const routeOk = networkMode === 'tun' ? Boolean(directExit && (!proxyExit || sameIp)) : !leak && Boolean(proxyExit || !config.requireProxy);
  const routeDetail = networkMode === 'tun'
    ? directError ? 'TUN 出口对比不可用' : proxyExit && sameIp ? 'TUN 与显式代理出口一致' : proxyExit ? 'TUN 与显式代理出口不一致' : 'TUN 出口已接管直连流量'
    : leak ? '代理与直连出口相同' : directError ? '直连对比不可用' : '代理出口与直连出口不同';
  checks.push({ key: 'leak', label: networkMode === 'tun' ? 'TUN 路由一致性' : '直连对比', ok: routeOk, detail: routeDetail });

  const ok = checks.every(item => item.ok);
  lastCheck = {
    ok,
    checkedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
    networkMode,
    proxyConfigured: Boolean(proxyUrl) || networkMode === 'tun',
    proxy: proxyExit,
    direct: directExit,
    checks,
    limitations: ['本检查不能证明 Claude 平台一定不会限制账号', 'WebRTC 和浏览器 DNS 泄露需在受保护浏览器中复核'],
    errors: [proxyError, directError].filter(Boolean)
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
    } catch {}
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
    return json(res, 200, { config: publicConfig(), lastCheck, managed: [...managed].map(([kind, child]) => ({ kind, pid: child.pid })) });
  }
  if (pathname === '/api/config' && req.method === 'POST') {
    const input = await body(req);
    config = {
      ...config,
      ...input,
      allowedCountries: normalizeCountries(input.allowedCountries ?? config.allowedCountries),
      monitorIntervalSeconds: Math.max(15, Number(input.monitorIntervalSeconds ?? config.monitorIntervalSeconds) || 60)
    };
    await saveConfig();
    startMonitor();
    return json(res, 200, { config: publicConfig() });
  }
  if (pathname === '/api/check' && req.method === 'POST') return json(res, 200, await checkEgress());
  if (pathname === '/api/start' && req.method === 'POST') {
    const input = await body(req);
    const kind = input.kind === 'claudeCode' ? 'claudeCode' : 'claude';
    const result = lastCheck?.checkedAt && Date.now() - Date.parse(lastCheck.checkedAt) < 120000 ? lastCheck : await checkEgress();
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
  if (!file.startsWith(publicDir)) return json(res, 403, { error: 'forbidden' });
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
