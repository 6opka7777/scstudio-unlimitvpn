import unittest
from manage import feed, locations, base64


class SubscriptionTest(unittest.TestCase):
    def test_roundtrip(self):
        rows = ['vless://demo@example.org:443#Berlin',
                'ss://demo@example.org:443#東京',
                'vless://demo@example.org:443#Berlin']
        raw = ('\r\n'.join(rows)).encode()
        for data in [raw, base64.b64encode(raw)]:
            device = dict(port=24431,password='example',locations=locations(data))
            self.assertEqual(locations(feed(device))[:-1],rows)
            device['locations'] = locations(raw + b'\nss://demo@test.example:443#Paris')
            self.assertEqual(len(locations(feed(device))),5)

    def test_reject_partial(self):
        with self.assertRaises(ValueError):
            locations(b'ss://test\nerror')

    def test_separate(self):
        a,b = [feed(dict(port=24431,password=str(i),locations=[])) for i in range(2)]
        self.assertNotEqual(a,b)
