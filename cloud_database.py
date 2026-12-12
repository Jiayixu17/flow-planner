"""Supabase Postgres persistence for Vercel; local SQLite remains unchanged."""
import hashlib
import hmac
import json
import os
import sqlite3
from contextlib import contextmanager

from server import DEFAULT_SETTINGS, validate_snapshot, require


class CloudDatabase:
    @contextmanager
    def connect(self):
        import psycopg
        try:
            with psycopg.connect(os.environ['DATABASE_URL'], sslmode='require',
                                 prepare_threshold=None, connect_timeout=10) as connection:
                yield connection
        except psycopg.Error:
            raise sqlite3.OperationalError('Cloud database unavailable') from None

    def authenticate(self, token):
        # Never fall back to the public local-demo credentials online.
        users = json.loads(os.environ['FLOW_USERS'])
        require(isinstance(users, dict) and bool(users), 'Configure production users.')
        supplied = hashlib.sha256(token.encode()).digest()
        for user_id, secret in users.items():
            require(isinstance(user_id, str) and isinstance(secret, str) and len(secret) >= 24,
                    'Production tokens must have at least 24 characters.')
        for user_id, secret in users.items():
            if hmac.compare_digest(supplied, hashlib.sha256(secret.encode()).digest()):
                return user_id
        return None

    def read(self, user_id):
        with self.connect() as db:
            db.execute('INSERT INTO flow_private.workspaces (user_id, data) VALUES (%s, %s::jsonb) ON CONFLICT DO NOTHING',
                       (user_id, json.dumps({**{key: [] for key in ('projects', 'tasks', 'memos', 'markers')}, 'settings': DEFAULT_SETTINGS})))
            row = db.execute('SELECT data, revision FROM flow_private.workspaces WHERE user_id = %s', (user_id,)).fetchone()
            return {**row[0], 'revision': row[1], 'userId': user_id}

    def write(self, data, user_id):
        validate_snapshot(data)
        require(data.get('userId') == user_id, 'Workspace user does not match login.')
        snapshot = {key: data[key] for key in ('projects', 'tasks', 'memos', 'markers', 'settings')}
        with self.connect() as db:
            row = db.execute('UPDATE flow_private.workspaces SET data = %s::jsonb, revision = revision + 1 WHERE user_id = %s AND revision = %s RETURNING revision',
                             (json.dumps(snapshot), user_id, data['revision'])).fetchone()
            return row[0] if row else None
