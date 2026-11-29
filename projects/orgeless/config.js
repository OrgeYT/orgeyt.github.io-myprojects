/* Orgeless settings. Edit freely. */
window.ORGELESS_CONFIG = {
  // Where the game looks for the (still zipped) songs.
  zipPath: 'Songs.zip',

  // Every song is credited to this artist unless its file name says otherwise,
  // e.g. "bliss (By President car).mp3" is credited to "President car".
  defaultArtist: 'OrgeYT',

  // true  = songs by anyone other than the default artist are left out of the game
  // false = they are kept (and credited to their own artist on the reveal screen)
  excludeOtherArtists: false,

  // Normal mode: how much of the clip is unlocked at each guess (seconds).
  stages: [1, 2, 4, 7, 11, 16],

  // Timer mode scoring: up to 1000 points for an instant answer,
  // minus this much for every wrong guess (never below minPoints).
  maxPoints: 1000,
  wrongPenalty: 100,
  minPoints: 50,

  // Mix up mode: how many tiny bits you hear (one from each equal slice of the song),
  // how long each bit is (seconds), the silence between bits, and how many options appear.
  // mixShuffle: true plays the bits in random order; false plays them in song order.
  mixClips: 15,
  mixClipLen: 0.3,
  mixGap: 0,
  mixOptions: 8,
  mixShuffle: true,

  // Keeps the loading screen up at least this long so it never just flashes.
  minLoadMs: 1100
};
