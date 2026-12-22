/* フリーハンド都道府県「各駅停車の旅」 ト長調 4/4 ♩=100。口笛・爪弾くギター・ベース・線路のリズム。描いている間は少し速く、残り7秒でさらに急ぐ */
AtelaboBGM.add('freehand', {
  bpm: 100, beats: 4, grid: 2, gain: 0.501, room: 1.3, starts: [0, 8], modes: { draw: 1.1, hurry: 1.3 },
  chords: 'G|D|Em|C|G|Em|Am7|D|C|D|Bm7|Em|C|Am7 D|G|G',
  dyn: { 0: 0.88, 4: 0.96, 8: 1.08, 14: 0.94 },
  parts: [
    { i: 'whistle', v: 0.179, p: 0.1, r: 0.45, lead: 1, gate: 0.94, m: {
      0: "D5.2, G5.2 ^B5.3' A5.1, | A5.2 F#5.2, D5.4 | E5.2, G5.2 ^B5.3' G5.1, | E5.6 r.2 | D5.2, G5.2 ^B5.3 C6.1' | B5.2 G5.2, E5.4 | A5.3 G5.1, E5.2 C5.2, | D5.3 F#5.1, A5.2 r.2",
      8: "G5.3 E5.1, ^C6.4' | A5.3 F#5.1, ^D6.4' | B5.2 D6.2 B5.2, F#5.2, | G5.6 r.2 | E5.2, G5.2 C6.2' B5.2, | A5.2 C6.2 A5.2, F#5.2, | G5.6 D5.2, | G5.4 r.4" } },
    { i: 'guitar', v: 0.23, p: -0.2, r: 0.2, lo: 50, a: { 0: '0.324.23|0.3241.3', 8: '02432432|0.324.23' } },
    { i: 'guitar', v: 0.102, p: 0.35, r: 0.2, lo: 55, roll: 0.012, c: { 0: '', 4: '..x-..x-', 8: '..x-.xx-' } },
    { i: 'pluckbass', v: 0.302, r: 0.05, lo: 43, b: 'r---5---|r---5-a-' },
    { i: 'brushtrain', v: 0.187, p: 0.15, r: 0.1, d: 'x.oxx.oxx.oxx.ox' },
    { i: 'woodlo', v: 0.126, p: -0.4, r: 0.3, d: { 0: 'x.x.............', 8: 'x.x.....x.x.....' } },
    { i: 'shaker', v: 0.14, p: -0.25, r: 0.1, only: 'draw hurry', d: 'xoxoxoxoxoxoxoxo' },
    { i: 'tick', v: 0.165, p: 0.3, r: 0.15, only: 'hurry', d: 'xoxoxoxo' },
    { i: 'softkick', v: 0.24, r: 0.03, only: 'draw hurry', d: 'x...x...' }
  ],
  end: [['pluckbass', 'G2', 0, 1, 0.8], ['guitar', 'G3 B3 D4 G4 B4 D5', 0, 1, 1.8, 0.045], ['whistle', 'D6', 0.3, 0.7, 0.9]]
});
