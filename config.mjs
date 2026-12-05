export const defaultConfig = {
  proxyUrl: '',
  networkMode: 'proxy',
  requireProxy: true,
  blockIpv6: true,
  allowedCountries: [],
  claudeCommand: 'claude',
  claudeCodeCommand: 'claude',
  monitorEnabled: true,
  monitorIntervalSeconds: 60,
  setupComplete: false
};

export function normalizeConfig(input, previous = defaultConfig) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('设置格式无效');
  const next = { ...previous, allowedCountries: [...previous.allowedCountries] };
  for (const key of ['requireProxy', 'blockIpv6', 'monitorEnabled']) {
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'boolean') throw new Error('开关设置必须为布尔值');
      next[key] = input[key];
    }
  }
  if (Object.hasOwn(input, 'networkMode')) {
    if (!['proxy', 'tun'].includes(input.networkMode)) throw new Error('请选择代理或 TUN 模式');
    next.networkMode = input.networkMode;
  }
  if (Object.hasOwn(input, 'proxyUrl')) {
    if (typeof input.proxyUrl !== 'string') throw new Error('代理地址必须为文本');
    next.proxyUrl = input.proxyUrl.trim();
    if (next.proxyUrl) {
      let proxy;
      try { proxy = new URL(next.proxyUrl); } catch { throw new Error('代理地址格式无效'); }
      if (!['http:', 'https:', 'socks5:', 'socks5h:'].includes(proxy.protocol) || !proxy.hostname || proxy.search || proxy.hash || !['', '/'].includes(proxy.pathname)) {
        throw new Error('请输入完整的 HTTP、HTTPS、SOCKS5 或 SOCKS5H 代理地址，不要包含路径或参数');
      }
      if (proxy.username.includes('*') || proxy.password.includes('*')) throw new Error('请填写真实代理凭据；保持原凭据时不要修改代理地址');
      next.proxyUrl = proxy.toString();
    }
  }
  if (Object.hasOwn(input, 'allowedCountries')) {
    if (!Array.isArray(input.allowedCountries) || input.allowedCountries.some(value => typeof value !== 'string' || !/^[A-Za-z]{2}$/.test(value.trim()))) {
      throw new Error('国家代码必须是两位英文字母，例如 US、JP');
    }
    next.allowedCountries = [...new Set(input.allowedCountries.map(value => value.trim().toUpperCase()))];
  }
  if (Object.hasOwn(input, 'monitorIntervalSeconds')) {
    const interval = Number(input.monitorIntervalSeconds);
    if (!Number.isInteger(interval) || interval < 15 || interval > 86400) throw new Error('复核间隔必须是 15 至 86400 秒的整数');
    next.monitorIntervalSeconds = interval;
  }
  for (const key of ['claudeCommand', 'claudeCodeCommand']) {
    if (Object.hasOwn(input, key)) {
      if (typeof input[key] !== 'string' || !input[key].trim() || input[key].length > 4096) throw new Error('启动命令不能为空或过长');
      next[key] = input[key].trim();
    }
  }
  return next;
}

export function redactedUrl(value) {
  if (!value) return '';
  try {
    const proxy = new URL(value);
    if (proxy.username) proxy.username = '***';
    if (proxy.password) proxy.password = '***';
    return proxy.toString();
  } catch {
    return '[无效代理地址]';
  }
}

export function publicConfig(config) {
  const proxy = config.proxyUrl ? new URL(config.proxyUrl) : null;
  return { ...config, proxyUrl: redactedUrl(config.proxyUrl), proxyHasCredentials: Boolean(proxy?.username || proxy?.password) };
}

export function proxyEnvironment(proxyUrl, source = process.env) {
  const environment = { ...source };
  for (const key of Object.keys(environment)) {
    if (['http_proxy', 'https_proxy', 'all_proxy', 'no_proxy'].includes(key.toLowerCase())) delete environment[key];
  }
  if (proxyUrl) {
    for (const key of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy']) environment[key] = proxyUrl;
    environment.NO_PROXY = '';
    environment.no_proxy = '';
  }
  return environment;
}
