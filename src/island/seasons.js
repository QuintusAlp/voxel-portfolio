// The four islands. Each season has its own fixed seed (so its own shape), plus
// everything that changes how it looks: ground, trees, ground cover, sky, what falls from it.
//
// To try another shape, change `seed`. Not every seed fits all the landmarks: it needs
// room for 8 houses, the lighthouse, the pier, the mailbox and the summit (about 1 in 3 do).

// Icons are characters with no emoji version, so they take the text colour.
export const SEASONS = {
  winter: {
    label: 'Winter', icon: '✱', seed: 43,
    palette: {
      grass: 0xf1f6fb, drygrass: 0xe3ecf5, deepgrass: 0xe9f1f9, moss: 0xa3adb8,
      sand: 0xe6e2d6, wetsand: 0xc9c3b0, pine: 0x2c6b46, pond: 0xbfe2f2,
    },
    rockSnow: 0.75,                                        // share of bare rock covered in snow
    trees: { low: [['pine', 0.6], ['bare', 1]], beach: null },
    cover: { flowers: 0, tufts: 0.03, litter: 0 },
    snowCaps: true, frozen: true, prop: 'snowman',
    day: { sky: 0xd3e2ee, sun: 0xfff4e6, hemi: 0xe6f0fa, ground: 0x9fb0c0, sea: 0x3f86b5 },
    dusk: { sky: 0xe0a6a8, sun: 0xffa071, hemi: 0xf0c4cc, sea: 0x5877a6 },
    falling: { colors: [0xffffff], count: 900, size: [0.28, 0.28, 0.28], speed: 3.2, sway: 0.8 },
  },
  spring: {
    label: 'Spring', icon: '✿', seed: 230,
    palette: { grass: 0x7fd05a, drygrass: 0xa9d768, deepgrass: 0x57b04a, leaf: 0x7ccb52, oak: 0x62b548 },
    leaves: { blossom: [0xf4a6c6, 0xf7bcd6, 0xfbd9e6, 0xee8fb6] },
    trees: { low: [['blossom', 0.6], ['birch', 0.75], ['oak', 0.85], ['leaf', 1]], beach: 'palm' },
    cover: { flowers: 0.13, tufts: 0.08, litter: 0 },
    day: { sky: 0xc9e8ff, sun: 0xfff1dc, hemi: 0xe6f3ff, ground: 0x6f9a55, sea: 0x3aa9e0 },
    dusk: { sky: 0xf5b0a8, sun: 0xffa06a, hemi: 0xffcbbd, sea: 0x6388c0 },
    falling: { colors: [0xf7bcd6, 0xfbd9e6, 0xf4a6c6], count: 220, size: [0.34, 0.08, 0.26], speed: 1.5, sway: 2.2 },
  },
  summer: {
    label: 'Summer', icon: '☼', seed: 310,
    palette: { snow: 0xa3a8ae },   // bare rock on the summit
    trees: { low: [['birch', 0.18], ['oak', 0.5], ['leaf', 1]], beach: 'palm' },
    cover: { flowers: 0.038, tufts: 0.065, litter: 0 },
    prop: 'parasols',
    day: { sky: 0xaedcff, sun: 0xfff1d6, hemi: 0xdff1ff, ground: 0x5a7a4a, sea: 0x1fa3e0 },
    dusk: { sky: 0xf3a98a, sun: 0xff9a5a, hemi: 0xffc3a6, sea: 0x5a84bd },
    falling: null,
  },
  autumn: {
    label: 'Autumn', icon: '❦', seed: 242,
    palette: { grass: 0xa9a84a, drygrass: 0xc9a54c, deepgrass: 0x86853a, moss: 0x8a7f4a, palm: 0x8fa04a },
    leaves: {
      oak: [0xc4562a, 0xa8432a, 0xd4722c], leaf: [0xe08a2e, 0xd9672b, 0xe6a83a], birch: [0xf0c040, 0xe8b030],
    },
    trees: { low: [['birch', 0.25], ['oak', 0.6], ['leaf', 1]], beach: null },
    cover: { flowers: 0, tufts: 0.05, litter: 0.16 },
    prop: 'pumpkins',
    day: { sky: 0xd9dfe2, sun: 0xffe2b8, hemi: 0xf0e6d8, ground: 0x8a7048, sea: 0x3f8db5 },
    dusk: { sky: 0xe89a70, sun: 0xff8a48, hemi: 0xffba94, sea: 0x5a7aa8 },
    falling: { colors: [0xe08a2e, 0xc4562a, 0xf0c040], count: 200, size: [0.42, 0.08, 0.34], speed: 2, sway: 2.6 },
  },
};
export const ORDER = ['winter', 'spring', 'summer', 'autumn'];

/** Season of a date in the northern hemisphere: winter is December to February, and so on. */
export const seasonOf = date => ORDER[Math.floor(((date.getMonth() + 1) % 12) / 3)];
export const nextSeason = name => ORDER[(ORDER.indexOf(name) + 1) % ORDER.length];
