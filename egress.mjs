export function evaluateEgress(config, { proxyExit = null, directExit = null, proxyError = '', directError = '' }) {
  const tun = config.networkMode === 'tun';
  const effectiveExit = tun || !config.proxyUrl ? directExit : proxyExit;
  const sameIp = Boolean(proxyExit && directExit && proxyExit.ip === directExit.ip);
  const checks = [
    { key: 'setup', label: '个人网络设置', ok: config.setupComplete, detail: config.setupComplete ? '使用你保存的设置' : '请先保存自己的代理地址，或明确选择 TUN 模式' },
    { key: 'proxy', label: tun ? '默认路由出口可达' : '代理出口可达', ok: Boolean(effectiveExit) && (tun || !config.requireProxy || Boolean(config.proxyUrl)), detail: effectiveExit ? (tun ? '已查询默认路由出口；请自行确认 TUN 已开启' : config.proxyUrl ? '已通过指定代理查询出口' : '使用你明确允许的直连模式') : proxyError || directError || '未取得出口信息' },
    { key: 'country', label: '地区规则', ok: Boolean(effectiveExit) && (!config.allowedCountries.length || config.allowedCountries.includes(effectiveExit.countryCode)), detail: effectiveExit ? `${effectiveExit.country} (${effectiveExit.countryCode})${config.allowedCountries.length ? '' : ' · 未设置地区限制'}` : '未取得出口信息' },
    { key: 'ipv6', label: '本次请求的 IPv6 出口', ok: Boolean(effectiveExit) && (!config.blockIpv6 || !effectiveExit.ip.includes(':')), detail: effectiveExit ? effectiveExit.ip.includes(':') ? '本次出口是 IPv6' : '本次出口是 IPv4；未全面检测 IPv6 泄露' : '未取得出口信息' }
  ];
  const routeOk = tun
    ? Boolean(directExit && (!config.proxyUrl || (proxyExit && sameIp)))
    : config.proxyUrl ? Boolean(proxyExit && directExit && !sameIp) : Boolean(directExit && !config.requireProxy);
  const routeDetail = tun
    ? config.proxyUrl ? !proxyExit || !directExit ? '出口对比失败' : sameIp ? '默认路由与显式代理出口一致' : '默认路由与显式代理出口不同' : '已查询默认路由；无法仅凭 IP 证明 TUN 接管'
    : config.proxyUrl ? !proxyExit ? '指定代理不可用，禁止回退直连' : !directExit ? '无法完成直连对比，请确认是否使用 TUN' : sameIp ? '代理与直连出口相同，请检查网络模式' : '代理与直连出口不同' : '你已在设置中允许直连';
  checks.push({ key: 'leak', label: tun ? 'TUN 路由对比' : '直连对比', ok: routeOk, detail: routeDetail });
  return {
    ok: checks.every(check => check.ok),
    networkMode: config.networkMode,
    proxyConfigured: Boolean(config.proxyUrl) || tun,
    proxy: proxyExit,
    direct: directExit,
    checks,
    limitations: ['出口检查不代表平台服务可用或账号安全保证', '本次 IP 查询无法全面检测 IPv6、DNS 或 WebRTC 泄露', 'TUN 模式依赖用户自己的 VPN 和路由设置'],
    errors: [proxyError, directError].filter(Boolean)
  };
}
