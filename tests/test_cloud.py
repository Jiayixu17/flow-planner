import json
import os
import unittest
from unittest.mock import patch

from cloud_database import CloudDatabase
from server import ValidationError


class CloudAuthTests(unittest.TestCase):
    def test_production_users_do_not_accept_demo_tokens(self):
        users = {'owner': 'a' * 32, 'friend': 'b' * 32}
        with patch.dict(os.environ, {'FLOW_USERS': json.dumps(users)}):
            db = CloudDatabase()
            self.assertEqual(db.authenticate('a' * 32), 'owner')
            self.assertEqual(db.authenticate('b' * 32), 'friend')
            self.assertIsNone(db.authenticate('flow-demo'))
            self.assertIsNone(db.authenticate('unknown'))

    def test_short_production_tokens_rejected(self):
        with patch.dict(os.environ, {'FLOW_USERS': '{"friend":"short"}'}):
            with self.assertRaises(ValidationError):
                CloudDatabase().authenticate('short')
