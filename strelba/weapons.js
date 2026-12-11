// Оружие. slot: 'primary' — основное, 'pistol' — второе. spread — разброс (рад), move — добавка при беге,
// rec — отдача за выстрел, pen — доля брони, которую пробивает (0 — броня гасит 42% урона),
// pellets — дробинок за выстрел, fall/fallMin — падение урона с расстояния, zoom — угол обзора в оптике, speed — скорость бега
export const WEAPONS = {
  pistol:  { name: 'Пистолет «Оса»', short: 'Оса', slot: 'pistol', price: 0, dmg: 27, head: 3.6, rate: .16, auto: false, mag: 12, res: 48, reload: 1.6, spread: .008, move: .035, rec: .018, kill: 300, snd: 'pistol', speed: 5.4 },
  kobra:   { name: 'Пистолет «Кобра»', short: 'Кобра', slot: 'pistol', price: 700, dmg: 52, head: 3.2, rate: .38, auto: false, mag: 7, res: 35, reload: 2.1, spread: .006, move: .07, rec: .06, kill: 300, snd: 'heavy', speed: 5.3, pen: .3 },
  smg:     { name: 'ПП «Шершень»', short: 'Шершень', slot: 'primary', price: 1300, dmg: 23, head: 3.2, rate: .075, auto: true, mag: 30, res: 120, reload: 2.1, spread: .018, move: .02, rec: .012, kill: 500, snd: 'smg', speed: 5.3 },
  shotgun: { name: 'Дробовик «Буран»', short: 'Буран', slot: 'primary', price: 1100, dmg: 19, head: 2, rate: .85, auto: false, mag: 8, res: 32, reload: 2.8, spread: .075, move: .02, rec: .08, kill: 600, snd: 'shotgun', speed: 5.1, pellets: 9, fall: 22, fallMin: .15 },
  vihr:    { name: 'Автомат «Вихрь»', short: 'Вихрь', slot: 'primary', price: 2200, dmg: 27, head: 4, rate: .09, auto: true, mag: 30, res: 90, reload: 2.3, spread: .005, move: .05, rec: .014, kill: 300, snd: 'rifle', speed: 5.1 },
  rifle:   { name: 'Винтовка «Гроза»', short: 'Гроза', slot: 'primary', price: 2800, dmg: 33, head: 4, rate: .1, auto: true, mag: 30, res: 90, reload: 2.4, spread: .006, move: .06, rec: .02, kill: 300, snd: 'rifle', speed: 5, pen: .2 },
  dmr:     { name: 'Марксманская «Ястреб»', short: 'Ястреб', slot: 'primary', price: 3300, dmg: 58, head: 3, rate: .28, auto: false, mag: 15, res: 45, reload: 2.6, spread: .02, scoped: .002, zoom: 42, move: .09, rec: .035, kill: 300, snd: 'heavy', speed: 4.8, pen: .5 },
  lmg:     { name: 'Пулемёт «Молот»', short: 'Молот', slot: 'primary', price: 4000, dmg: 31, head: 3.5, rate: .08, auto: true, mag: 100, res: 100, reload: 4.5, spread: .016, move: .08, rec: .016, kill: 300, snd: 'lmg', speed: 4.3, pen: .3 },
  sniper:  { name: 'Снайперская «Сокол»', short: 'Сокол', slot: 'primary', price: 4600, dmg: 115, head: 2, rate: 1.4, auto: false, mag: 5, res: 20, reload: 3, spread: .08, scoped: .0015, zoom: 20, move: .14, rec: .06, kill: 100, snd: 'sniper', speed: 4.5, pen: 1, oneShot: true },
};
export const ARMOR_PRICE = 650;
export const BUY_LIST = ['smg', 'shotgun', 'vihr', 'rifle', 'dmr', 'lmg', 'sniper', 'kobra', 'armor'];
