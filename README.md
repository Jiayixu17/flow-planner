# Flow

Flow is a project-based personal planner that brings calendars, tasks, deadlines, memos, and a Pomodoro timer into one workspace. Run it locally or deploy it with Vercel and Supabase.

## Features

- Plan tasks by project in Day view, expand subproject columns, and see your overall schedule in Week view.
- Create, edit, and delete tasks, projects, subprojects, deadlines, and memos.
- Track deadline countdowns, pin memos, switch between light and dark themes, and follow a current-time indicator.
- Customize visible calendar hours, Pomodoro durations, and reminders. System notifications depend on browser permissions and background execution.
- Sign in with a user-specific access token. Workspaces are isolated by user, with revision checks to prevent silent overwrites.
- Try a local, read-only Google Calendar integration. Outlook, two-way sync, and cloud calendar connections are not yet supported.

## Run locally

Requires Python 3.9+. The local server uses only the Python standard library; no Python packages need to be installed.

```sh
cp .env.example .env
```

Edit `.env` and set your own random access token in `FLOW_USERS`. Generate one with:

```sh
python3 -c 'import secrets; print(secrets.token_urlsafe(32))'
```

The server does not load `.env` automatically. In a macOS or Linux terminal, load your configuration from the project directory and start the server:

```sh
set -a
source .env
set +a
python3 server.py
```

Open http://127.0.0.1:8000 and sign in with your configured token. Use `server.py` to serve both the app and its API; `python3 -m http.server` does not provide the required API. The server listens on localhost by default. Use `--port`, `--host`, or `--db` to customize it.

If `FLOW_USERS` is unset, the server enables the public local demo accounts defined in the source, such as `flow-demo`. Never use demo tokens for a publicly accessible service.

## Architecture and storage

- **Frontend:** vanilla HTML, CSS, and JavaScript, with no frontend build dependencies.
- **Local backend:** Python `ThreadingHTTPServer` and SQLite.
- **Cloud deployment:** a Vercel Python Function, Supabase PostgreSQL, and psycopg.

The first local run creates an empty `data/flow.sqlite3`, without sample content. SQLite stores each user's projects, tasks, memos, deadlines, settings, and revision number. Local access tokens are stored as SHA-256 hashes. Each save updates the workspace in a transaction; a revision mismatch returns HTTP 409. Browser localStorage remembers the login token, so sign out when using a shared device.

Legacy database upgrades back up the database and preserve the original tables. Restarting the server does not clear data. Stop the server before copying or replacing database files for backup or recovery. Keep databases, backups, and credentials out of GitHub.

## API

`GET /api/data` reads the workspace. `PUT /api/data` saves the complete workspace with its current `revision`. Both require `Authorization: Bearer <token>`. PUT accepts JSON up to 5 MB.

A workspace contains `userId`, `projects`, `tasks`, `memos`, `markers`, `settings`, and `revision`. The server validates the user identity, fields, and revision.

## Deployment and calendars

- [Vercel + Supabase deployment guide (Chinese)](DEPLOY.md)
- [Local Google Calendar setup and limitations (Chinese)](CALENDAR.md)

Access tokens are the current authentication mechanism. Self-service registration, password recovery, and full account management are not implemented. Use HTTPS and configure separate strong tokens on the server for a public deployment.

## Development and testing

```sh
python3 -m pip install -r requirements.txt
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/regressions.cjs
```

Frontend regression tests require Node.js 18+. Backend tests use temporary databases and local ports without modifying your workspace data. `requirements.txt` supplies the PostgreSQL dependency for cloud deployment.

Issues and pull requests are welcome. Include steps to reproduce a problem and relevant validation results. Do not attach private calendar data, databases, or credentials.

## License

[MIT](LICENSE) © 2026 Jiayixu17
