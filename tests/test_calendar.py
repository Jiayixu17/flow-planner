import unittest
from unittest.mock import patch
from calendar_google import GoogleCalendar


class CalendarTests(unittest.TestCase):
    def test_unconfigured_and_connections_are_separate(self):
        with patch.dict('os.environ', {}, clear=True):
            service = GoogleCalendar()
        self.assertFalse(service.client_id)
        service.connections['owner'] = {'access_token': 'test'}
        self.assertNotIn('friend', service.connections)
        self.assertEqual(GoogleCalendar().connections, {})
