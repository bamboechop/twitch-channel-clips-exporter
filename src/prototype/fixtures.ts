// Simulated channel data. Titles and format counts follow the 23-clip trial.
const rows = [
  ['rot vor freude', '2026-07-04', 12, 432, 'Alpine Drift'],
  ['Ich hab dich auch lieb …', '2026-06-22', 5, 328, 'Lost Signal'],
  ['Das Beste kommt zum Schluss ❤️', '2026-04-17', 12, 1285, 'Pine Valley'],
  ['Wie SUVs gemacht werden', '2026-03-08', 10, 271, 'Alpine Drift'],
  [
    'Guenther quackt durch die Welt 🦆 | !plan !discord !extension',
    '2026-02-21',
    30,
    124,
    'Pine Valley',
  ],
  ['Quack Quack QUACK! | !plan !discord !extension', '2026-01-17', 30, 881, 'Pine Valley'],
  ['Quack Quack QUACK! | !plan !discord !extension', '2026-01-17', 30, 74, 'Pine Valley'],
  ['Quack Quack QUACK! | !plan !discord !extension', '2026-01-17', 30, 53, 'Pine Valley'],
  ['Ein Flip der Extra-Klasse!', '2025-06-12', 19, 1714, 'Alpine Drift'],
  ['Mando du Ferkel!', '2025-05-09', 20, 398, 'Lost Signal'],
  ['Lecker Essi für Valefar', '2025-05-02', 60, 211, 'Pine Valley'],
  ['Huiii ^^', '2025-04-14', 8, 92, 'Alpine Drift'],
  ['Flymode activated', '2025-04-14', 19, 115, 'Alpine Drift'],
  [
    'Wir gehen tiefer in den Westen! | !discord !dashboard !mordor',
    '2025-03-18',
    30,
    69,
    'Dust Trails',
  ],
  ['Über 10000 Metallscherben? Braucht niemand, pffft', '2025-01-02', 51, 472, 'Lost Signal'],
  ['Oh doch :D', '2024-12-29', 20, 83, 'Lost Signal'],
  ['Korrekte Vorhersage', '2024-12-28', 49, 837, 'Dust Trails'],
  ['Ich hab gehört mit Robotern spielt es sich super', '2024-12-28', 30, 416, 'Lost Signal'],
  ['Eingeschlafen? - Ne Hole in One', '2024-03-29', 20, 119, 'Pine Valley'],
  ['shoot', '2024-03-29', 19, 204, 'Dust Trails'],
  [
    'Er wollte nicht schlafen gehen ;_; Unerwarteter Jumpscare.',
    '2024-02-23',
    49,
    122,
    'Lost Signal',
  ],
  ['Fliegende Autos gibt’s wirklich, ich schwör!', '2023-02-20', 57, 547, 'Alpine Drift'],
  ['Advent of Vue - Day 17', '2022-12-23', 30, 171, 'Software Development'],
] as const
export const clips = rows.map(([title, date, duration, views, game], id) => ({
  id,
  title,
  date,
  game,
  views,
  portrait: [0, 1, 2, 3, 8, 9, 10, 11, 12, 14, 15, 16].includes(id),
  creator: ['stesi', 'pixelpanda', 'bamboechop', 'nighthike', 'toasty'][id % 5],
  day: new Date(date + 'T12:00:00').toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
    day: 'numeric',
  }),
  duration: duration === 60 ? '1:00' : '0:' + String(duration).padStart(2, '0'),
}))
export type Clip = (typeof clips)[number]

export const layouts = ['Simple', 'Sample', 'Valley']
export const steps = ['library', 'review', 'download', 'check', 'missing', 'verified']
export const stages = ['Library', 'Review', 'Downloading', 'Check folder', 'Missing', 'Verified']
