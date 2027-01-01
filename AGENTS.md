# 摸鱼街机厅项目约定

## 新游戏封面

添加游戏或更换封面时，先读并执行 [游戏封面生成规范](游戏封面生成规范.md)。按游戏 ID 核对大厅缩略图和游戏入口，经典纸牌等跨分类游戏也要逐款检查。保留动态棋盘的入口仍需制作大厅封面。

## 用户说「发布」或「更新」时

**直接执行 GitHub 推送 → Mac 内网发布 → 阿里云公网发布，无需再次确认。** 用户在本项目下发出「发布」「直接发布」「发版」「更新」「直接更新」等部署指令，即已明确授权这三个目标，包括提交相关改动、下载 GitHub ZIP、启停服务、验收和必要的回滚。不要再询问是否包含公网、是否继续下一台或是否允许使用 ego-browser。

- 用户当次限定范围时按其要求执行。例如「只推 GitHub」「仅更新 Mac」「不发公网」。单独部署使用已通过测试并核对过的远端提交。询问发布流程、修改规则或只测试通路时不触发正式发布。
- 默认包含本次待发布的项目改动，按实际文件判断涉及的游戏。默认不创建标签或 GitHub Release，不替换下载包，不部署 Windows 本机正式版。
- 遇到登录、验证码或安全验证，将相关页面交给用户本人处理。遇到真正的阻塞，说明具体原因，继续能独立完成的步骤。用户接管或要求停止时立即停止相关操作。

## 本机设置与网页操作

在 Windows PowerShell 中从主工作树加载目标，即使当前位于独立工作树也沿用同一份配置。

~~~powershell
$repo = Split-Path -Parent (git rev-parse --path-format=absolute --git-common-dir)
$targets = Get-Content -LiteralPath (Join-Path $repo '.scratch/publish/targets.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$mac = $targets.mac
$ecs = $targets.ecs
~~~

该文件只在本机保存目标地址、指纹、路径和服务参数。缺失时先核对本机已有的项目交接资料，不猜测目标。禁止提交真实公网 IP、私有部署配置、玩家数据、邀请码、证书、密钥、凭据、备份或发布回执。不要强制添加 Git 已忽略的文件。

所有网页操作、控制台和端到端测试只用 ego lite。先运行 `ego-browser skill`，找不到时检查 `~/.local/bin/ego-browser`、同名 `.exe` 及 ego lite 安装目录。仍不可用先排查并告知用户，未经同意不得换浏览器。仅操作本任务的独立空间和相关页面，隔离存档，不操作真实玩家进度，不在生产环境开局，不做压测。结束后关闭本次测试页。

## 1. 验证并推送 GitHub

1. 核对 Git、Node.js 24、`git status --short --branch`、当前 HEAD 和 origin 的拉取与推送地址，确认仓库为 `Mian9527/desk-arcade`。运行 `git fetch origin main`。干净的 main 执行 `git merge --ff-only origin/main`。有本地改动、分叉或处于其他分支时保留原目录，基于最新 `origin/main` 建独立工作树，逐项带入本次改动和待发提交。不得覆盖其他改动、硬重置或强推。
2. 执行下列测试。源码自带依赖，无需 `npm install`。按改动补跑相关游戏、邀请码和来源校验等专项测试。失败时先处理并重测。

   ~~~powershell
   npm.cmd test
   ~~~

3. 在独立终端从待发布版本启动 `node --no-warnings release/server.cjs 127.0.0.1 18023`。端口冲突时保留原进程，改用空闲端口。网页资源变更后只重启本次开发服务。按下方标准验收并记录资源版本。
4. 逐个暂存相关文件，检查 `git diff --cached` 和 `git diff --cached --check`，确认与测试内容一致后提交。无新改动不建空提交。用 `git push origin HEAD:refs/heads/main` 正常推送。需要登录时使用 Git Credential Manager 设备授权，由用户在 ego lite 完成验证，不在聊天中索取验证码或令牌。
5. 用 `git ls-remote origin refs/heads/main` 回读完整提交号，核对已测试的 `git rev-parse HEAD` 和 `origin/main`。远端有新提交时重新同步、测试并核对。**只有完整提交号一致后，才用同一提交部署两台机器。** 不用旧下载包或未核对的工作目录代替。
6. 若用独立工作树发布，回到原目录复查分支、索引和工作区。仅在能安全快进且不丢失本地改动时同步原 main。保留发布期间产生的新改动。

## 两台机器共用的切换规则

- **默认由 Mac 和阿里云 ECS 各自直接下载 GitHub ZIP，不新增备份。** 使用已测试并经远端回读确认的完整提交号下载 `https://codeload.github.com/Mian9527/desk-arcade/zip/<完整提交号>`，禁止使用浮动分支地址。下载、解压和校验均在停服前完成。下载失败先重试，仍失败时可改传同一提交的 ZIP，沿用相同校验。校验失败不得切换。
- 从已核对的提交按 `scripts/package.py` 的 `common_files()` 生成程序清单，`release/` 下的程序直接对应运行目录。另加各平台入口。计算 SHA-256，在独立目录准备并核验差异，逐项核对新增、替换和移除的程序文件。禁止整目录覆盖或清空。程序已一致时只验收，跳过重复替换和重启。
- 切换前检查 `/health` 中各游戏的 `rooms`、`active` 和最新 `service.json`。在线人数单独记录。停服前立即复查，仅用于记录影响，不以空闲作为切换条件。
- 用户明确下达「发布」「直接发布」「发版」「更新」「直接更新」等部署指令时，已授权立即重启指定目标，即使有人在线、有房间或有活动对局也无需等待或再次询问。用户接受重启会断开玩家、关闭房间并中断未结束的对局。仍须记录切换前的状态、核验数据和配置，完成验收并报告影响。用户当次要求等待空闲时按当次要求执行。
- 除非用户当次明确要求，否则不备份程序、数据或配置。保留已有备份、运行时、玩家数据及本机配置。切换前记录当前运行版本对应的提交号和程序清单摘要。即使只改网页资源也要重启已更新的服务。
- 切换或验收失败时，按相同的重启授权从上一版已核实提交的 GitHub ZIP 或已校验的暂存文件恢复该目标本次变动的程序文件，保留最新数据和配置，重启并重新验收。不得把未验证的目标报告为成功。

## 2. Mac 内网

1. 用 `ssh-keygen.exe` 核对 `known_hosts` 的 ED25519 主机指纹与 `$mac.hostFingerprint`，并核对专用 `.pub` 的 `$mac.publicKeyFingerprint`。私钥只留在 Windows。通过以下只读预检，要求退出码为 0，返回的用户和主机名匹配配置。

   ~~~powershell
   $key = Join-Path $HOME $mac.identityFile
   $dest = "$($mac.user)@$($mac.host)"
   ssh.exe -T -p $mac.sshPort -o BatchMode=yes -o ConnectTimeout=5 -o HostKeyAlgorithms=ssh-ed25519 -o StrictHostKeyChecking=yes -o UpdateHostKeys=no -o IdentitiesOnly=yes -i $key $dest "id -un && hostname"
   ~~~

2. 预检失败时区分网络、主机指纹和身份认证问题，暂停 Mac 切换。指纹不符须由用户在 Mac 核实。不得跳过主机校验、删除旧记录或改变登录权限、共享、防火墙和路由器设置。SFTP 沿用同一密钥和校验参数，端口用 `-P`。
3. 在 `$mac.root` 下核对源码 `outputs/desk-arcade` 的仓库和目标提交，安全快进到已测试的提交。实际运行目录为 `outputs/内网版/desk-arcade`。通过 SSH 让 Mac 直接下载 GitHub ZIP 到 `work/publish-<提交号>`，在独立目录解压并对照本机生成的清单核验后再切换。保留 `runtime/node`、`data`、本机配置及两个 `.command` 入口的执行权限。
4. 按共用规则在运行目录执行 `./停止服务器.command 8000`，切换后通过已有持久启动方式运行 `./启动服务器.command <Mac内网地址> 8000`。断开 SSH 后重新连接，复核进程、监听、`data/service.json` 和 `http://<Mac内网地址>:8000/` 下的页面。

## 3. 阿里云公网

1. 通过 ego-browser 打开 [阿里云 ECS 控制台](https://ecs.console.aliyun.com/)。核对 `$ecs.region`、`$ecs.publicIp` 和 `$ecs.system`，锁定唯一匹配的实例 ID。每次发送文件或命令前核对只选中该实例。
2. 用云助手执行一次性 PowerShell 命令，先检查 `$ecs.root`、`start.cjs`、计划任务 `$ecs.task`、Caddy、监听和 `data-18080/service.json`。核对 `scripts/package.py` 的 `cloud_files()` 中映射到运行目录根部的程序文件，保留现有运行时。通过云助手让 ECS 直接下载 GitHub ZIP，在运行目录同级的独立 `stage-<提交号>` 中解压并对照本机生成的清单核验。执行前回读命令和目标，不新建计划任务。
3. 按共用规则用 `Stop-ScheduledTask` 和 `Start-ScheduledTask` 启停原 `DeskArcadePublic`。保留 `data-18080`、`state`、`access.json`、邀请码开关、原公网 IP、HTTPS 证书和 Caddy 配置。核对访问配置摘要，不输出私密内容。
4. 确认原任务运行、后端仅监听 `127.0.0.1:18080`、Caddy 的 443 端口正常、证书有效且匹配目标。通过 `https://<公网地址>/` 验收，不绕过证书或访问控制。

## 验收与报告

- 对本机开发、Mac 内网和阿里云公网分别用 ego-browser 验证 `/health` 返回 HTTP 200、`ok=true`、`game=arcade`，`version` 与已测资源版本一致。资源版本和 Git 提交号分别核对。部署后逐台复核完整程序清单的 SHA-256。
- 查看本次受影响的游戏入口，例如 `/banner/`。在 1920×1080 和 2560×1440 下检查首页、菜单、资源加载和横向溢出。发布时运行全量回归，保留其中的《零点回线》用例。无需单独运行《零点回线》专项测试，也不单独验收 `/relay/` 入口。
- 分别报告 GitHub 完整提交号、测试结果、实际更新或已一致的机器、访问地址、资源版本、验收结果。仅当用户要求并实际完成备份时报告备份位置。对跳过、阻塞或回滚的目标说明原因和当前状态。含私有信息的记录仅保存在本机 Git 忽略目录或仓库外。
