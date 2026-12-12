# Google Calendar 本地只读试接入

此版本只运行在 `python3 server.py` 的本地服务。尚未更新 Vercel。支持每个 Flow 用户独立连接一个 Google 账号并选择一个日历；只读，不新增、编辑或删除 Google 事件。

## Google 配置

1. 在 Google Cloud 创建或选择项目，启用 Google Calendar API。
2. 配置 Google Auth Platform 的 Branding、Audience 和 Data Access，将自己的 Google 邮箱添加为测试用户。申请 `https://www.googleapis.com/auth/calendar.readonly`。
3. 创建 OAuth Client，类型选择 Web application，Authorized redirect URI 精确填写：
   `http://127.0.0.1:8000/api/calendar/callback`
4. 在启动本地服务的环境中设置 `GOOGLE_CLIENT_ID` 和 `GOOGLE_CLIENT_SECRET`。不要写入前端或提交到 Git。服务器不会自动读取 `.env` 文件，可使用终端中安全的环境变量注入方式。
5. 启动或重启 `python3 server.py`，登录 Flow，在 Settings → External calendars 点击 Connect Google Calendar，完成 Google 授权。

默认读取当前显示周，点击 Sync 可更新；页面保持打开时每 5 分钟更新。切换周后点击 Settings 中 Sync 读取新周。Google 事件独立于 Flow 任务存储，Day view 中有 External calendar 列，Week view 中混合显示。全天事件显示为 All day 标签；当前试用版本尚未做重叠事件并排布局。

授权状态使用随机、限时、一次性 state 和同站浏览器 Cookie 绑定；授权码使用 PKCE。Google Token 仅保存在本地服务内存，不进入浏览器或 SQLite；服务重启后需要重新连接。Disconnect 会移除 Flow 本地连接，不撤销 Google 账号侧授权，如需撤销可在 Google 账号的第三方访问设置中移除。

后续再实现持久化加密凭据、后台增量同步、项目关联、双向写入和 Outlook；当前按钮没有这些能力。
