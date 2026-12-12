# Flow

Flow 是一个按项目组织时间的个人规划工具，结合日历、任务、截止事项、备忘录和番茄钟。支持本地运行，也支持使用 Vercel 与 Supabase 部署。

## 功能

- 日视图按项目安排任务，支持展开多个子项目；周视图查看整体安排。
- 任务、项目、子项目、截止事项和备忘录的编辑与删除。
- 截止事项倒计时、备忘录置顶、明暗主题和当前时间指示线。
- 可配置时间范围、番茄钟时长及提醒；系统通知受浏览器权限与后台运行条件影响。
- 用户口令登录，各用户独立保存工作空间，版本检查避免静默覆盖。
- Google Calendar 本地只读试接入；尚不支持 Outlook、双向同步或云端日历连接。

## 本地运行

需要 Python 3.9+。本地运行只使用标准库，无需安装 Python 依赖。

```sh
cp .env.example .env
```

编辑 `.env`，为 `FLOW_USERS` 设置自己的随机口令。可以用以下命令生成：

```sh
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

服务器不会自动加载 `.env`。在 macOS / Linux 的项目终端中加载自己编辑的配置并启动：

```sh
set -a
source .env
set +a
python3 server.py
```

打开 http://127.0.0.1:8000 ，输入配置的口令登录。不要使用 `python3 -m http.server`，它不提供 API。默认仅监听本机，可通过 `--port`、`--host`、`--db` 调整。未配置 `FLOW_USERS` 时会启用源码内公开的本地演示账号（如 `flow-demo`）；演示口令不得用于公开服务。

## 架构与数据

- 前端：原生 HTML、CSS、JavaScript，无前端构建依赖。
- 本地后端：Python `ThreadingHTTPServer` 与 SQLite。
- 云端：Vercel Python Function、Supabase PostgreSQL 与 psycopg。

首次启动创建空的 `data/flow.sqlite3`，没有示例业务数据。SQLite 按用户存储项目、任务、备忘录、截止事项、设置和版本号；本地口令只保存 SHA-256 摘要。每次保存以事务更新整个工作空间，版本不匹配返回 409。浏览器 localStorage 用于记住登录口令，使用共享设备时请退出登录。

旧版数据库升级时会备份原数据库并保留原始表。重启不会清空数据。备份与恢复请先停止服务，再复制或替换数据库文件。数据库、备份和密钥均不应提交到 GitHub。

## API

`GET /api/data` 读取工作空间；`PUT /api/data` 保存完整工作空间及当前 `revision`。两者均需要 `Authorization: Bearer <token>`，PUT 使用 JSON，最大 5 MB。工作空间包含 `userId`、`projects`、`tasks`、`memos`、`markers`、`settings`、`revision`。服务端检查身份、字段及版本。

## 部署与日历

- [Vercel + Supabase 部署](DEPLOY.md)
- [Google Calendar 本地配置及限制](CALENDAR.md)

口令登录是当前的访问控制方式，没有自助注册、密码找回或完整账户管理。公开服务应使用 HTTPS，并在服务端配置独立强口令。

## 开发与验证

```sh
python3 -m pip install -r requirements.txt
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/regressions.cjs
```

Node.js 18+ 用于前端回归测试。后端测试使用临时数据库和临时本机端口，不修改本地用户数据。`requirements.txt` 提供云端 PostgreSQL 适配依赖。

欢迎通过 Issue 反馈问题，或通过 Pull Request 贡献改进。请说明复现步骤和验证结果，勿附带个人日历、数据库或密钥。

## 许可证

[MIT](LICENSE) © 2026 Jiayixu17
