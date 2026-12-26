/**
 * Everything written or painted on vehicles, in one picture. The rectangles are used twice: when the shapes are baked,
 * and when the picture is drawn. In pixels: left, top, width, height.
 */
export const WORDS_SIZE = 1024;
export const WORDS = {
  digits: [8, 8, 480, 72], state: [496, 8, 150, 72], stateYellow: [496, 88, 150, 72], digitsYellow: [8, 88, 480, 72],
  taxi: [656, 8, 176, 72], police: [656, 88, 176, 72], cab: [840, 8, 176, 72], call: [840, 88, 176, 72],
  ambulance: [8, 168, 480, 80], mirrored: [496, 168, 480, 80],
  route: [8, 256, 480, 80], routeSide: [496, 256, 240, 80], coach: [744, 256, 272, 80],
  horn: [8, 344, 480, 96], licence: [496, 344, 200, 96], permit: [704, 344, 312, 96],
  art: [8, 448, 480, 160], lotus: [496, 448, 160, 160], eye: [664, 448, 160, 160], fringe: [832, 448, 184, 60], cup: [832, 516, 92, 92],
  airline: [8, 616, 480, 110], bigCup: [496, 616, 200, 200], belts: [704, 616, 150, 60], exit: [862, 616, 150, 60], card: [704, 684, 100, 130],
  dials: [8, 736, 240, 110], screen: [256, 736, 220, 110], meter: [816, 684, 120, 60], keep: [816, 752, 196, 60],
  cloth: [8, 854, 160, 160], leather: [176, 854, 160, 160], weave: [344, 854, 160, 160], door: [512, 826, 200, 90],
} as const satisfies Record<string, readonly [number, number, number, number]>;
export type Word = keyof typeof WORDS;
/** Width of one of the ten digits in the picture, as a share of it. */
export const DIGIT = 48 / WORDS_SIZE;
