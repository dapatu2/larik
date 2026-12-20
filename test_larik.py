"""Run with python3 -m unittest -v. Uses only loopback and simulated music."""
import asyncio
import json
import unittest
from datetime import datetime, timedelta, timezone
from http.client import HTTPConnection
from threading import Thread
from types import SimpleNamespace as Obj
from unittest.mock import patch
import larik
import spotify_windows as windows


class Music(unittest.TestCase):
    def test_mac(self):
        sample = larik.parse_spotify('playing\n200000\n14,125\nArtist\nTitle')
        self.assertEqual((sample['duration'], sample['pos']), (200, 14.125))
        self.assertTrue(sample['playing'])

    def test_windows(self):
        now = datetime.now(timezone.utc)
        timeline = Obj(position=timedelta(seconds=12), start_time=timedelta(),
                       last_updated_time=now - timedelta(seconds=1.125),
                       end_time=timedelta(seconds=180), max_seek_time=timedelta())
        self.assertEqual(windows.read_time(timeline, True, now), (180, 13.125))
        self.assertEqual(windows.read_time(timeline, False, now), (180, 12))
        self.assertIsNone(windows.read_time(None, True, now))
        self.assertTrue(windows.is_spotify('Spotify.exe'))
        self.assertFalse(windows.is_spotify('OtherSpotify.exe'))
        async def metadata():
            return Obj(title='Title', artist='Artist')
        player = Obj(source_app_user_model_id='SpotifyAB.SpotifyMusic_zpdnekdrzrea0!Spotify',
                     get_playback_info=lambda: Obj(playback_status=1),
                     try_get_media_properties_async=metadata,
                     get_timeline_properties=lambda: timeline)
        manager = Obj(get_sessions=lambda: [Obj(source_app_user_model_id='Other'), player])
        result = asyncio.run(windows.read_session(manager, Obj(PLAYING=1), now))
        self.assertEqual(result['pos'], 13.125)
        self.assertEqual(result['artist'], 'Artist')
        timeline.end_time = timedelta()
        result = asyncio.run(windows.read_session(manager, Obj(PLAYING=1), now))
        self.assertEqual(result['status'], 'noTimeline')

    def test_two_screens(self):
        # Simulate an additional LAN client entirely on the loopback interface.
        server = larik.Server(('127.0.0.1', 0), larik.Handler)
        port = server.server_port
        primary = '127.0.0.1:' + str(port)
        viewer = 'display.test:' + str(port)
        def request(host, path, payload=None, cookie=''):
            client = HTTPConnection('127.0.0.1', port, timeout=3)
            headers = {'Host': host, 'Origin': 'http://' + host, 'Cookie': cookie,
                       'Content-Type': 'application/json'}
            data = None if payload is None else json.dumps(payload)
            client.request('GET' if data is None else 'POST', path, data, headers)
            response = client.getresponse()
            answer = response.status, json.loads(response.read()), response.getheader('Set-Cookie')
            client.close()
            return answer
        with patch.multiple(larik, HOSTS=[viewer], PORT=port, mode='demo', effect=0,
                            local_ip=lambda addr: addr == '127.0.0.1', viewer_bottom=True):
            Thread(target=server.serve_forever, daemon=True).start()
            try:
                config = request(primary, '/api/config')[1]
                self.assertEqual(config['role'], 'host')
                screen = request(viewer, '/api/config')[1]
                self.assertEqual(screen['role'], 'viewer')
                self.assertNotIn('pin', screen)
                self.assertEqual(request(viewer, '/api/state')[0], 401)
                code, _, header = request(viewer, '/api/pair', {'pin': config['pin']})
                self.assertEqual(code, 200)
                cookie = header.split(';')[0]
                self.assertEqual(request(primary, '/api/control', {'effect': 6,
                              'pos': 3.4, 'playing': False, 'viewerBottom': False})[0], 200)
                state = request(viewer, '/api/state', cookie=cookie)[1]
                self.assertEqual((state['effect'], state['pos'], state['viewerBottom']), (6, 3.4, False))
                self.assertTrue(request(primary, '/api/state')[1]['online'])
                self.assertEqual(request(viewer, '/api/control', {'effect': 2}, cookie)[0], 403)
            finally:
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    unittest.main()
