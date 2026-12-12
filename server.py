"""Flow's local, per-user workspace API and static server (Python standard library)."""
import argparse
from contextlib import closing, contextmanager
from datetime import date
import re
import hashlib
import json
import math
import os
from pathlib import Path
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DEFAULT_SETTINGS = {
    'projectDisplayMode': 'active',
    'theme': 'light',
    'visibleRange': {'start': 8, 'end': 23},
    'focusTimer': {'enabled': True, 'focusSeconds': 30, 'breakSeconds': 30},
}
COLLECTIONS = {'projects': 'name', 'tasks': 'id', 'memos': 'id', 'markers': 'id'}
COLORS = {'sage', 'blue', 'amber', 'lavender', 'rose', 'mint', 'clay', 'stone'}
DEFAULT_USERS = {'flow': 'flow-demo', 'jiayi': 'jiayi-demo', 'research': 'research-2026', 'planner': 'planner-token', 'team': 'team-demo'}
MAX_BODY = 5 * 1024 * 1024


class ValidationError(ValueError):
    pass


def require(condition, message):
    if not condition:
        raise ValidationError(message)


def text_field(item, key, required=False):
    value = item.get(key, '')
    require(isinstance(value, str) and len(value) <= 100000, f'Invalid {key}.')
    require(not required or bool(value.strip()), f'{key} is required.')
    return value


def number(value, low, high):
    return type(value) in (int, float) and math.isfinite(value) and low <= value <= high


def valid_date(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        return False
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


def validate_snapshot(data):
    require(isinstance(data, dict), 'Expected a JSON object.')
    require(type(data.get('revision')) is int and data['revision'] >= 0, 'Invalid revision.')
    for collection, key in COLLECTIONS.items():
        items = data.get(collection)
        require(isinstance(items, list) and len(items) <= 20000, f'Invalid {collection}.')
        seen = set()
        for item in items:
            require(isinstance(item, dict), f'Invalid {collection} entry.')
            identifier = text_field(item, key, True)
            require(identifier not in seen, f'Duplicate {collection} {key}.')
            seen.add(identifier)
    project_names = {project['name'] for project in data['projects']}
    for project in data['projects']:
        text_field(project, 'description')
        require(project.get('color') in COLORS, 'Invalid project color.')
        require(type(project.get('archived', False)) is bool, 'Invalid archived flag.')
        subs = project.get('subprojects')
        require(isinstance(subs, list) and all(isinstance(sub, str) and sub.strip() for sub in subs), 'Invalid subprojects.')
        require(len(subs) == len(set(subs)), 'Duplicate subprojects.')
    for task in data['tasks']:
        text_field(task, 'title', True)
        text_field(task, 'meta', True)
        text_field(task, 'subproject')
        require(text_field(task, 'project', True) in project_names, 'Task project does not exist.')
        require(valid_date(task.get('day')), 'Invalid task day.')
        require(number(task.get('start'), 0, 24) and number(task.get('duration'), 0.01, 24), 'Invalid task time.')
        require(task['start'] + task['duration'] <= 24, 'Task ends after midnight.')
        require(type(task.get('completed')) is bool, 'Invalid completion flag.')
    for memo in data['memos']:
        text_field(memo, 'title', True)
        for key in ('preview', 'content', 'updated'):
            text_field(memo, key)
        require(text_field(memo, 'linkedProject') in project_names | {''}, 'Memo project does not exist.')
        require(memo.get('linkedDay', '') == '' or valid_date(memo.get('linkedDay')), 'Invalid memo day.')
        require(type(memo.get('pinned', False)) is bool, 'Invalid pinned flag.')
    for marker in data['markers']:
        text_field(marker, 'title', True)
        text_field(marker, 'note')
        require(valid_date(marker.get('day')) and number(marker.get('time'), 0, 24), 'Invalid deadline time.')
        require(marker.get('kind') == 'due', 'Invalid deadline kind.')
    settings = data.get('settings')
    require(isinstance(settings, dict), 'Invalid settings.')
    require(settings.get('theme', 'light') in ('light', 'dark'), 'Invalid theme.')
    require(settings.get('projectDisplayMode') in ('active', 'tasks'), 'Invalid project display mode.')
    visible = settings.get('visibleRange', {'start': 8, 'end': 23})
    require(isinstance(visible, dict) and number(visible.get('start'), 0, 24) and number(visible.get('end'), 0, 24) and visible['end'] > visible['start'], 'Invalid visible range.')
    timer = settings.get('focusTimer')
    require(isinstance(timer, dict) and type(timer.get('enabled')) is bool, 'Invalid timer settings.')
    require(all(type(timer.get(key, False)) is bool for key in ('soundEnabled', 'notificationsEnabled')), 'Invalid reminder settings.')
    require(all(timer.get(key, 'seconds') in ('seconds', 'minutes', 'hours') for key in ('focusUnit', 'breakUnit')), 'Invalid duration unit.')
    require(all(type(timer.get(key)) is int and 5 <= timer[key] <= 86400 for key in ('focusSeconds', 'breakSeconds')), 'Timer durations must be integers between 5 and 86400 seconds.')


class Database:
    def __init__(self, path, users=None):
        self.path = str(path)
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        sync_credentials = users is not None
        users = users or DEFAULT_USERS
        # Keep a recoverable copy before the one-time schema migration.
        with self.connect() as db:
            columns = [row[1] for row in db.execute('PRAGMA table_info(projects)')]
            if columns and 'user_id' not in columns:
                backup = Path(str(path) + '.before-users.bak')
                if not backup.exists():
                    with closing(sqlite3.connect(str(backup))) as target:
                        db.backup(target)
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            legacy = bool(columns and 'user_id' not in columns)
            if legacy:
                for name in [*COLLECTIONS, 'settings', 'metadata']:
                    db.execute(f'ALTER TABLE {name} RENAME TO legacy_{name}')
            db.execute('CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY)')
            db.execute('CREATE TABLE IF NOT EXISTS credentials (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id))')
            for name in COLLECTIONS:
                db.execute(f'CREATE TABLE IF NOT EXISTS {name} (user_id TEXT NOT NULL REFERENCES users(id), id TEXT NOT NULL, position INTEGER NOT NULL, data TEXT NOT NULL, PRIMARY KEY (user_id, id))')
            db.execute('CREATE TABLE IF NOT EXISTS settings (user_id TEXT PRIMARY KEY REFERENCES users(id), data TEXT NOT NULL)')
            db.execute('CREATE TABLE IF NOT EXISTS metadata (user_id TEXT PRIMARY KEY REFERENCES users(id), revision INTEGER NOT NULL)')
            for user_id in set(users) | {'flow'}:
                db.execute('INSERT OR IGNORE INTO users VALUES (?)', (user_id,))
                db.execute('INSERT OR IGNORE INTO settings VALUES (?, ?)', (user_id, json.dumps(DEFAULT_SETTINGS)))
                db.execute('INSERT OR IGNORE INTO metadata VALUES (?, 0)', (user_id,))
            if legacy:
                for name in COLLECTIONS:
                    db.execute(f"INSERT INTO {name} SELECT 'flow', id, position, data FROM legacy_{name}")
                db.execute("UPDATE settings SET data = (SELECT data FROM legacy_settings WHERE id = 1) WHERE user_id = 'flow'")
                db.execute("UPDATE metadata SET revision = (SELECT revision + 1 FROM legacy_metadata WHERE id = 1) WHERE user_id = 'flow'")
            # Configuration determines valid credentials; stored workspaces survive token changes.
            if sync_credentials or not db.execute('SELECT COUNT(*) FROM credentials').fetchone()[0]:
                db.execute('DELETE FROM credentials')
                db.executemany('INSERT INTO credentials VALUES (?, ?)', [(hashlib.sha256(token.encode()).hexdigest(), user_id) for user_id, token in users.items()])
            db.execute('PRAGMA user_version = 2')

    @contextmanager
    def connect(self):
        with closing(sqlite3.connect(self.path, timeout=10)) as db:
            db.execute('PRAGMA foreign_keys = ON')
            with db:
                yield db

    def authenticate(self, token):
        digest = hashlib.sha256(token.encode()).hexdigest()
        with self.connect() as db:
            row = db.execute('SELECT user_id FROM credentials WHERE token_hash = ?', (digest,)).fetchone()
            return row[0] if row else None

    def read(self, user_id='flow'):
        with self.connect() as db:
            db.execute('BEGIN')
            result = {name: [json.loads(row[0]) for row in db.execute(f'SELECT data FROM {name} WHERE user_id = ? ORDER BY position', (user_id,))] for name in COLLECTIONS}
            result['settings'] = json.loads(db.execute('SELECT data FROM settings WHERE user_id = ?', (user_id,)).fetchone()[0])
            result['revision'] = db.execute('SELECT revision FROM metadata WHERE user_id = ?', (user_id,)).fetchone()[0]
            result['userId'] = user_id
            return result

    def write(self, data, user_id='flow'):
        validate_snapshot(data)
        require(data.get('userId') == user_id, 'Workspace user does not match login.')
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            revision = db.execute('SELECT revision FROM metadata WHERE user_id = ?', (user_id,)).fetchone()[0]
            if data['revision'] != revision:
                return None
            for name, key in COLLECTIONS.items():
                db.execute(f'DELETE FROM {name} WHERE user_id = ?', (user_id,))
                db.executemany(f'INSERT INTO {name} VALUES (?, ?, ?, ?)', [
                    (user_id, item[key], index, json.dumps(item, ensure_ascii=False))
                    for index, item in enumerate(data[name])
                ])
            db.execute('UPDATE settings SET data = ? WHERE user_id = ?', (json.dumps(data['settings']), user_id))
            db.execute('UPDATE metadata SET revision = revision + 1 WHERE user_id = ?', (user_id,))
            return revision + 1


class Handler(BaseHTTPRequestHandler):
    def log_request(self, code='-', size='-'):
        # OAuth callback query contains a short-lived authorization code.
        self.log_message('%s %s %s', self.command, urlsplit(self.path).path, code)

    def send_body(self, status, body, content_type='application/json; charset=utf-8'):
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(body)

    def json_response(self, status, data):
        self.send_body(status, json.dumps(data, ensure_ascii=False).encode('utf-8'))

    def authenticated_user(self):
        supplied = self.headers.get('Authorization', '')
        if not supplied.startswith('Bearer '):
            return None
        return self.server.database.authenticate(supplied[7:])

    def do_POST(self):
        if hasattr(self.server, 'calendar') and urlsplit(self.path).path.startswith('/api/calendar/'):
            return self.server.calendar.handle(self)
        self.json_response(404, {'error': 'Not found.'})

    def do_GET(self):
        if hasattr(self.server, 'calendar') and urlsplit(self.path).path.startswith('/api/calendar/'):
            return self.server.calendar.handle(self)
        path = urlsplit(self.path).path
        if path.startswith('/api/'):
            user_id = self.authenticated_user()
            if not user_id:
                return self.json_response(401, {'error': 'Invalid access token.'})
            if path != '/api/data':
                return self.json_response(404, {'error': 'API endpoint not found.'})
            try:
                return self.json_response(200, self.server.database.read(user_id))
            except sqlite3.Error:
                return self.json_response(503, {'error': 'Database unavailable. Please try again.'})
        # Explicit allowlist prevents exposing the database, source, or configuration.
        files = {'/': ('index.html', 'text/html'), '/index.html': ('index.html', 'text/html'),
                 '/app.js': ('app.js', 'text/javascript'), '/styles.css': ('styles.css', 'text/css')}
        if path not in files:
            return self.json_response(404, {'error': 'Not found.'})
        filename, content_type = files[path]
        self.send_body(200, (ROOT / filename).read_bytes(), content_type + '; charset=utf-8')

    def do_PUT(self):
        user_id = self.authenticated_user()
        if not user_id:
            return self.json_response(401, {'error': 'Invalid access token.'})
        if urlsplit(self.path).path != '/api/data':
            return self.json_response(404, {'error': 'API endpoint not found.'})
        if self.headers.get('Content-Type', '').split(';')[0].strip() != 'application/json':
            return self.json_response(415, {'error': 'Content-Type must be application/json.'})
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 0 < length <= MAX_BODY:
                return self.json_response(413, {'error': 'Request body is empty or exceeds 5 MB.'})
            data = json.loads(self.rfile.read(length), parse_constant=lambda value: None)
            if not isinstance(data, dict) or data.get('userId') != user_id:
                return self.json_response(403, {'error': 'Workspace user does not match login. Reload and sign in again.'})
            revision = self.server.database.write(data, user_id)
            if revision is None:
                return self.json_response(409, {'error': 'Another page changed this workspace. Reload before saving again.'})
            self.json_response(200, {'revision': revision})
        except ValidationError as error:
            self.json_response(400, {'error': str(error)})
        except (ValueError, TypeError, KeyError, RecursionError):
            self.json_response(400, {'error': 'Invalid workspace data. Check fields and settings.'})
        except sqlite3.Error:
            self.json_response(503, {'error': 'Save failed: database unavailable.'})


def configured_users(tokens=None):
    if tokens is not None:
        users = {('flow' if index == 0 else 'user-' + hashlib.sha256(token.encode()).hexdigest()[:12]): token for index, token in enumerate(tokens)}
    elif 'FLOW_USERS' in os.environ:
        users = json.loads(os.environ['FLOW_USERS'])
    elif 'FLOW_TOKENS' in os.environ:
        return configured_users([token.strip() for token in os.environ['FLOW_TOKENS'].split(',') if token.strip()])
    else:
        users = DEFAULT_USERS
    if not isinstance(users, dict) or not users:
        raise ValueError('Configure at least one user.')
    if not all(isinstance(uid, str) and re.fullmatch(r'[a-zA-Z0-9_-]{1,64}', uid) and isinstance(token, str) and token.strip() for uid, token in users.items()):
        raise ValueError('Invalid user ID or token.')
    if len(set(users.values())) != len(users):
        raise ValueError('Each user must have a different token.')
    return users


def create_server(host='127.0.0.1', port=8000, db_path=None, tokens=None):
    users = configured_users(tokens)
    database = Database(db_path or ROOT / 'data' / 'flow.sqlite3', users)
    server = ThreadingHTTPServer((host, port), Handler)
    server.database = database
    from calendar_google import GoogleCalendar
    server.calendar = GoogleCalendar()
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=8000)
    parser.add_argument('--db', default=os.environ.get('FLOW_DB_PATH', str(ROOT / 'data' / 'flow.sqlite3')))
    args = parser.parse_args()
    server = create_server(args.host, args.port, args.db)
    print(f'Flow running at http://{args.host}:{args.port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
