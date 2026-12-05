const state = { checks: 0, blocked: 0, config: null, lastCheck: null };
const $ = id => document.getElementById(id);

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'content-type': 'application/json', 'x-cc-shield': '1' } });
  const value = await response.json();
  if (!response.ok) throw Object.assign(new Error(value.error || '请求失败'), { data: value });
  return value;
}

function log(message) {
  const box = $('eventLog');
  const stamp = new Date().toLocaleTimeString();
  box.textContent = `[${stamp}] ${message}\n` + (box.textContent === '等待操作记录…' ? '' : box.textContent);
}

function setStatus(ok, title, subtitle) {
  $('stateDot').className = `dot ${ok === null ? '' : ok ? 'ok' : 'bad'}`;
  $('heroDot').className = `status-dot ${ok === null ? '' : ok ? 'ok' : 'bad'}`;
  $('stateText').textContent = ok === null ? '未检测' : ok ? '本次检测通过' : '未通过 · 已阻止';
  $('heroTitle').textContent = title;
  $('heroSubtitle').textContent = subtitle;
  $('successValue').textContent = ok === null ? '—' : ok ? '通过' : '阻断';
  $('successValue').className = `stat-value ${ok === false ? 'bad' : 'good'}`;
  $('successNote').textContent = ok ? '可以启动托管进程' : ok === false ? '请修复出口后重试' : '未运行';
}

function renderCheck(result) {
  state.lastCheck = result;
  if (state.checkedAt !== result.checkedAt) state.checks += 1;
  state.checkedAt = result.checkedAt;
  $('checkCount').textContent = state.checks;
  $('lastChecked').textContent = `最近检查 ${new Date(result.checkedAt).toLocaleTimeString()}`;
  $('proxyBadge').textContent = result.proxyConfigured ? result.networkMode === 'tun' ? 'TUN 已确认' : '代理已确认' : '代理未配置';
  $('proxyBadge').className = result.proxyConfigured ? 'ok' : '';
  $('leakValue').textContent = result.ok ? '通过' : '阻断';
  $('leakValue').className = `stat-value ${result.ok ? 'good' : 'bad'}`;
  $('leakNote').textContent = result.ok ? '未发现阻断条件' : '存在不合规条件';
  setStatus(result.ok, result.ok ? '出口符合已设置规则' : '已阻断 · 出口未通过', result.ok ? '启动时会重新检查；检测结果不代表账号安全保证。' : '请检查网络与个人设置后重新检测。');
  const exit = result.networkMode === 'tun' ? result.direct : state.config?.proxyUrl ? result.proxy : result.direct;
  $('exitCountry').textContent = exit ? `${exit.countryCode || '??'} · ${exit.country || '未知地区'}` : '未获取';
  $('exitCountry').className = `mini-badge ${result.ok ? 'ok' : 'bad'}`;
  $('exitDetails').innerHTML = exit ? [['IP', exit.ip], ['地区', `${exit.country || '未知'} / ${exit.region || '未知'}`], ['ISP / ASN', `${exit.isp || '未知'} / ${exit.asn || '未知'}`]].map(([label, value]) => `<div class="exit-item"><small>${label}</small><strong>${escapeHtml(value)}</strong></div>`).join('') : '<div class="empty-state">未获取到出口信息。</div>';
  $('checkList').innerHTML = result.checks.map(item => `<div class="check-row ${item.ok ? 'ok' : 'bad'}"><span>${item.ok ? '✓' : '×'}</span><div><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.detail)}</small></div></div>`).join('');
  $('diagnosticResults').innerHTML = result.checks.map(item => `<div class="diag-row ${item.ok ? 'ok' : 'bad'}"><div><span class="diag-icon">${item.ok ? '✓' : '×'}</span><div><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.detail)}</small></div></div><span class="mini-badge ${item.ok ? 'ok' : 'bad'}">${item.ok ? '通过' : '阻断'}</span></div>`).join('');
}

function escapeHtml(value) { return String(value ?? '').replace(/[&<>'"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character])); }

async function check() {
  $('checkButton').disabled = true;
  $('checkButton').textContent = '检查中…';
  try { renderCheck(await request('/api/check', { method: 'POST', body: '{}' })); log(state.lastCheck.ok ? '出口检查通过。' : '出口检查未通过，启动已阻断。'); if (!state.lastCheck.ok) state.blocked += 1; $('blockedValue').textContent = state.blocked; }
  catch (error) { setStatus(false, '检查失败', error.message); log(`检查失败：${error.message}`); }
  finally { $('checkButton').disabled = false; $('checkButton').textContent = '检查出口'; }
}

async function start(kind) {
  try { const value = await request('/api/start', { method: 'POST', body: JSON.stringify({ kind }) }); log(`${kind === 'claudeCode' ? 'Claude Code' : 'Claude'} 已启动，PID ${value.process?.pid || value.pid || '未知'}。`); renderManaged(value); }
  catch (error) { if (error.data?.check) { renderCheck(error.data.check); state.blocked += 1; $('blockedValue').textContent = state.blocked; } log(error.message); }
}

function renderManaged(value) { $('claudeBadge').textContent = value.process ? `${value.process.kind === 'claudeCode' ? 'Claude Code' : 'Claude'} 运行中` : '托管进程运行中'; $('claudeBadge').className = 'ok'; }

async function stop() { const value = await request('/api/stop', { method: 'POST', body: '{}' }); $('claudeBadge').textContent = 'Claude 未启动'; $('claudeBadge').className = ''; log(value.stopped?.length ? '已停止托管进程。' : '当前没有托管进程。'); }

function showPage(name) { document.querySelectorAll('.page').forEach(page => page.classList.toggle('active-page', page.id === `${name}Page`)); document.querySelectorAll('.nav-item').forEach(item => item.classList.toggle('active', item.dataset.page === name)); $('pageTitle').textContent = ({ home: '首页', proxy: '代理设置', browser: '保护浏览器', code: 'Code', diagnostics: '检测与诊断', maintenance: '更新与维护' })[name]; }

function updateSetup(config) {
  $('setupNotice').hidden = config.setupComplete;
  for (const id of ['startClaudeButton', 'startCodeButton', 'codeStartButton']) $(id).disabled = !config.setupComplete;
  $('proxyHint').textContent = config.proxyHasCredentials ? '凭据已隐藏。修改其他设置时会保留原凭据；更换代理时请输入完整地址。' : '填写你自己的本地代理或远程代理地址，支持 HTTP、HTTPS、SOCKS5 / SOCKS5H。TUN 模式可留空。';
}

function fillConfig(config) {
  state.config = config;
  $('networkMode').value = config.networkMode;
  $('proxyUrl').value = config.proxyUrl;
  $('allowedCountries').value = config.allowedCountries.join(', ');
  $('requireProxy').checked = config.requireProxy;
  $('blockIpv6').checked = config.blockIpv6;
  $('monitorEnabled').checked = config.monitorEnabled;
  $('monitorInterval').value = config.monitorIntervalSeconds;
  $('claudeCommand').value = config.claudeCommand;
  $('codeCommand').value = config.claudeCodeCommand;
  $('codeCommandLabel').textContent = config.claudeCodeCommand;
  updateSetup(config);
}

function resetCheck() {
  state.lastCheck = null;
  setStatus(null, state.config?.setupComplete ? '设置已保存，等待出口检查' : '先绑定你自己的代理', '配置自己的代理，或开启自己的 VPN 并选择 TUN 模式。');
  $('lastChecked').textContent = '尚未检测';
  $('proxyBadge').textContent = state.config?.setupComplete ? '等待检测' : '代理未配置';
  $('leakValue').textContent = '—';
  $('leakNote').textContent = '等待检查';
  $('exitCountry').textContent = '未获取';
  $('exitDetails').innerHTML = '<div class="empty-state">请使用当前设置重新检测。</div>';
  $('checkList').innerHTML = '<div class="empty-state">当前设置尚未检测。</div>';
  $('diagnosticResults').innerHTML = '<div class="empty-state">当前设置尚未检测。</div>';
}

async function saveSettings(input) {
  try {
    const value = await request('/api/config', { method: 'POST', body: JSON.stringify(input) });
    fillConfig(value.config);
    resetCheck();
    $('claudeBadge').textContent = 'Claude 未启动';
    $('claudeBadge').className = '';
    $('saveMessage').textContent = '已保存，请重新检测';
    log('个人设置已保存，旧检测结果已清除；原托管进程已停止。');
  } catch (error) { $('saveMessage').textContent = error.message; log(`保存失败：${error.message}`); }
}

async function load(fill = true) {
  const value = await request('/api/state');
  if (fill) fillConfig(value.config);
  else { state.config = value.config; updateSetup(value.config); }
  if (value.lastCheck) renderCheck(value.lastCheck);
  else if (fill || state.lastCheck) resetCheck();
  $('claudeBadge').textContent = value.managed.length ? '托管进程运行中' : 'Claude 未启动';
  $('claudeBadge').className = value.managed.length ? 'ok' : '';
}

document.querySelectorAll('.nav-item').forEach(item => item.addEventListener('click', () => showPage(item.dataset.page)));
document.querySelectorAll('[data-page-link]').forEach(item => item.addEventListener('click', () => showPage(item.dataset.pageLink)));
$('checkButton').addEventListener('click', check); $('diagnosticButton').addEventListener('click', check); $('refreshButton').addEventListener('click', load); $('startClaudeButton').addEventListener('click', () => start('claude')); $('startCodeButton').addEventListener('click', () => start('claudeCode')); $('codeStartButton').addEventListener('click', () => start('claudeCode')); $('stopButton').addEventListener('click', stop); $('codeStopButton').addEventListener('click', stop); $('codeCheckButton').addEventListener('click', check);
$('codeCommand').addEventListener('input', event => { $('codeCommandLabel').textContent = event.target.value || 'claude'; });
$('proxyForm').addEventListener('submit', async event => {
  event.preventDefault();
  const input = {
    networkMode: $('networkMode').value,
    allowedCountries: $('allowedCountries').value.split(',').map(value => value.trim()).filter(Boolean),
    requireProxy: $('requireProxy').checked,
    blockIpv6: $('blockIpv6').checked,
    monitorEnabled: $('monitorEnabled').checked,
    monitorIntervalSeconds: Number($('monitorInterval').value),
    claudeCommand: $('claudeCommand').value.trim(),
    claudeCodeCommand: $('codeCommand').value.trim()
  };
  if ($('proxyUrl').value.trim() !== state.config?.proxyUrl) input.proxyUrl = $('proxyUrl').value.trim();
  await saveSettings(input);
});
$('saveCommands').addEventListener('click', () => saveSettings({ claudeCommand: $('claudeCommand').value.trim(), claudeCodeCommand: $('codeCommand').value.trim() }));
document.querySelectorAll('[data-action]').forEach(button => button.addEventListener('click', () => window.open(button.dataset.action === 'browser-check' ? 'https://browserleaks.com/webrtc' : 'https://dnsleaktest.com', '_blank', 'noopener')));
load().catch(error => { setStatus(false, '本地服务未连接', error.message); log(error.message); });
setInterval(() => load(false).catch(() => setStatus(false, '本地服务未连接', '请重新启动 CC Shield。')), 10000);
