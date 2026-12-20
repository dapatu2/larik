-- Hanya membaca pemutaran di Mac.
if not (application "Spotify" is running) then return "off"
tell application "Spotify"
    if player state is stopped then return "idle"
    set modeText to "paused"
    if player state is playing then set modeText to "playing"
    set itemNow to current track
    set trackText to (name of itemNow as text)
    set singerText to (artist of itemNow as text)
    set lengthMs to (duration of itemNow as integer)
    set currentSec to (player position as real)
    return modeText & linefeed & (lengthMs as text) & linefeed & (currentSec as text) & linefeed & singerText & linefeed & trackText
end tell
