"""Vercel Python function; inherits the validated local API contract."""
from cloud_database import CloudDatabase
from server import Handler


class handler(Handler):
    def authenticated_user(self):
        self.server.database = CloudDatabase()
        return super().authenticated_user()
