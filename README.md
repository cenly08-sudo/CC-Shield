# CC Shield

本地运行的 Claude / Claude Code 出口安全检查 MVP。它会在启动托管进程前检查代理出口、地区规则、IPv6 和直连对比；检查失败时阻止启动，运行中的托管进程也可以按间隔复核并自动停止。

## 启动

推荐直接双击 `CC-Shield.exe`。程序会在本机后台启动，并自动打开 `http://127.0.0.1:46721`。重复双击不会启动多个服务，只会重新打开现有页面。

如果使用源码版，则需要 Node.js 18+。在本目录运行：

```powershell
node server.mjs
```

然后打开 `http://127.0.0.1:46721`。Windows 下也可以双击 `start-shield.cmd`。

## 构建 EXE

```powershell
npm.cmd install
npm.cmd run build:exe
```

成品位于 `dist/CC-Shield.exe`，运行时不需要另外安装 Node.js，也不会常驻显示命令窗口。

## 使用

1. 打开“代理设置”，填写代理地址和允许国家代码。
2. 点击“保存设置”。
3. 点击“检查出口”，确认 IP、地区、ASN 和检查项均通过。
4. 再点击“启动 Claude”或“启动 Claude Code”。

配置保存在用户目录下的 `.cc-shield/config.json`，代理凭据不会显示在界面和接口返回中。

## 边界

这是安全护栏，不是账号解封或平台风控规避工具。出口检查不能保证账号不受平台限制；WebRTC、DNS、浏览器指纹需要在受保护浏览器中继续核验。MVP 不修改 Chrome/Edge 配置，也不上传诊断数据。
