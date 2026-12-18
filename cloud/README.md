# 阿里云 Windows 公网版

此包供独立公网 IPv4 的 Windows Server 使用。每台服务器单独配置凭据。请先确认云服务商接入要求、IP 证书申请条件及所需备案。不要把内网包的游戏端口直接开放到互联网。

1. 解压到仅运行账户和管理员可写的目录。确认 TCP 80、443 未被其他服务占用，允许 Caddy 接收这两个端口的连接。无需开放 18080。
2. 在解压目录运行 `runtime\caddy.exe hash-password`，按提示输入随机长口令。将输出的 bcrypt 哈希和实际公网 IPv4 写入同目录的 `access.json`。下方仅为格式示例。
3. 用普通服务账户在解压目录运行 `runtime\node.exe start.cjs`。可在任务计划程序中设置为系统启动时运行，指定相同的工作目录。首次启动需要联网向 Let's Encrypt 申请短期 IP 证书。Caddy 会负责续期。证书签发成功后再邀请玩家。
4. 访问 `https://公网IPv4/`，用户名为 `arcade`，密码为第 2 步的口令。分享邀请链接时单独传递口令。更新密码后重启服务。登录信息可能保留在浏览器中，公用设备请使用隐私窗口并在离开后关闭。
5. 停服后备份 `data-18080`、`state` 和 `access.json`。这些目录和文件含有玩家资料、证书私钥或验证信息，不得提交到仓库或打入分发包。

```json
{"ip":"192.0.2.1","hash":"替换为完整 bcrypt 哈希"}
```

游戏仅监听 127.0.0.1:18080。Caddy 验证用户后转发 HTTPS 和 WebSocket。不要关闭 HTTPS、跳过证书警告或把密钥放进 public 目录。共享密码仅限制访问，获准进入的玩家可以看见全局频道。

运行时许可见 runtime/LICENSE 与 runtime/CADDY-LICENSE。

- [Caddy](https://github.com/caddyserver/caddy/releases/tag/v2.11.9)
- [Let's Encrypt IP 证书](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)
