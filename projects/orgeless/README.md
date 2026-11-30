# Orgeless

A Songless-style guessing game for OrgeYT songs. Everything lives in this one folder.

## Run it

Serve this folder with any static local server, then open the address it prints. For example:

- `python -m http.server` then open http://localhost:8000
- `npx serve`
- the VS Code "Live Server" extension

No custom server script is needed. (If you double-click `index.html` instead, browsers block reading `Songs.zip`; the loading screen then offers a **Choose Songs.zip** button as a fallback.)

## Modes

- **Normal**: Songless rules. 6 guesses; the clip unlocks at 1s, 2s, 4s, 7s, 11s, 16s. A wrong guess or a skip unlocks the next length.
- **Mix up**: you hear 15 tiny bits (0.3s each, back to back with no gap), one from each equal slice of the song, played in random order. Then 8 options appear (the right song plus 7 others) and you pick one. Number keys 1 to 8 also work. Tune it in `config.js` (`mixClips`, `mixClipLen`, `mixGap`, `mixOptions`, `mixShuffle`; set it to false for song order).
- **Timer**: the full clip plays once. Guess before it ends. Up to 1000 points for speed, minus 100 per wrong guess.

## The songs

`Songs.zip` (49 songs) stays zipped. The first time you start a mode, the game fetches it, shows a loading screen, and unpacks the songs in memory.

Titles come from file names. A file with `(By Someone)` in its name is credited to that person instead of OrgeYT, so `bliss (By President car).mp3` is credited to President car. To hide songs by other artists, set `excludeOtherArtists: true` in `config.js`.

## Files

index.html, style.css, config.js (settings), zip.js, loader.js, player.js, guess-input.js, game.js, store.js, main.js, Songs.zip
