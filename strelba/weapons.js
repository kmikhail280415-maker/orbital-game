// Оружие. spread — разброс в радианах, move — добавка при беге, rec — отдача за выстрел
export const WEAPONS = {
  pistol: { name: 'Пистолет «Оса»', slot: 'pistol', price: 0, dmg: 27, head: 3.6, rate: .16, auto: false, mag: 12, res: 48, reload: 1.6, spread: .008, move: .035, rec: .018, kill: 300, snd: 'pistol' },
  smg:    { name: 'ПП «Шершень»', slot: 'primary', price: 1300, dmg: 23, head: 3.2, rate: .075, auto: true, mag: 30, res: 120, reload: 2.1, spread: .018, move: .02, rec: .012, kill: 500, snd: 'smg' },
  rifle:  { name: 'Винтовка «Гроза»', slot: 'primary', price: 2800, dmg: 33, head: 4, rate: .1, auto: true, mag: 30, res: 90, reload: 2.4, spread: .006, move: .06, rec: .02, kill: 300, snd: 'rifle' },
  sniper: { name: 'Снайперская «Сокол»', slot: 'primary', price: 4600, dmg: 115, head: 2, rate: 1.4, auto: false, mag: 5, res: 20, reload: 3, spread: .08, scoped: .0015, move: .14, rec: .06, kill: 100, snd: 'sniper' },
};
export const ARMOR_PRICE = 650;
export const BUY_LIST = [['smg', '1'], ['rifle', '2'], ['sniper', '3'], ['armor', '4']];
