"""Read the Spotify session exposed by Windows. No playback commands."""
import asyncio
from datetime import datetime, timezone
import math
import re

def backend():
    # Import lazily so the demo, macOS and the tests work without WinRT.
    from winrt.windows.media.control import (
        GlobalSystemMediaTransportControlsSessionManager as Manager,
        GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
    )
    return Manager, Status


def is_spotify(app_id):
    # Match the Windows Store app and the conventional desktop executable.
    name = str(app_id).lower().replace('\\', '/').rsplit('/', 1)[-1]
    return bool(re.fullmatch(r'(?:spotify(?:\.exe)?|spotifyab\.spotifymusic(?:_[a-z0-9.]+)?(?:!spotify(?:music)?)?|spotify\.spotify)', name))


def seconds(value):
    return value.total_seconds() if value is not None else 0.0


def read_time(timeline, playing, now):
    """Position is a sample at LastUpdatedTime, not a continuously ticking value."""
    if timeline is None:
        return None
    start = seconds(timeline.start_time)
    duration = seconds(timeline.end_time) - start
    if duration <= 0:
        duration = seconds(timeline.max_seek_time) - start
    point = seconds(timeline.position) - start
    if not (0 < duration < 86400 and math.isfinite(point)):
        return None
    stamp = timeline.last_updated_time
    if playing and stamp is not None:
        if stamp.tzinfo is None:
            stamp = stamp.replace(tzinfo=timezone.utc)
        age = (now - stamp).total_seconds()
        if 0 < age <= duration and point + age <= duration + 1.0:
            point += age
    return round(duration, 3), max(0.0, min(point, duration))


async def read_session(manager, status, now=None):
    candidates = []
    for session in manager.get_sessions():
        if not is_spotify(session.source_app_user_model_id):
            continue
        info = session.get_playback_info()
        if info is None:
            continue
        playing = info.playback_status == status.PLAYING
        candidates.append((playing, session))
    if not candidates:
        return {'status': 'off'}
    playing, session = max(candidates, key=lambda item: item[0])
    meta = await session.try_get_media_properties_async()
    if not meta or not meta.title:
        return {'status': 'idle'}
    title = str(meta.title)[:300]
    artist = str(meta.artist or meta.album_artist or '')[:200]
    times = read_time(session.get_timeline_properties(), playing, now or datetime.now(timezone.utc))
    if not times:
        # Never fabricate timestamps if Spotify supplies only a title.
        return {'status': 'noTimeline', 'name': title, 'artist': artist}
    duration, pos = times
    return dict(name=title, artist=artist, duration=duration, pos=pos,
                playing=playing, status='ready')


async def watch(stop, enabled, publish):
    try:
        Manager, Status = backend()
    except (ImportError, OSError):
        publish({'status': 'missingWinRT'})
        print('Buka Mulai-Windows.cmd untuk memasang komponen Windows.', flush=True)
        return
    manager = None
    failures = 0
    while not stop.is_set():
        if not enabled():
            await asyncio.sleep(.3)
            continue
        try:
            if manager is None:
                manager = await asyncio.wait_for(Manager.request_async(), 6)
            result = await asyncio.wait_for(read_session(manager, Status), 3)
            publish(result)
            failures = 0
            await asyncio.sleep(.22 if result['status'] == 'ready' else .9)
        except (OSError, RuntimeError, ValueError, AttributeError, TypeError, asyncio.TimeoutError):
            manager = None
            failures += 1
            if failures >= 3:
                publish({'status': 'error'})
            await asyncio.sleep(.8)


def run(stop, enabled, publish):
    asyncio.run(watch(stop, enabled, publish))
