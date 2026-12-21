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
function sample(
  [title, date, duration, views, game]: readonly [string, string, number, number, string],
  id: number,
) {
  return {
    id,
    title,
    date,
    game,
    views,
    portrait:
      id < rows.length ? [0, 1, 2, 3, 8, 9, 10, 11, 12, 14, 15, 16].includes(id) : id % 3 !== 0,
    featured: id % 7 === 0,
    language: id % 4 === 1 ? 'English' : 'German',
    creator: ['stesi', 'pixelpanda', 'bamboechop', 'nighthike', 'toasty'][id % 5],
    day: new Date(date + 'T12:00:00').toLocaleDateString('en-GB', {
      month: 'short',
      year: 'numeric',
      day: 'numeric',
    }),
    seconds: duration,
    duration: duration === 60 ? '1:00' : '0:' + String(duration).padStart(2, '0'),
  }
}
export const clips = rows.map(sample)
// A separate synthetic inventory exercises pagination without changing the 35-file trial.
const titles = [
  'Just in time',
  'Ab ins Wochenende',
  'Almost a record',
  'Eine Runde noch',
  'Perfect landing',
  'Das war knapp',
  'Unexpected company',
  'Secret shortcut',
  'Wer hat das gesehen?',
  'So close!',
  'One last try',
  'Das gibt’s doch nicht',
]
const games = ['Alpine Drift', 'Lost Signal', 'Pine Valley', 'Dust Trails', 'Software Development']
const extraGames = [
  'Cloud Harbor',
  'Night Rally',
  'Starlight',
  'Lantern Lake',
  'Orbit',
  'Wildflower',
  'Sandcastle',
]
const extraCreators = [
  'foxglove',
  'joystick',
  'whiskers',
  'heyitsmo',
  'croissant',
  'lumi',
  'chillbyte',
  'nox',
]
const extraLanguages = ['French', 'Spanish', 'Portuguese', 'Italian', 'Dutch', 'Polish', 'Japanese']
export const largeLibrary = [
  ...clips,
  ...Array.from({ length: 114 }, (_, i) => {
    const date = new Date(Date.UTC(2026, 6, 1) - Math.floor(1280 * (i / 114) ** 1.5) * 86400000)
    const clip = sample(
      [
        titles[i % titles.length],
        date.toISOString().slice(0, 10),
        5 + ((i * 23) % 56),
        12 + ((i * 347) % 2137),
        i % 4 === 2
          ? extraGames[i % extraGames.length]
          : games[(i * 3 + Math.floor(i / 5)) % games.length],
      ],
      i + clips.length,
    )
    if (i % 3 === 1) clip.creator = extraCreators[i % extraCreators.length]
    if (i % 3 === 0 || i % 11 === 1) clip.language = extraLanguages[i % extraLanguages.length]
    return clip
  }),
]
export type Clip = (typeof clips)[number]

export const steps = ['library', 'review', 'download', 'check', 'missing', 'verified']
export const stages = ['Library', 'Review', 'Downloading', 'Check folder', 'Missing', 'Verified']
