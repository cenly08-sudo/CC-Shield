# CC Shield

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

本地运行的 Claude / Claude Code 网络出口检查与启动工具。用户自行配置代理或 TUN，检查满足个人规则后才能启动托管命令；运行中可定时复核，异常时停止托管进程。

**不附带代理、订阅、账号或作者的个人配置。不需要激活码。**

## Windows 快速开始

1. 在 [Releases](https://github.com/cenly08-sudo/CC-Shield/releases/latest) 下载 `CC-Shield.exe`。
2. 双击运行，自动打开 `http://127.0.0.1:46721`。重复双击会打开现有页面。
3. 在“我的代理设置”填写自己的代理地址；支持 HTTP、HTTPS、SOCKS5、SOCKS5H。本地代理通常填写 `http://127.0.0.1:你自己的端口`，请从代理软件查询实际端口。
4. 如果使用 VPN 的 TUN / 全局接管，先在自己的 VPN 中开启，再选择“使用自己的 VPN / TUN”。没有显式代理时地址可留空。
5. 按需要设置国家代码并保存。默认不限制国家，工具不会替你判断服务支持地区。
6. 在“Code”中保存自己的启动命令，检查出口，再启动。

软件不读取系统代理注册表，也不导入 VPN 订阅；不自动继承电脑现有的代理环境变量。清除显式代理时会清除托管进程继承的代理环境变量；TUN 由你自己的 VPN 管理。

## 个人设置与升级

配置保存在当前用户目录 `.cc-shield/config.json`，每台电脑独立保存。首次运行不会自动检测网络，必须先保存自己的设置。升级保留原电脑已有的有效配置。

含认证的代理地址会在 API / 页面中脱敏。修改其他字段时保留原密码；更换代理时输入完整的新地址。配置文件及托管子进程环境中仍包含原始凭据，请不要分享配置文件。

每次启动都重新检查。修改设置会废弃旧检查结果并停止原托管进程，避免旧代理和新策略混用。

## 源码运行与构建

推荐 Node.js 22.12 或更新版本，Windows 需要可用的 `curl.exe`。

```powershell
npm.cmd ci
npm.cmd start
```

浏览器打开 `http://127.0.0.1:46721`。也可双击 `start-shield.cmd`。

构建单文件 EXE：

```powershell
npm.cmd ci
npm.cmd run build:exe
Get-FileHash dist/CC-Shield.exe -Algorithm SHA256
```

成品为 `dist/CC-Shield.exe`，包含 Node.js 运行时与页面资源，无需用户安装 Node.js。首次构建可能下载打包用运行时，需要网络。源码与锁文件可复建，不承诺不同构建环境下二进制逐字节一致。

Windows 打包会写入 CC Shield 的产品名和版本信息。GitHub Actions 的 [Windows 自动构建](.github/workflows/build.yml) 会检查全新用户启动流程，并提供未签名的 EXE、第三方许可证和校验文件。

可选启动环境变量：`SHIELD_PORT` 改变端口；`SHIELD_DATA_DIR` 指定独立设置目录；`SHIELD_OPEN_BROWSER=0` 禁止自动打开页面。测试请使用独立目录，避免修改日常设置。

## 检测范围与数据流

- 通过指定代理请求 `https://ipwho.is/`，获取出口 IP、国家、ISP、ASN；另发一次直连请求做对比。此服务能看到对应公网 IP。配置不主动上传，不包含后台遥测。
- 显式代理模式下，代理失败、直连对比失败或两个出口相同都会阻止启动。若 VPN 已接管直连流量，请按实际情况选择 TUN。
- TUN 模式检查默认路由出口；仅凭 IP 不能证明 VPN 已接管全部流量。
- IPv6 选项检查本次查询返回的 IP 类型，不是完整 IPv6 / DNS / WebRTC 泄露检测。浏览器检测按钮会打开第三方网站。
- 启动的程序须遵循代理环境变量。CC Shield 只能停止自己启动并仍处于托管中的进程，无法控制预先启动、忽略代理设置或自行脱离进程树的程序。
- 本工具不提供防火墙级断网，不保证平台可用或账号不受限制。复核按设定间隔执行，异常发生到下一次复核之间仍可能有网络请求。

完整隐私说明及卸载步骤见 [Privacy policy](PRIVACY.md)。

## 开源许可证与程序签名

源码使用 [MIT License](LICENSE)：允许使用、修改、再分发和商业使用，须保留版权与许可证声明；软件按现状提供。依赖与运行时的声明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

MIT 是源码使用授权。Windows Authenticode 是独立的发布者代码签名，目前的 EXE **未签名**；SHA-256 校验只能核对文件内容，不能替代发布者证书。若后续需要可信签名，应申请受信任代码签名证书或使用托管签名服务，对最终 EXE 签名、加时间戳后再生成校验值。签名私钥、PFX、口令不得提交到仓库。

## Code signing policy

本项目正在准备申请 SignPath Foundation 免费开源签名，目前尚未获批，也未取得签名证书。维护者角色、隐私说明和构建核验流程见 [Code signing policy](CODE_SIGNING_POLICY.md)。未来只有在项目获批并启用签名后，才使用以下归属声明：Free code signing provided by SignPath.io, certificate by SignPath Foundation。

## 发布约定

源码、说明、许可证、无凭据配置示例进入 Git。`node_modules/`、`dist/`、个人配置、日志、证书私钥与 EXE 不进入 Git 历史。EXE、SHA-256 及许可证文件通过 GitHub Releases 分发。
