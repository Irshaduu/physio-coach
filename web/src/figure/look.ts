/** Colours of one material: in the light, in the shade, and the line around it. */
export type Tone = { light: string; shade: string; edge: string };

const tone = (light: string, shade: string, edge: string): Tone => ({ light, shade, edge });

/** The two coaches. */
export type Look = {
  skin: Tone;
  far: Tone;
  hair: Tone;
  shirt: Tone;
  shirtFar: Tone;
  shorts: Tone;
  shortsFar: Tone;
  knot: boolean;
};

const SKIN = tone('#dc9f74', '#bd7c54', '#8f5535');
const SKIN_FAR = tone('#bd8059', '#a0653f', '#7d482b');
const HAIR = tone('#43302c', '#2b1d1c', '#1a1011');

export const LOOKS = {
  her: {
    skin: SKIN,
    far: SKIN_FAR,
    hair: HAIR,
    shirt: tone('#fbf4e6', '#dccfb8', '#a8977a'),
    shirtFar: tone('#d9ccb5', '#bfb198', '#94866c'),
    shorts: tone('#ff8f74', '#dd6a53', '#a84836'),
    shortsFar: tone('#dd7560', '#bd5745', '#8f3b2d'),
    knot: true,
  },
  him: {
    skin: tone('#c98a5f', '#a96d45', '#7c4a2c'),
    far: tone('#a97049', '#8b5633', '#673b21'),
    hair: tone('#38292a', '#231819', '#130b0c'),
    shirt: tone('#ffd27a', '#e0a94e', '#a87a2f'),
    shirtFar: tone('#dfae5c', '#bf8d42', '#8f6828'),
    shorts: tone('#6f86d6', '#5367b4', '#394a87'),
    shortsFar: tone('#596db8', '#445594', '#31406f'),
    knot: false,
  },
} satisfies Record<string, Look>;

export const FACE = { line: '#3b2320', cheek: '#e8785f', lips: '#8c3b33' };

/** What stands around the figure. */
export const THINGS = {
  wood: tone('#e9c79d', '#c79d6d', '#8f6c44'),
  mat: tone('#8f7ee8', '#6f5fc6', '#4c3f94'),
  cloth: tone('#ffffff', '#d5dcee', '#98a4c2'),
  steel: tone('#c9d6df', '#97a9b6', '#6c7f8d'),
  band: tone('#ff6f91', '#d64a6d', '#9e2f4c'),
  ball: tone('#5fd0f7', '#36a3cc', '#23769a'),
  wall: tone('#cfe6dc', '#a9c9bb', '#7da392'),
  green: tone('#3ee6a8', '#23b683', '#0f6a4b'),
};
