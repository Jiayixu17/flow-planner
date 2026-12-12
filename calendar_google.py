"""Local-only Google Calendar read-only integration; tokens remain in memory."""
import base64
import hashlib
import json
import os
import secrets
import threading
import time
from urllib.parse import urlencode, parse_qs, urlsplit, quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


class GoogleCalendar:
    def __init__(self):
        self.lock = threading.RLock()
        self.pending = {}
        self.connections = {}
        self.client_id = os.environ.get('GOOGLE_CLIENT_ID', '')
        self.secret = os.environ.get('GOOGLE_CLIENT_SECRET', '')
        self.redirect = os.environ.get('GOOGLE_REDIRECT_URI', 'http://127.0.0.1:8000/api/calendar/callback')

    def request(self, url, token=None, form=None):
        headers = {'Authorization': 'Bearer ' + token} if token else {}
        data = urlencode(form).encode() if form else None
        with urlopen(Request(url, data=data, headers=headers), timeout=15) as response:
            return json.load(response)

    def handle(self, handler):
        path = urlsplit(handler.path).path
        query = parse_qs(urlsplit(handler.path).query)
        if path == '/api/calendar/callback':
            state = query.get('state', [''])[0]
            with self.lock:
                pending = self.pending.pop(state, None)
            if not pending or pending['expires'] < time.time():
                return handler.json_response(400, {'error': 'Authorization expired. Connect again.'})
            cookie = handler.headers.get('Cookie', '')
            if 'flow_google_state=' + state not in cookie.split('; '):
                return handler.json_response(400, {'error': 'Authorization browser does not match.'})
            try:
                code = query.get('code', [''])[0]
                if not code:
                    raise ValueError('Authorization cancelled')
                tokens = self.request('https://oauth2.googleapis.com/token', form={
                    'client_id': self.client_id, 'client_secret': self.secret, 'redirect_uri': self.redirect,
                    'grant_type': 'authorization_code', 'code': code, 'code_verifier': pending['verifier']})
                if 'https://www.googleapis.com/auth/calendar.readonly' not in tokens.get('scope', '').split():
                    raise ValueError('Calendar permission not granted')
                tokens['expires'] = time.time() + tokens.get('expires_in', 3600)
                with self.lock:
                    self.connections[pending['user']] = tokens
                handler.send_response(303)
                handler.send_header('Location', '/?calendar=connected')
                handler.send_header('Set-Cookie', 'flow_google_state=; Max-Age=0; Path=/api/calendar; HttpOnly; SameSite=Lax')
                handler.end_headers()
            except (ValueError, HTTPError, URLError):
                handler.json_response(400, {'error': 'Google connection failed or permission was declined. Return to Flow and retry.'})
            return
        user = handler.authenticated_user()
        if not user:
            return handler.json_response(401, {'error': 'Sign in first.'})
        try:
            if path == '/api/calendar/status':
                return handler.json_response(200, {'configured': bool(self.client_id and self.secret), 'connected': user in self.connections})
            if handler.command != 'POST':
                return handler.json_response(405, {'error': 'Use POST.'})
            if path == '/api/calendar/connect':
                if not self.client_id or not self.secret:
                    return handler.json_response(503, {'error': 'Google OAuth is not configured. See CALENDAR.md.'})
                state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
                challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
                with self.lock:
                    self.pending = {key: value for key, value in self.pending.items() if value['expires'] > time.time()}
                    self.pending[state] = {'user': user, 'verifier': verifier, 'expires': time.time() + 600}
                url = 'https://accounts.google.com/o/oauth2/v2/auth?' + urlencode({
                    'client_id': self.client_id, 'redirect_uri': self.redirect, 'response_type': 'code',
                    'scope': 'https://www.googleapis.com/auth/calendar.readonly', 'access_type': 'offline',
                    'prompt': 'consent', 'state': state, 'code_challenge': challenge, 'code_challenge_method': 'S256'})
                body = json.dumps({'url': url}).encode()
                handler.send_response(200)
                handler.send_header('Content-Type', 'application/json')
                handler.send_header('Cache-Control', 'no-store')
                handler.send_header('Content-Length', str(len(body)))
                handler.send_header('Set-Cookie', f'flow_google_state={state}; Max-Age=600; Path=/api/calendar; HttpOnly; SameSite=Lax')
                handler.end_headers(); handler.wfile.write(body)
                return
            if path == '/api/calendar/disconnect':
                with self.lock:
                    self.connections.pop(user, None)
                return handler.json_response(200, {'connected': False})
            with self.lock:
                token = self.connections.get(user)
                if not token:
                    return handler.json_response(409, {'error': 'Connect Google Calendar first.'})
                if token['expires'] < time.time() + 60:
                    refreshed = self.request('https://oauth2.googleapis.com/token', form={
                        'client_id': self.client_id, 'client_secret': self.secret,
                        'grant_type': 'refresh_token', 'refresh_token': token.get('refresh_token', '')})
                    token.update(refreshed); token['expires'] = time.time() + refreshed.get('expires_in', 3600)
                access = token['access_token']
            if path == '/api/calendar/calendars':
                result, page = [], ''
                for _ in range(20):
                    data = self.request('https://www.googleapis.com/calendar/v3/users/me/calendarList?' + urlencode({'maxResults': 250, 'pageToken': page}), access)
                    result.extend({'id': item['id'], 'name': item.get('summary', 'Calendar')} for item in data.get('items', []))
                    page = data.get('nextPageToken', '')
                    if not page: break
                return handler.json_response(200, {'calendars': result})
            if path == '/api/calendar/events':
                length = int(handler.headers.get('Content-Length', 0))
                if not 0 < length < 10000: raise ValueError()
                body = json.loads(handler.rfile.read(length))
                from datetime import date
                start, end = date.fromisoformat(body['start']), date.fromisoformat(body['end'])
                if not 0 < (end - start).days <= 32: raise ValueError()
                items, page = [], ''
                for _ in range(20):
                    data = self.request('https://www.googleapis.com/calendar/v3/calendars/' + quote(body.get('calendarId', 'primary'), safe='') + '/events?' + urlencode({
                        'timeMin': start.isoformat() + 'T00:00:00Z', 'timeMax': end.isoformat() + 'T00:00:00Z',
                        'singleEvents': 'true', 'orderBy': 'startTime', 'maxResults': 250, 'pageToken': page}), access)
                    items.extend({'id': event['id'], 'title': event.get('summary', '(Untitled)'), 'start': event['start'], 'end': event['end']} for event in data.get('items', []) if event.get('status') != 'cancelled')
                    page = data.get('nextPageToken', '')
                    if not page: break
                if page: raise ValueError('Too many events')
                return handler.json_response(200, {'events': items})
            handler.json_response(404, {'error': 'Unknown calendar endpoint.'})
        except (HTTPError, URLError):
            handler.json_response(502, {'error': 'Google request failed. Retry or reconnect your account.'})
        except (ValueError, KeyError, TypeError):
            handler.json_response(400, {'error': 'Invalid calendar request.'})
