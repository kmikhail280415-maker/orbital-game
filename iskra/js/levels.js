// Fourteen sectors: look, story and choreography.  Wave entries: [seconds, method, ...args] — see Game.* spawners.
export const SECTORS = [
  {
    id: 'orbit', sky: 'sky1', lv: 0, life: ['meteor', 'fleet'], name: 'Сапфировая орбита', sub: 'Сектор первый', blurb: 'Последняя живая колыбель. Отсюда начинается путь.', music: 1, accent: '#7fc4ff',
    gain: .62, stars: 1, sun: [-.60, .30, -.74], sunCol: '#ffeeda', sunPow: 3.6, rim: '#5aa6ff', rimDir: [1, -.6, -.4], rimPow: 1.6, warp: ['#6fb6ff', '#e07bff'],
    bodies: [
      { type: 'terra', r: 1000, from: [900, -1130, -1950], to: [640, -1130, -1330], atm: '#4d9dff', tilt: [.35, -.3], rot: 2.2, spin: .006 },
      { type: 'moon', r: 150, from: [1500, 860, -1900], to: [1650, 980, -1500], tint: '#d8dbe6', tilt: [0, 0], rot: 1, spin: .002, order: -5 },
    ],
    grade: { tint: '#fbfcff', sh: '#7a7f8e', hi: '#837f7a' }, rock: '#b9b4b4', rockRim: '#4a86d8', field: [.55, 1.0], ice: 0, deco: 34, clouds: null, foe: '#ff3b3b',
    intro: ['Я Лира, голос маяка. Звёзды гаснут одна за другой, и у нас осталась последняя искра.', 'Её нужно донести до чёрной дыры в центре галактики. Веди корабль, а я буду рядом.'],
    hint: true, bossLine: 'Страж у врат! Целься в глаз, когда он светится.', win: 'Врата открыты. Держись, прыгаем!',
    waves: [
      [2, 'gems', 'line', { n: 8, y: 0 }], [6, 'squad', 'drone', 5, 'sine'], [9, 'gems', 'wave', { n: 12 }], [13, 'ring', -5, 2], [15.5, 'ring', 4, -1], [18, 'ring', 0, 3], [20, 'squad', 'drone', 6, 'vee'],
      [23, 'say', 'Кристаллы питают двигатели. Собирай их: в ангаре пригодятся.'], [25, 'gems', 'helix', { n: 18 }], [29, 'squad', 'drone', 6, 'spiral'], [33, 'power', 'laser'], [36, 'squad', 'fighter', 2, 'pair'], [38, 'say', 'Перехватчики за кормой! Бочка отражает выстрелы.'],
      [46, 'gems', 'arc', { n: 12 }], [48, 'squad', 'drone', 8, 'cross'], [54, 'squad', 'fighter', 3, 'pair'], [60, 'power', 'shield'], [62, 'gems', 'helix', { n: 18 }], [66, 'squad', 'drone', 8, 'sine'], [70, 'squad', 'gunship', 1, 'hold'], [80, 'gems', 'wave', { n: 12 }]],
    end: 88, boss: ['sentinel', 1]
  },
  {
    id: 'ocean', sky: 'sky6', lv: .5, world: 'sea', haze: '#d08a78', track: 'sea', life: ['meteor'], name: 'Океан Теи', sub: 'Сектор второй', blurb: 'Планета без берегов. Закат здесь длится тысячу лет.', music: 1, accent: '#ffc08a',
    gain: 1, envBoost: 1.5, stars: 0, sun: [-.34, .115, -.94], sunCol: '#ffc27a', sunPow: 3.4, sunSize: 1300, sunGlow: .55, rim: '#7f8dff', rimDir: [1, .5, .4], rimPow: 1.3, warp: ['#ffb27a', '#8f9bff'], bodies: [],
    grade: { tint: '#fffaf4', sh: '#777a8c', hi: '#898073' }, rock: '#b09a90', rockRim: '#ffb080', field: [0, 0], ice: 0, deco: 0, clouds: { a: '#8f7fb8', b: '#ffb487', k: .34, gap: 40, n: .5 }, foe: '#ff5a3a',
    intro: ['Океан Теи. Держись у самой воды, радары Поглотителей там слепнут.', 'Говорят, в глубине кто-то живёт. Кто-то очень старый и очень голодный.'], bossLine: 'Под нами движение… Огромное! Это Левиафан!', win: 'Он ушёл на дно. Набирай высоту!',
    waves: [
      [0, 'stack', -13, 1.5], [1, 'gems', 'wave', { n: 12, y: -4 }], [2, 'stack', 9, 1.3], [5, 'arch', 0], [6, 'squad', 'drone', 6, 'vee'], [9, 'stack', -6, 1.6], [11, 'stack', 12, 1.5], [12, 'gems', 'arc', { n: 14 }], [14, 'arch', -4], [15, 'squad', 'manta', 1], [19, 'say', 'Арки прочнее, чем кажутся. Пролети внутри, это даёт разгон.'], [21, 'stack', 2, 1.4], [24, 'stack', -10, 1.7], [25, 'squad', 'drone', 8, 'wall'], [28, 'arch', 4], [30, 'power', 'laser'],
      [33, 'squad', 'fighter', 3, 'pair'], [35, 'stack', -4, 1.5], [37, 'stack', 8, 1.6], [40, 'gems', 'helix', { n: 18 }], [43, 'squad', 'manta', 2], [48, 'arch', 0], [51, 'arch', -5], [54, 'arch', 5], [56, 'squad', 'drone', 10, 'spiral'], [59, 'stack', 0, 1.8], [62, 'power', 'shield'], [64, 'squad', 'gunship', 1, 'hold'], [69, 'stack', -9, 1.4], [70, 'stack', 9, 1.4], [73, 'gems', 'wave', { n: 14 }], [75, 'squad', 'manta', 2], [80, 'arch', 0], [83, 'gems', 'arc', { n: 14 }]],
    end: 90, boss: ['levi', 1]
  },
  {
    id: 'rings', sky: 'sky2', lv: 1, life: ['meteor', 'fleet'], name: 'Кольца Гелиоры', sub: 'Сектор третий', blurb: 'Ледяной океан из миллиарда осколков.', music: .944, accent: '#ffcf8a',
    gain: .5, stars: 1, sun: [-.86, .42, -.05], sunCol: '#ffe2b4', sunPow: 3.9, rim: '#7ad7ff', rimDir: [1, -.2, -.5], rimPow: 1.3, warp: ['#ffc46b', '#63d6ff'],
    bodies: [
      { type: 'giant', r: 760, from: [900, 330, -2300], to: [700, 300, -1720], atm: '#ffb56b', tilt: [.17, -.16], rot: 0, spin: .008, ring: [1.32, 3.6], amb: .006 },
      { type: 'moon', r: 60, from: [-420, 300, -1700], to: [-520, 330, -1600], tint: '#cfe4ff', order: 6, tilt: [0, 0], rot: 3, spin: .002 },
    ],
    grade: { tint: '#fffaf2' }, rock: '#c8b6a0', rockRim: '#8fd0ff', field: [1.7, 2.5], ice: .8, deco: 78, clouds: null, foe: '#ff5530',
    intro: ['Кольца Гелиоры. Красиво, правда? Каждый осколок здесь размером с дом.'], bossLine: 'Крейсер Поглотителей! Береги щит, у него главный калибр.', win: 'Он распадается! Путь свободен.',
    waves: [
      [2, 'gems', 'wave', { n: 12 }], [5, 'squad', 'drone', 8, 'spiral'], [10, 'ring', 5, 3], [12, 'ring', -5, -1], [14, 'ring', 0, 2], [15, 'squad', 'fighter', 2, 'pair'], [21, 'gems', 'helix', { n: 20 }], [24, 'mines', 7], [27, 'squad', 'drone', 9, 'wall'],
      [31, 'power', 'laser'], [34, 'squad', 'gunship', 1, 'hold'], [37, 'squad', 'drone', 6, 'sine'], [45, 'gems', 'arc', { n: 14 }], [47, 'squad', 'fighter', 4, 'pair'], [50, 'say', 'Сквозь кольца идёт целая эскадра. Захвати цели и пускай ракеты!'], [56, 'mines', 9], [59, 'power', 'shield'],
      [62, 'squad', 'drone', 10, 'cross'], [68, 'gems', 'helix', { n: 20 }], [71, 'squad', 'gunship', 2, 'hold'], [82, 'squad', 'lancer', 2], [85, 'gems', 'wave', { n: 12 }]],
    end: 92, boss: ['dread', 1]
  },
  {
    id: 'cloud', sky: 'sky12', lv: 1.2, world: 'cloud', haze: '#c3cfea', hazeD: 640, track: 'cloud', life: [], name: 'Облачное море', sub: 'Сектор четвёртый', blurb: 'Острова плывут по облакам, и никто не помнит, кто их отвязал.', music: 1, accent: '#ffe08a', dust: '#cdd6f2',
    gain: .80, envBoost: 1.5, stars: 0, sun: [-.44, .40, -.80], sunCol: '#ffe2b4', sunPow: 3.5, sunSize: 1100, sunGlow: .35, rim: '#bcd6ff', rimDir: [1, .4, .3], rimPow: 1.2, warp: ['#fff0c0', '#8fc4ff'], bodies: [],
    grade: { tint: '#fff8ee', sh: '#6a7894', hi: '#8c8272' }, rock: '#b8ac9c', rockRim: '#ffe6b0', field: [0, 0], ice: 0, deco: 0, clouds: null, foe: '#ff2f5a',
    intro: ['Дыши. Здесь настоящий воздух, и днём здесь правда день.', 'Летай сквозь каменные кольца, а острова огибай. Они мягкие только на вид.'], bossLine: 'Темнеет… Это не туча. У неё есть глаза!', win: 'Гроза ушла. Смотри, снова солнце!',
    waves: [
      [0, 'stack', -10, 1.2], [1, 'gems', 'wave', { n: 14 }], [3, 'arch', 0], [5, 'squad', 'drone', 7, 'vee'], [7, 'stack', 8, 1.3], [10, 'gems', 'arc', { n: 14 }], [12, 'arch', -5], [14, 'stack', 11, 1.4], [15, 'squad', 'manta', 2], [18, 'stack', -4, 1.2], [21, 'say', 'Киты и сюда добрались. Им нравится нырять в облака.'], [22, 'arch', 4], [24, 'squad', 'drone', 9, 'spiral'], [27, 'stack', -11, 1.5], [29, 'power', 'laser'], [31, 'squad', 'fighter', 3, 'pair'], [34, 'stack', 3, 1.2],
      [37, 'gems', 'helix', { n: 18 }], [40, 'arch', 0], [43, 'arch', -6], [46, 'arch', 6], [48, 'squad', 'wasp', 3], [52, 'stack', -7, 1.4], [54, 'stack', 9, 1.3], [56, 'squad', 'drone', 10, 'wall'], [60, 'power', 'shield'], [62, 'stack', 0, 1.3], [64, 'squad', 'gunship', 1, 'hold'], [70, 'arch', 3], [72, 'gems', 'wave', { n: 16 }], [75, 'squad', 'fighter', 4, 'pair'], [80, 'stack', -9, 1.3], [82, 'arch', 0], [85, 'gems', 'arc', { n: 14 }]],
    end: 90, boss: ['dragon', 1]
  },
  {
    id: 'city', sky: 'sky9', lv: 1.4, world: 'city', haze: '#1a1030', hazeD: 470, track: 'city', life: [], name: 'Неон', sub: 'Сектор пятый', blurb: 'Затопленный город, который забыли выключить.', music: 1, accent: '#ff6fc0',
    gain: .8, envBoost: 2.6, stars: .5, sun: [.30, .40, -.86], sunVis: false, sunCol: '#a9b8ff', sunPow: 2.0, rim: '#ff4fa8', rimDir: [-1, .15, .3], rimPow: 1.5, warp: ['#ff5fb0', '#4fd8ff'], bodies: [],
    grade: { tint: '#fdfaff', sh: '#77789a', hi: '#8a7d84' }, rock: '#6f6a80', rockRim: '#ff5fb0', field: [0, 0], ice: 0, deco: 0, clouds: null, foe: '#ff4468', wet: .40,
    intro: ['Неон. Восемь миллионов окон, и ни одного человека. Все ушли, а свет остался.', 'Держись канала между башнями. И смотри вверх, мосты здесь низкие.'], bossLine: 'Что-то идёт по воде. У него восемь ног!', win: 'Тишина. Знаешь, в одном окне только что зажгли лампу.',
    waves: [
      [1, 'gems', 'wave', { n: 14, y: -3 }], [4, 'squad', 'drone', 7, 'sine'], [8, 'girder', { n: 1, a: 0, off: 3 }], [11, 'girder', { n: 1, a: 0, off: -4 }], [12, 'gems', 'arc', { n: 14 }], [15, 'squad', 'wasp', 3], [21, 'say', 'Видишь кита? Это реклама зоопарка. Её крутят уже сто лет.'], [22, 'girder', { n: 2, a: .10, off: 1, gap: 70, step: -.2 }], [26, 'squad', 'fighter', 3, 'pair'], [30, 'power', 'laser'], [32, 'gems', 'helix', { n: 18 }],
      [35, 'girder', { n: 1, a: 0, off: 0 }], [37, 'squad', 'wasp', 4], [43, 'girder', { n: 3, a: 0, off: -3, gap: 64, step: .12 }], [46, 'squad', 'drone', 10, 'wall'], [51, 'squad', 'gunship', 1, 'hold'], [57, 'girder', { n: 1, a: .22, off: 2 }], [59, 'power', 'shield'], [61, 'squad', 'wasp', 5], [67, 'gems', 'wave', { n: 16 }], [70, 'girder', { n: 2, a: -.15, off: -1, gap: 60, step: .3 }], [73, 'squad', 'lancer', 2], [80, 'squad', 'drone', 9, 'cross'], [85, 'gems', 'arc', { n: 14 }]],
    end: 92, boss: ['spider', 1]
  },
  {
    id: 'nebula', sky: 'sky3', lv: 2, life: ['fleet'], name: 'Колыбель звёзд', sub: 'Сектор шестой', blurb: 'Туманность, где рождаются солнца. И где прячутся охотники.', music: 1.06, accent: '#6ff0e0',
    gain: .82, stars: .55, sun: [.18, .26, -.95], sunCol: '#ffe9e0', sunPow: 3.1, sunSize: 1100, sunGlow: 1.7, rim: '#3fe6d8', rimDir: [-1, .1, -.5], rimPow: 2.2, warp: ['#3fe0d4', '#ff5fa0'],
    bodies: [{ disc: 1, r: 1050, from: [-880, 480, -2700], to: [-1150, 560, -2300], tilt: [.62, 0, .42], c1: '#ffe2b0', c2: '#ff8a4a', c3: '#e05fb0' }],
    grade: { tint: '#ffffff', sh: '#6f8289', hi: '#887c80' }, rock: '#8d7c92', rockRim: '#ff6fb0', field: [.7, 1.2], ice: .1, deco: 26, clouds: { a: '#2fb3b8', b: '#f0569c', k: .72, gap: 24 }, storm: true, foe: '#ff4fa0',
    intro: ['Здесь рождаются звёзды. Если донесём искру, эта туманность снова загорится.', 'Датчики слепнут. Смотри в оба.'], bossLine: 'Он ждал нас в тумане. Теперь у него три кольца!', win: 'Туман расступается. Вперёд!',
    waves: [
      [2, 'gems', 'helix', { n: 18 }], [5, 'squad', 'fighter', 3, 'pair'], [11, 'squad', 'drone', 10, 'spiral'], [16, 'mines', 10], [19, 'ring', -6, 0], [21, 'ring', 0, 4], [23, 'ring', 6, 0], [24, 'power', 'laser'], [27, 'squad', 'gunship', 2, 'hold'], [31, 'squad', 'drone', 8, 'vee'],
      [38, 'say', 'Молнии бьют рядом. Держись подальше от светящихся коридоров!'], [40, 'hazard', 3], [44, 'gems', 'arc', { n: 14 }], [46, 'hazard', 4], [50, 'squad', 'fighter', 4, 'pair'], [57, 'power', 'shield'], [58, 'squad', 'drone', 12, 'cross'], [63, 'hazard', 5], [66, 'gems', 'helix', { n: 20 }], [70, 'squad', 'gunship', 2, 'hold'], [74, 'squad', 'manta', 2], [84, 'gems', 'wave', { n: 14 }]],
    end: 92, boss: ['sentinel', 2]
  },
  {
    id: 'forest', sky: 'sky13', lv: 2.15, world: 'forest', calm: true, haze: '#06282c', hazeD: 330, track: 'forest', life: [], name: 'Светящийся лес', sub: 'Сектор седьмой', blurb: 'Деревья здесь старше звёзд и помнят их все.', music: 1, accent: '#4dffcf', dust: '#5affd8',
    gain: .95, envBoost: 2.6, stars: .4, sun: [.26, .40, -.88], sunVis: false, sunCol: '#b8ffe6', sunPow: 1.7, rim: '#4a8cff', rimDir: [-1, .3, .3], rimPow: 1.8, warp: ['#4dffcf', '#a066ff'], bodies: [],
    grade: { tint: '#fafffd', sh: '#6f8389', hi: '#84867e' }, rock: '#5f7a74', rockRim: '#4dffcf', field: [0, 0], ice: 0, deco: 0, clouds: null, foe: '#ff5a86',
    intro: ['Выключи прожектор. Видишь? Лес светится сам.', 'Грибы ростом с дом, а корни уходят в чёрную воду. Не задень стволы.'], bossLine: 'Все огни погасли разом. Что-то расправляет крылья…', win: 'Она рассыпалась светом. Лес снова дышит.',
    waves: [
      [1, 'gems', 'wave', { n: 14, y: -3 }], [2, 'stack', -9, 1.2], [5, 'squad', 'jelly', 4], [7, 'stack', 8, 1.3], [11, 'girder', { n: 1, a: .08, off: 3 }], [13, 'gems', 'arc', { n: 14 }], [15, 'squad', 'wasp', 4], [19, 'stack', -4, 1.1], [21, 'stack', 11, 1.3], [23, 'say', 'Споры безвредны. Лес просто знакомится с тобой.'], [25, 'girder', { n: 2, a: -.12, off: -2, gap: 74, step: .24 }], [28, 'squad', 'drone', 10, 'spiral'], [32, 'power', 'laser'], [34, 'stack', -11, 1.4], [36, 'stack', 2, 1.1],
      [38, 'gems', 'helix', { n: 18 }], [41, 'squad', 'manta', 3], [46, 'girder', { n: 1, a: 0, off: 0 }], [49, 'squad', 'jelly', 6], [53, 'stack', 6, 1.2], [55, 'stack', -8, 1.2], [58, 'power', 'shield'], [60, 'squad', 'fighter', 4, 'pair'], [66, 'girder', { n: 3, a: .1, off: 4, gap: 66, step: -.15 }], [69, 'gems', 'wave', { n: 16 }], [72, 'squad', 'lancer', 2], [77, 'stack', 0, 1.3], [79, 'squad', 'wasp', 5], [85, 'gems', 'arc', { n: 16 }]],
    end: 91, boss: ['moth', 2]
  },
  {
    id: 'whales', sky: 'sky8', lv: 2.3, world: 'whales', haze: '#0c3a3c', track: 'whale', bossTrack: 'boss', life: [], name: 'Песня китов', sub: 'Сектор восьмой', blurb: 'Они плывут между звёзд дольше, чем светят звёзды.', music: 1, accent: '#6fffe0',
    gain: .78, stars: .8, sun: [.30, .30, -.90], sunCol: '#d6fff4', sunPow: 2.7, sunSize: 900, sunGlow: .5, rim: '#58ffd8', rimDir: [-1, .2, -.4], rimPow: 2.0, warp: ['#54ffd8', '#a06bff'], bodies: [],
    grade: { tint: '#fbfffd', sh: '#727f88', hi: '#84867c' }, rock: '#6f8a8c', rockRim: '#5affd0', field: [.35, .7], ice: .5, deco: 14, clouds: { a: '#0c6a5c', b: '#5a2f9a', k: .5, gap: 34, n: .7 }, foe: '#ff5fd0',
    intro: ['Тише. Слышишь? Это они поют.', 'Киты не тронут нас. А вот те, кто охотится на китов, тронут.'], bossLine: 'Песня оборвалась. Это Королева медуз, она глотает их голоса!', win: 'Слушай… Они снова поют. Для тебя.',
    waves: [
      [1, 'gems', 'helix', { n: 18 }], [4, 'hero', -1], [6, 'squad', 'jelly', 4], [13, 'gems', 'wave', { n: 14 }], [15, 'squad', 'manta', 2], [22, 'ring', -6, 2], [24, 'ring', 0, -3], [26, 'ring', 6, 2], [27, 'squad', 'jelly', 6], [30, 'power', 'laser'], [33, 'say', 'Мать стаи рядом. Не бойся, она просто любопытная.'], [34, 'hero', 1], [38, 'squad', 'drone', 10, 'spiral'], [43, 'squad', 'lancer', 2], [46, 'gems', 'arc', { n: 16 }],
      [52, 'squad', 'manta', 3], [58, 'power', 'shield'], [60, 'squad', 'jelly', 7], [64, 'hero', -1], [67, 'squad', 'fighter', 4, 'pair'], [73, 'gems', 'helix', { n: 20 }], [76, 'squad', 'lancer', 2], [80, 'squad', 'jelly', 5], [86, 'gems', 'wave', { n: 14 }]],
    end: 92, boss: ['medusa', 2]
  },
  {
    id: 'ice', sky: 'sky10', lv: 2.5, world: 'ice', haze: '#0d2434', hazeD: 520, track: 'ice', life: ['meteor'], name: 'Хрустальный каньон', sub: 'Сектор девятый', blurb: 'Ночь длиной в полгода и небо, которое умеет танцевать.', music: 1, accent: '#8fe6ff',
    gain: .9, envBoost: 2.4, stars: .8, sun: [-.42, .34, -.84], sunVis: false, sunCol: '#d4e8ff', sunPow: 2.9, rim: '#7fe8d8', rimDir: [.6, 1, .2], rimPow: .75, warp: ['#8fe6ff', '#6fffb8'], bodies: [],
    grade: { tint: '#f8fdff', sh: '#6f8090', hi: '#7f8586' }, rock: '#a8c4d4', rockRim: '#8fe6ff', field: [0, 0], ice: 1, deco: 0, clouds: null, foe: '#ff5a48', frost: .30,
    intro: ['Осторожно, на стёклах лёд. Минус сто девяносто за бортом.', 'Кристаллы растут прямо из озера. Красивые и очень твёрдые.'], bossLine: 'Гнездо! Он был вморожен в лёд… и он проснулся!', win: 'Пепел падает снегом. Наверное, через сто лет он вылупится снова.',
    waves: [
      [0, 'stack', -10, 1.0], [1, 'gems', 'wave', { n: 14 }], [3, 'stack', 8, 1.1], [5, 'squad', 'drone', 8, 'vee'], [8, 'stack', -3, 1.0], [10, 'arch', 0, 1.6], [12, 'stack', 11, 1.2], [14, 'squad', 'fighter', 3, 'pair'], [18, 'stack', -8, 1.2], [20, 'stack', 2, 1.0], [22, 'say', 'Сияние поёт на низких частотах. Прибавь громкость.'], [23, 'gems', 'helix', { n: 18 }], [26, 'squad', 'wasp', 4], [30, 'arch', -3, 1.6], [32, 'power', 'laser'], [34, 'stack', -11, 1.1], [35, 'stack', 6, 1.2], [37, 'stack', -2, .9],
      [39, 'squad', 'manta', 2], [44, 'stack', 9, 1.2], [46, 'stack', -6, 1.2], [48, 'squad', 'drone', 11, 'spiral'], [53, 'arch', 3, 1.6], [55, 'squad', 'lancer', 2], [58, 'stack', 0, 1.2], [60, 'power', 'shield'], [62, 'gems', 'arc', { n: 16 }], [64, 'stack', -12, 1.3], [65, 'stack', 12, 1.3], [67, 'squad', 'gunship', 2, 'hold'], [72, 'stack', -5, 1.0], [74, 'stack', 5, 1.0], [76, 'arch', 0, 1.6], [78, 'squad', 'wasp', 5], [84, 'gems', 'wave', { n: 16 }]],
    end: 92, boss: ['phoenix', 2]
  },
  {
    id: 'sand', sky: 'sky14', lv: 2.6, world: 'sand', haze: '#c4764e', hazeD: 620, track: 'sand', life: ['meteor'], name: 'Пески времени', sub: 'Сектор десятый', blurb: 'Два солнца садятся уже тысячу лет и никак не сядут.', music: 1, accent: '#ffb46a', dust: '#d8935e',
    gain: .9, envBoost: 1.6, stars: .25, sun: [-.30, .16, -.94], sunVis: false, sunCol: '#ffbe84', sunPow: 3.3, rim: '#a06bff', rimDir: [1, .4, .5], rimPow: 1.5, warp: ['#ffb46a', '#a06bff'], bodies: [],
    grade: { tint: '#fffaf5', sh: '#7a7688', hi: '#8a8072' }, rock: '#a87858', rockRim: '#ffb070', field: [0, 0], ice: 0, deco: 0, clouds: null, foe: '#3fd8ff',
    intro: ['Обелиски ставили по одному на каждую погасшую звезду. Я сбилась со счёта.', 'Врата ещё работают. Пролети сквозь них, и песок понесёт тебя сам.'], bossLine: 'Земля дрожит. Эта статуя только что моргнула!', win: 'Он снова стал камнем. И улыбается, посмотри.',
    waves: [
      [0, 'stack', -10, 1.2], [1, 'gems', 'wave', { n: 14, y: -3 }], [3, 'stack', 9, 1.3], [5, 'squad', 'drone', 9, 'vee'], [8, 'arch', 0], [10, 'stack', -5, 1.2], [12, 'stack', 12, 1.4], [14, 'squad', 'wasp', 4], [19, 'arch', -3], [21, 'stack', 3, 1.2], [23, 'say', 'Эти лица из песка смотрят нам вслед. Или мне кажется?'], [24, 'gems', 'helix', { n: 18 }], [27, 'squad', 'lancer', 2], [31, 'power', 'laser'], [33, 'stack', -12, 1.4], [34, 'stack', -2, 1.1], [35, 'stack', 8, 1.3], [38, 'squad', 'fighter', 4, 'pair'],
      [43, 'arch', 4], [46, 'mines', 10], [49, 'stack', -7, 1.3], [51, 'squad', 'drone', 12, 'wall'], [55, 'arch', 0], [57, 'power', 'shield'], [59, 'squad', 'gunship', 2, 'hold'], [64, 'stack', 0, 1.4], [66, 'stack', -10, 1.2], [68, 'stack', 10, 1.2], [70, 'gems', 'arc', { n: 16 }], [73, 'squad', 'manta', 3], [78, 'arch', -4], [81, 'squad', 'wasp', 6], [86, 'gems', 'wave', { n: 16 }]],
    end: 92, boss: ['colossus', 2]
  },
  {
    id: 'forge', sky: 'sky7', lv: 2.7, world: 'forge', haze: '#2a1009', track: 'forge', bossTrack: 'boss', life: ['fleet'], name: 'Кузница титанов', sub: 'Сектор одиннадцатый', blurb: 'Машина размером с луну. Внутри неё куют оружие.', music: 1, accent: '#ffb066',
    gain: .8, envBoost: 3.2, stars: .8, sun: [-.30, .55, -.78], sunVis: false, sunCol: '#ffd2a4', sunPow: 2.3, rim: '#5aa0ff', rimDir: [1, -.5, -.3], rimPow: 1.5, warp: ['#ffa04a', '#5aa0ff'], bodies: [],
    grade: { tint: '#fffaf5', sh: '#747d8a', hi: '#8c8070' }, rock: '#8a7a70', rockRim: '#ff8a3a', field: [0, 0], ice: 0, deco: 0, clouds: null, foe: '#ff4a2a',
    intro: ['Вход прямо по курсу. Внутри тесно, зато нас не ждут.', 'Балки движутся. Смотри, куда они повернут, и ныряй.'], bossLine: 'Это сердце Кузни. Сорви с него броню!', win: 'Реактор падает! Уходим, быстро, быстро!',
    waves: [
      [2, 'gems', 'wave', { n: 12 }], [5, 'squad', 'drone', 8, 'vee'], [10, 'girder', { n: 1, a: 0, off: -3 }], [13, 'girder', { n: 2, a: 1.57, off: 4, gap: 60 }], [17, 'gems', 'helix', { n: 16 }], [19, 'girder', { n: 3, a: .4, w: .5, step: .8, gap: 56 }], [24, 'squad', 'lancer', 2], [27, 'power', 'laser'], [30, 'girder', { n: 2, a: 0, off: 4, step: 1.57, gap: 60 }], [33, 'squad', 'fighter', 4, 'pair'], [40, 'girder', { n: 5, a: 0, step: .52, w: .35, gap: 44 }], [44, 'gems', 'arc', { n: 14 }],
      [47, 'squad', 'gunship', 2, 'hold'], [54, 'girder', { n: 3, a: .8, w: -.7, step: 1.1, gap: 50 }], [57, 'hazard', 4], [60, 'power', 'shield'], [62, 'squad', 'drone', 12, 'cross'], [67, 'girder', { n: 6, a: 0, step: .4, gap: 40 }], [71, 'gems', 'helix', { n: 20 }], [74, 'squad', 'lancer', 3], [80, 'girder', { n: 4, a: 1.2, w: .8, step: .9, gap: 48 }], [83, 'hazard', 5], [86, 'gems', 'wave', { n: 12 }]],
    end: 92, boss: ['core', 2]
  },
  {
    id: 'giant', sky: 'sky4', lv: 3.2, life: ['fleet', 'meteor'], name: 'Сердце красного гиганта', sub: 'Сектор двенадцатый', blurb: 'Умирающая звезда рвёт свои миры на части.', music: .89, accent: '#ff9a5c',
    gain: .5, stars: .7, sun: [-.50, .20, -.84], sunVis: false, sunCol: '#ff9a5a', sunPow: 4.6, rim: '#ff4a20', rimDir: [1, -.7, -.3], rimPow: 1.8, warp: ['#ff8a3a', '#ff3a2a'],
    bodies: [
      { star: true, r: 820, c1: '#ffb04a', c2: '#ff3a0c', from: [-1180, 480, -2100], to: [-1000, 420, -1600] },
      { type: 'lava', r: 900, from: [1000, -1080, -1750], to: [720, -1060, -1230], atm: '#ff5a22', tilt: [.2, .3], rot: 1.2, spin: .006, order: 4 },
    ],
    grade: { tint: '#fff6ee', sh: '#85787c', hi: '#8a7e70' }, rock: '#8a6a5c', rockRim: '#ff5a1e', field: [1.2, 1.9], ice: 0, deco: 52, clouds: { a: '#5a1509', b: '#f0561c', k: .5, gap: 30, n: .8 }, foe: '#ffb020', embers: true,
    intro: ['Когда-то здесь было восемь планет. Осталась одна, и та плавится.', 'Звезда выбрасывает плазму. Увидишь тонкий луч: уходи с него сразу.'], bossLine: 'Флагман. Без него флот Поглотителей ослепнет.', win: 'Флагман горит! Остался последний прыжок.',
    waves: [
      [2, 'gems', 'wave', { n: 14 }], [4, 'hazard', 3], [7, 'squad', 'drone', 10, 'wall'], [12, 'hazard', 4], [14, 'squad', 'fighter', 4, 'pair'], [20, 'power', 'laser'], [22, 'hazard', 5], [25, 'gems', 'helix', { n: 20 }], [28, 'squad', 'gunship', 2, 'hold'], [33, 'squad', 'drone', 10, 'spiral'],
      [38, 'ring', 6, 2], [40, 'ring', -6, 2], [42, 'ring', 0, -2], [43, 'hazard', 5], [46, 'mines', 12], [50, 'squad', 'fighter', 5, 'pair'], [57, 'power', 'shield'], [58, 'hazard', 6], [62, 'squad', 'lancer', 3], [68, 'gems', 'arc', { n: 16 }], [73, 'squad', 'drone', 12, 'cross'], [78, 'hazard', 6], [82, 'squad', 'fighter', 4, 'pair'], [88, 'gems', 'wave', { n: 14 }]],
    end: 96, boss: ['dread', 2]
  },
  {
    id: 'armada', sky: 'sky11', lv: 3.6, world: 'armada', haze: '#120d14', hazeD: 560, track: 'fleet', bossTrack: 'fleet', life: [], name: 'Битва армад', sub: 'Сектор тринадцатый', blurb: 'Все, кто ещё помнит свет, прилетели сюда.', music: 1, accent: '#ffb45a',
    gain: .9, envBoost: 2.6, stars: .9, sun: [.12, .16, -.97], sunVis: false, sunCol: '#ffcf94', sunPow: 3.6, rim: '#4a90ff', rimDir: [-1, .3, .3], rimPow: 2.2, warp: ['#ffb45a', '#4a90ff'], bodies: [],
    grade: { tint: '#fffcf8', sh: '#747b8c', hi: '#8a8072' }, rock: '#7f7a78', rockRim: '#ffa050', field: [.3, .6], ice: 0, deco: 6, clouds: null, foe: '#ff3c28', wings: 3,
    intro: ['Маяк зовёт, и они пришли. Весь флот, пилот. Ради одной искры.', '«Звено Рассвет на связи, прикрываем вас, Искра. Идём над самым корпусом».'], bossLine: '«Голиаф». Самый большой корабль из всех, что построили Поглотители. Ломай двигатели!', win: '«Голиаф» расколот! Слышишь, как кричат в эфире? Это они радуются.',
    waves: [
      [1, 'gems', 'wave', { n: 14 }], [3, 'squad', 'turret', 3], [5, 'squad', 'fighter', 4, 'pair'], [11, 'squad', 'turret', 4], [13, 'squad', 'drone', 12, 'wall'], [18, 'lose'], [20, 'say', '«Полярная звезда» потеряна… Держим строй!'], [21, 'squad', 'wasp', 5], [26, 'power', 'laser'], [28, 'squad', 'turret', 5], [31, 'squad', 'gunship', 2, 'hold'], [36, 'hazard', 5], [40, 'gems', 'helix', { n: 20 }], [42, 'squad', 'fighter', 6, 'pair'], [48, 'squad', 'turret', 4],
      [50, 'squad', 'lancer', 3], [56, 'power', 'shield'], [58, 'lose'], [59, 'squad', 'drone', 14, 'cross'], [64, 'squad', 'turret', 5], [66, 'squad', 'wasp', 6], [72, 'hazard', 6], [75, 'gems', 'arc', { n: 16 }], [77, 'squad', 'gunship', 2, 'hold'], [80, 'squad', 'fighter', 5, 'pair'], [87, 'gems', 'wave', { n: 16 }]],
    end: 96, boss: ['goliath', 3]
  },
  {
    id: 'horizon', sky: 'sky5', lv: 4, final: true, bossTrack: 'final', life: ['fleet'], name: 'Горизонт событий', sub: 'Последний сектор', blurb: 'Там, где кончается свет, мы его зажжём.', music: 1, boss_music: 1, accent: '#ffd9b0',
    gain: .55, stars: 1.1, sun: [.10, .22, -.97], sunVis: false, sunCol: '#ffc48a', sunPow: 3.9, rim: '#6f7dff', rimDir: [-1, .3, .2], rimPow: 1.9, warp: ['#9fb0ff', '#ffb070'],
    bodies: [{ hole: true, s: 78, from: [420, 620, -2700], to: [140, 420, -1750], tilt: [.20, .3, -.26] }],
    grade: { tint: '#fffdfa', sh: '#767c90', hi: '#887f74' }, rock: '#8e8a94', rockRim: '#ff9a50', field: [1.3, 2.2], ice: .2, deco: 70, clouds: null, pull: true, foe: '#ff3b5c',
    intro: ['Вот она. Время здесь течёт иначе, а свет ходит по кругу.', 'Искра почти готова. Донеси её до горизонта.'], bossLine: 'Это он погасил звёзды. Пожиратель Света. Всё, что есть, прямо в него!', win: 'Сейчас! Отпускай искру!',
    waves: [
      [2, 'gems', 'helix', { n: 20 }], [5, 'squad', 'drone', 12, 'spiral'], [10, 'squad', 'fighter', 4, 'pair'], [16, 'hazard', 5], [18, 'mines', 12], [22, 'power', 'laser'], [24, 'squad', 'gunship', 3, 'hold'], [30, 'squad', 'drone', 12, 'wall'], [36, 'gems', 'arc', { n: 16 }], [38, 'hazard', 6], [41, 'squad', 'fighter', 5, 'pair'],
      [48, 'ring', -6, 3], [50, 'ring', 6, 3], [52, 'ring', 0, -2], [53, 'squad', 'manta', 3], [56, 'squad', 'drone', 12, 'cross'], [62, 'power', 'shield'], [64, 'hazard', 7], [68, 'squad', 'fighter', 6, 'pair'], [76, 'gems', 'helix', { n: 22 }], [79, 'squad', 'gunship', 2, 'hold'], [80, 'squad', 'lancer', 2], [88, 'squad', 'drone', 14, 'sine'], [92, 'power', 'shield'], [93, 'gems', 'wave', { n: 14 }]],
    end: 100, boss: ['eater', 3]
  }];

export const UPGRADES = [
  { id: 'laser', name: 'Лазеры', max: 5, text: ['Две пушки', 'Урон +25%', 'Третий ствол', 'Скорострельность +25%', 'Веер из пяти лучей', 'Урон +40%'] },
  { id: 'shield', name: 'Щит', max: 5, text: ['60 единиц', '80 единиц', '100, быстрее заряд', '125 единиц', '150, быстрее заряд', '190 единиц'] },
  { id: 'missile', name: 'Ракеты', max: 5, text: ['Три цели', 'Четыре цели', 'Пять целей', 'Урон +40%', 'Семь целей', 'Девять целей'] },
  { id: 'engine', name: 'Двигатели', max: 4, text: ['Базовая тяга', 'Отзывчивость +20%', 'Бочка чаще', 'Отзывчивость +40%', 'Бочка ещё чаще'] },
  { id: 'wing', name: 'Звено', max: 4, text: ['Без помощников', 'Один дрон прикрывает корабль', 'Два дрона', 'Два дрона, огонь чаще', 'Три дрона, урон +50%'] },
  { id: 'magnet', name: 'Магнит', max: 4, text: ['Радиус 3 м', 'Радиус 5 м', 'Радиус 7 м', 'Радиус 10 м', 'Радиус 14 м'] },
];
export const COST = [60, 130, 240, 400, 620];
export const PAINTS = [
  { name: 'Заря', c: null, cost: 0, glow: '#6fd0ff' }, { name: 'Лазурит', c: '#1766ff', cost: 120, glow: '#7ef0ff' }, { name: 'Малахит', c: '#0fae74', cost: 120, glow: '#9dffcf' },
  { name: 'Рубин', c: '#e0103c', cost: 200, glow: '#ff9ab0' }, { name: 'Аметист', c: '#8a35ff', cost: 200, glow: '#d3a2ff' }, { name: 'Золото', c: '#ffb11a', cost: 500, glow: '#fff0b0' },
  { name: 'Лёд', c: '#a8e6ff', cost: 260, glow: '#e4fbff' }, { name: 'Неон', c: '#ff2f9a', cost: 320, glow: '#5ff0ff' }, { name: 'Уголь', c: '#1b1e26', cost: 320, glow: '#ff7a3a' }, { name: 'Аврора', c: '#2cffb0', cost: 700, glow: '#c08aff', shift: 1 }];
export const ENDING = ['Искра пересекла горизонт.', 'На одно мгновение стало совсем темно. А потом чёрная дыра засияла, и от неё, как от костра, зажглись соседние звёзды. Одна, десять, миллион.', '«Маяк снова светит, пилот, — сказала Лира. — Возвращаемся домой».'];
/** first release had five sectors: old position -> new position */
export const OLD = [0, 2, 3, 6, 7];
/** second release had eight */
export const OLD2 = [0, 1, 2, 4, 5, 7, 8, 10];
/** third release had eleven */
export const OLD3 = [0, 1, 2, 4, 5, 7, 8, 10, 11, 12, 13];
export const PROLOGUE = [['Когда-то в центре галактики горел маяк.', 4.6], ['По нему находили дорогу домой все корабли, киты и кометы.', 5], ['Потом пришли Поглотители, и звёзды начали гаснуть.', 5], ['Осталась одна искра. И один пилот.', 5.2]];
