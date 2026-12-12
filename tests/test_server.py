import copy
import json
from pathlib import Path
import sys
import tempfile
import threading
import unittest
from urllib.error import HTTPError
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from server import create_server, Database


class APITests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / 'flow.sqlite3'
        self.server = create_server(port=0, db_path=self.db_path, tokens=['test-token', 'second-token'])
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.base = f'http://127.0.0.1:{self.server.server_port}'

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.tmp.cleanup()

    def request(self, method='GET', path='/api/data', data=None, token='test-token'):
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = 'Bearer ' + token
        request = Request(self.base + path, method=method, headers=headers,
                          data=json.dumps(data).encode() if data is not None else None)
        try:
            response = urlopen(request, timeout=5)
        except HTTPError as error:
            response = error
        with response:
            raw = response.read()
            return response.status, json.loads(raw) if 'application/json' in response.headers.get('Content-Type', '') else raw

    def snapshot(self):
        _, data = self.request()
        data['projects'] = [{'name': '研究 & "工作"', 'color': 'sage', 'description': '<plain text>', 'subprojects': ['Study'], 'archived': False}]
        data['tasks'] = [{'id': 'task-test', 'title': 'Write', 'project': data['projects'][0]['name'], 'subproject': '', 'day': '2026-10-26', 'start': 8.5, 'duration': 1, 'meta': '08:30 - 09:30', 'completed': True}]
        data['memos'] = [{'id': 'memo-test', 'title': 'Note', 'preview': '<b>literal</b>', 'linkedProject': data['projects'][0]['name'], 'linkedDay': '2026-10-26', 'pinned': True}]
        data['markers'] = [{'id': 'due-test', 'title': 'Submit', 'day': '2026-10-27', 'time': 9.5, 'kind': 'due', 'note': 'Deadline'}]
        data['settings']['focusTimer']['focusSeconds'] = 1500
        data['settings']['theme'] = 'dark'
        return data

    def test_fresh_database_and_auth(self):
        self.assertEqual(self.request(token=None)[0], 401)
        self.assertEqual(self.request(token='wrong')[0], 401)
        status, data = self.request()
        self.assertEqual(status, 200)
        self.assertEqual(data['revision'], 0)
        for name in ('projects', 'tasks', 'memos', 'markers'):
            self.assertEqual(data[name], [])
        self.assertEqual(self.request('PUT', data=data, token=None)[0], 401)

    def test_roundtrip_reopen_and_delete(self):
        data = self.snapshot()
        status, saved = self.request('PUT', data=data)
        self.assertEqual(status, 200)
        data['revision'] = saved['revision']
        self.assertEqual(self.request()[1], data)
        self.assertEqual(Database(self.db_path).read(), data)
        data['memos'] = []
        data['markers'] = []
        data['tasks'][0]['completed'] = False
        self.assertEqual(self.request('PUT', data=data)[0], 200)
        restored = Database(self.db_path).read()
        self.assertEqual(restored['memos'], [])
        self.assertEqual(restored['markers'], [])
        self.assertFalse(restored['tasks'][0]['completed'])

    def test_stale_revision_cannot_overwrite(self):
        data = self.snapshot()
        self.assertEqual(self.request('PUT', data=data)[0], 200)
        data['projects'][0]['description'] = 'stale change'
        self.assertEqual(self.request('PUT', data=data)[0], 409)
        self.assertEqual(self.request()[1]['projects'][0]['description'], '<plain text>')

    def test_invalid_data_does_not_partially_write(self):
        original = self.request()[1]
        data = self.snapshot()
        invalid = [copy.deepcopy(data) for _ in range(8)]
        invalid[0]['tasks'][0]['duration'] = -1
        invalid[1]['tasks'][0]['project'] = 'missing'
        invalid[2]['settings']['focusTimer']['focusSeconds'] = 0
        invalid[3]['memos'].append(invalid[3]['memos'][0])
        invalid[4]['projects'] = 'invalid'
        invalid[5]['tasks'][0]['day'] = 'mon'
        invalid[6]['markers'][0]['day'] = '2026-02-29'
        invalid[7]['memos'][0]['linkedDay'] = '2026-13-01'
        for bad in invalid:
            self.assertEqual(self.request('PUT', data=bad)[0], 400)
            self.assertEqual(self.request()[1], original)

    def test_database_and_source_are_not_public(self):
        for path in ['/data/flow.sqlite3', '/server.py', '/.git/config', '/tests/test_server.py', '/../server.py']:
            self.assertEqual(self.request(path=path)[0], 404)
        for path in ['/', '/app.js', '/styles.css']:
            self.assertEqual(self.request(path=path)[0], 200)

    def test_users_are_isolated_and_cannot_spoof_owner(self):
        first = self.snapshot()
        self.assertEqual(self.request('PUT', data=first)[0], 200)
        _, second = self.request(token='second-token')
        self.assertNotEqual(first['userId'], second['userId'])
        self.assertEqual(second['projects'], [])
        self.assertEqual(second['revision'], 0)
        self.assertEqual(second['settings']['theme'], 'light')
        self.assertEqual(self.request('PUT', data=first, token='second-token')[0], 403)
        # Same project names and record IDs belong to different users.
        second.update({key: copy.deepcopy(first[key]) for key in ('projects', 'tasks', 'memos', 'markers')})
        second['projects'][0]['description'] = 'Second user only'
        self.assertEqual(self.request('PUT', data=second, token='second-token')[0], 200)
        self.assertEqual(self.request()[1]['projects'][0]['description'], '<plain text>')
        self.assertEqual(self.request(token='second-token')[1]['projects'][0]['description'], 'Second user only')
        self.assertEqual(self.request(path='/api/data?userId=' + second['userId'])[1]['userId'], first['userId'])
        second = self.request(token='second-token')[1]
        for key in ('projects', 'tasks', 'memos', 'markers'):
            second[key] = []
        self.assertEqual(self.request('PUT', data=second, token='second-token')[0], 200)
        self.assertEqual(len(self.request()[1]['tasks']), 1)

    def test_concurrent_writes_only_one_revision_wins(self):
        data = self.snapshot()
        statuses = []
        threads = [threading.Thread(target=lambda: statuses.append(self.request('PUT', data=data)[0])) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(sorted(statuses), [200, 409])
        self.assertEqual(self.request()[1]['revision'], 1)


class MigrationTests(unittest.TestCase):
    def test_legacy_workspace_preserved_and_backup_created(self):
        import sqlite3
        from server import DEFAULT_SETTINGS, COLLECTIONS
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'legacy.sqlite3'
            with sqlite3.connect(path) as db:
                for name in COLLECTIONS:
                    db.execute(f'CREATE TABLE {name} (id TEXT PRIMARY KEY, position INTEGER, data TEXT)')
                project = {'name': 'Existing work', 'color': 'sage', 'subprojects': []}
                db.execute('INSERT INTO projects VALUES (?, 0, ?)', (project['name'], json.dumps(project)))
                db.execute('CREATE TABLE settings (id INTEGER PRIMARY KEY, data TEXT)')
                db.execute('INSERT INTO settings VALUES (1, ?)', (json.dumps({**DEFAULT_SETTINGS, 'theme': 'dark'}),))
                db.execute('CREATE TABLE metadata (id INTEGER PRIMARY KEY, revision INTEGER)')
                db.execute('INSERT INTO metadata VALUES (1, 12)')
            database = Database(path)
            self.assertEqual(database.read('flow')['projects'], [project])
            self.assertEqual(database.read('flow')['revision'], 13)
            self.assertEqual(database.read('flow')['settings']['theme'], 'dark')
            self.assertEqual(database.read('jiayi')['projects'], [])
            self.assertTrue(Path(str(path) + '.before-users.bak').exists())
            self.assertEqual(Database(path).read('flow')['revision'], 13)
            self.assertEqual(database.authenticate('jiayi-demo'), 'jiayi')


if __name__ == '__main__':
    unittest.main()
