# 阿里云 Windows 公网版

将 `cloud-windows-x64.zip` 完整解压到独立目录。仅管理员可修改程序和配置。运行账户需要读权限，以及对 `state` 和 `data-18080` 的写权限。先确认云服务接入与备案要求。Caddy 使用 TCP 80、443 验证 IP 证书并提供 HTTPS 和加密联机。游戏仅监听 127.0.0.1:18080，无需开放该端口。

在解压目录中打开 PowerShell，将示例 IP 换成实际公网 IPv4。

```powershell
.\runtime\node.exe invites.cjs init 192.0.2.1 10
.\runtime\node.exe start.cjs
```

首次初始化默认开启验证，生成 10 个不重复的十位随机数字邀请码。明文只在生成时输出，验证配置写入 `access.json`。等待 Caddy 申请证书成功后访问 `https://公网IPv4/`。可用任务计划程序在系统启动时运行第二条命令，工作目录设为解压目录。

## 邀请码开关与管理

配置在启动时读取。修改后请在对局结束时重启服务。若用任务计划程序托管，请重启对应任务。开关保留已配置的码。

| 操作 | PowerShell |
| --- | --- |
| 查看配置状态及数量 | `.\runtime\node.exe invites.cjs status` |
| 关闭验证，任何知道地址的人都能进入 | `.\runtime\node.exe invites.cjs off` |
| 开启验证，网页和联机都需要验证 | `.\runtime\node.exe invites.cjs on` |
| 替换为 10 个全新随机码 | `.\runtime\node.exe invites.cjs generate 10` |
| 用自定义列表替换全部邀请码 | `Get-Content -LiteralPath .\codes.txt | .\runtime\node.exe invites.cjs set` |

部署人员可调整随机生成数量，或在本地 `codes.txt` 中每行填写一个十位数字码，允许前导零，不能重复。请勿将该文件放入 public 或提交到仓库。替换列表后原登录凭据失效。需要撤销单个码时，用保留的列表重新导入。

同一个码可重复使用、可换设备。入口只提示「邀请码」，无需用户名。浏览器保留七天的安全 Cookie。单个来源一分钟内连续验证失败六次会被临时限流。关闭验证后仍使用 HTTPS，所有访客都可以进入、创建房间和参与全局聊天。

## 更新与备份

停服后备份 `data-18080`、`state` 和 `access.json`，升级后在新目录恢复。不要分发玩家资料、明文邀请码、验证配置或证书私钥。浏览器本地存档与访问地址关联。内网包单独运行，不读取公网配置。

运行时许可见 runtime/LICENSE 与 runtime/CADDY-LICENSE。[Caddy](https://github.com/caddyserver/caddy/releases/tag/v2.11.9) 自动续期 [Let's Encrypt 短期 IP 证书](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)。

## 对局管理后台

在公网 HTTPS 地址后打开 `/admin/`。后台独立验证单个管理员账号，无需玩家邀请码。管理会话不能代替玩家登录。

首次部署前，在可信电脑的独立本机服务上按[对局管理](../README.md#对局管理)修改初始密码。将生成的 `admin.json` 通过安全通道放入服务器的 `data-18080` 目录，限制为服务账户和管理员可访问，然后启动服务。未初始化时公网禁止使用默认密码。后续在后台修改账号和密码即可。升级时保留原配置和 `history.sqlite`，勿将它们放入 public、源码仓库或下载包。
