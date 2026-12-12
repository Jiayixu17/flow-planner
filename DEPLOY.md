# Vercel + Supabase 部署

云端与本地 SQLite 独立。部署不会自动迁移本地数据；新工作空间从空数据开始。

1. 创建自己的 Supabase 项目，在 SQL Editor 执行 `supabase/schema.sql`。应用表位于私有 `flow_private` schema，不向浏览器开放。
2. 从 Supabase Connect 获取 Transaction pooler 的 PostgreSQL 连接字符串，替换密码并正确进行 URL 编码。
3. 在 Vercel 导入 GitHub 仓库，Framework 选择 Other，沿用 `vercel.json` 构建配置。
4. 在 Vercel 的服务端环境变量中设置 `DATABASE_URL` 与 `FLOW_USERS`。后者格式为 `{"owner":"独立随机口令","friend":"另一独立随机口令"}`，每个口令至少 24 个字符。请勿使用公开演示口令，勿加前端公开变量前缀。
5. 部署后分别登录不同用户，检查创建、刷新持久化及数据隔离。仅私下发送对应口令给使用者。

入口为 `api/data.py`，前端访问同源 `/api/data`。静态构建只复制 `index.html`、`app.js`、`styles.css` 到 `public/`。线上不初始化 SQLite，首次登录创建空的 PostgreSQL 工作空间。

数据库凭据、平台令牌与用户口令均放在部署平台环境变量中，不提交源码。如果发生泄露，应在对应服务轮换凭据，并检查 Git 历史。

Google Calendar 目前仅在本地 Python 服务中提供；Vercel 版本尚无日历 API。当前部署方案不提供定时后台同步。平台套餐、额度和运行限制请以各服务当前文档为准。
