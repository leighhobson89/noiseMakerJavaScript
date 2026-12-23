// Shared flat-color sticker artwork. Optionally write Android VectorDrawables to a supplied res directory.
const fs = require('node:fs');
const path = require('node:path');
const ink = '#241b16';
const blue = '#1689ed', orange = '#ff7025', yellow = '#ffcb25', grey = '#70879a', cream = '#fff0cc';
const art = {
  hammer: [
    ['M17 53 L37 25 L45 30 L26 59 Q22 63 17 57 Z', blue],
    ['M19 51 L26 56 L23 60 Q20 62 16 57 Z', orange],
    ['M23 20 L35 8 L45 10 L57 20 L50 29 L42 23 L34 33 Z', grey],
    ['M23 20 L30 15 L40 24 L34 33 Z', orange]
  ],
  drill: [
    ['M43 18 L57 18 L61 22 L57 26 L43 26 Z', grey],
    ['M12 13 Q12 9 18 9 L38 9 Q46 10 48 18 L48 28 Q45 34 38 34 L30 34 L26 53 L15 53 L18 32 Q9 30 9 23 Z', orange],
    ['M17 17 L34 17 M17 23 L30 23', 'none'],
    ['M14 50 L28 50 L30 57 L11 57 Z', blue]
  ],
  vibratingDrill: [
    ['M42 17 L57 17 L60 21 L57 25 L42 25 Z', grey],
    ['M12 13 Q12 9 18 9 L37 9 Q45 10 47 18 L47 27 Q44 33 38 33 L30 33 L26 51 L15 51 L18 31 Q9 29 9 22 Z', orange],
    ['M17 17 L33 17 M17 23 L29 23', 'none'],
    ['M13 49 L28 49 L30 56 L11 56 Z', blue],
    ['M5 12 L2 17 M5 26 L2 31 M55 33 L61 30', 'none']
  ],
  orbitalSander: [
    ['M8 43 Q8 37 15 36 L50 36 Q58 38 59 44 L59 51 Q57 56 34 57 Q12 56 7 51 Z', grey],
    ['M11 40 Q12 30 22 25 L43 24 Q53 28 55 40 Q36 46 11 40 Z', orange],
    ['M21 26 L22 18 Q24 13 30 13 L42 13 Q49 15 49 22 L47 27 Z', blue],
    ['M13 48 Q33 53 54 47', 'none']
  ],
  yappyDog: [
    ['M17 17 Q8 11 6 22 L4 39 Q5 44 13 41 L21 28 Z', orange],
    ['M47 17 Q56 11 58 22 L60 39 Q59 44 51 41 L43 28 Z', orange],
    ['M13 29 Q13 12 32 11 Q52 12 51 31 L51 42 Q47 55 32 57 Q16 55 12 42 Z', yellow],
    ['M20 27 Q25 20 29 28 M36 28 Q41 20 46 27', 'none'],
    ['M23 40 Q32 34 42 40 Q41 51 32 52 Q24 51 23 40 Z', cream],
    ['M27 36 Q32 33 37 36 Q36 41 32 42 Q28 40 27 36 Z', ink]
  ]
};
const web = path.join(__dirname, '..', 'resources', 'images', 'cartoon');
fs.mkdirSync(web, { recursive: true });
const android = process.argv[2];
if (android) fs.mkdirSync(android, { recursive: true });
for (const [name, paths] of Object.entries(art)) {
  const svg = paths.map(([d, fill]) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="2.7" stroke-linejoin="round" stroke-linecap="round"/>`).join('\n');
  fs.writeFileSync(path.join(web, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${svg}</svg>\n`);
  if (android) {
    const vector = paths.map(([d, fill]) => `    <path android:pathData="${d}" android:fillColor="${fill === 'none' ? '#00000000' : fill}" android:strokeColor="${ink}" android:strokeWidth="2.7" android:strokeLineJoin="round" android:strokeLineCap="round" />`).join('\n');
    fs.writeFileSync(path.join(android, 'cartoon_' + name.toLowerCase() + '.xml'),
      `<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="64dp" android:height="64dp" android:viewportWidth="64" android:viewportHeight="64">\n${vector}\n</vector>\n`);
  }
}
