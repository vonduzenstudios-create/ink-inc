import { capArt, HolidayArt, wreathArt } from '../holiday.js';
import { FESTIVE } from '../../visuals/festiveDoodles.js';

/** Snow, lights, a moon and snowmen. The settings are those of a level's `holiday`, and src/core/snowCover.js has the snow on the ground. */
export const christmas = {
  sky: { low: 0xced4f8, high: 0x7c8ece, stars: 0xfffae5 },
  doodles: FESTIVE,
  door({ width, height, locked, settings }) {
    const wreath = locked ? null : wreathArt();
    wreath?.position.set(width / 2, height * 0.7, 0.05);
    return { leaf: wreath, frame: settings.indoors ? null : capArt(-width / 2 - 0.12, width / 2 + 0.12, height + 0.05) };
  },
  scene(settings) {
    const art = new HolidayArt(settings);
    return { group: art.group, render: (dt) => art.render(dt) };
  },
};
