# CC Shield v0.2.0

首个公开开源版本，采用 MIT 许可证，允许个人及商业使用、修改和分发；分发时须保留许可证声明。无需激活码。

## 新用户配置

- 不附带任何作者代理、账号、订阅或用户设置。
- 不自动继承 `HTTP_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 等环境变量。
- 首次启动请保存自己的代理地址，或先开启自己的 VPN 并选择 TUN 模式。
- 国家限制由用户自行配置，默认不预设允许国家。
- 原版本已保存的个人设置保留在原电脑，不会被打进 EXE。

## 修复与改进

- 脱敏代理凭据不再被保存为 `***`；修改其他字段时保留原凭据。
- 设置变更后清空旧检测结果并停止旧托管进程；每次启动重新检查。
- 显式代理不可用时阻止启动，不使用直连结果代替代理成功。
- 加入本地 Host / Origin / 请求头检查，限制其他网页调用本地设置接口。
- 新增首次设置引导、独立启动命令保存、运行状态刷新、第三方许可证说明。

## 使用与隐私

Windows 用户下载 `CC-Shield.exe` 后双击启动。配置仅保存在本机用户目录的 `.cc-shield/config.json`。出口检测会向 ipwho.is 发出代理和直连请求，该服务会看到相应出口 IP；配置文件不主动上传。

当前 EXE 未做 Authenticode 发布者签名。开源许可证与代码签名是两回事；发布附件提供 SHA-256 校验值，但校验值不等于发布者证书。

## Code signing policy

正在准备申请 SignPath Foundation 免费开源签名，尚未获批；本 Release 仍为未签名版本。维护者和签名策略见 [Code signing policy](https://github.com/cenly08-sudo/CC-Shield/blob/main/CODE_SIGNING_POLICY.md)，数据处理说明见 [Privacy policy](https://github.com/cenly08-sudo/CC-Shield/blob/main/PRIVACY.md)。若未来获批并启用，届时签名归属将为：Free code signing provided by SignPath.io, certificate by SignPath Foundation。

本工具只管理从它启动的进程，且依赖目标程序遵循代理环境变量。它不提供操作系统级断网、全浏览器隔离或完整的 IPv6 / DNS / WebRTC 泄露检测。TUN 模式需要用户自行正确配置 VPN。出口检测不保证账号不受平台限制。
