/** Every iPhone and iPad screen, as width, height and pixels to a point. An iPhone shows a launch image only if there is one of exactly its size. */
const SCREENS: [number, number, number][] = [
  [320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [428, 926, 3], [393, 852, 3], [430, 932, 3], [402, 874, 3], [420, 912, 3], [440, 956, 3],
  [744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2],
];
/** The launch images: one each, and a second on its side for the iPads, since an iPhone always starts upright. */
export const LAUNCH = SCREENS.flatMap(([w, h, dots]) => (w < 700 ? ['portrait'] : ['portrait', 'landscape']).map((way) => {
  const width = way === 'portrait' ? w : h, height = way === 'portrait' ? h : w;
  return { width, height, dots, file: `/launch/${width * dots}x${height * dots}.png`, media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dots}) and (orientation: ${way})` };
}));
