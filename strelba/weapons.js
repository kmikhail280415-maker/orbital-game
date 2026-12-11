// Оружие. slot: 'primary' — основное, 'pistol' — второе. spread — разброс (рад), move — добавка при беге,
// rec — отдача за выстрел, pen — доля брони, которую пробивает (0 — броня гасит 42% урона),
// pellets — дробинок за выстрел, fall/fallMin — падение урона с расстояния, zoom — угол обзора в оптике, speed — скорость бега
export const WEAPONS = {
  pistol:  { name: 'Glock-17', short: 'Glock', slot: 'pistol', price: 0, dmg: 27, head: 3.6, rate: .16, auto: false, mag: 12, res: 48, reload: 1.6, spread: .008, move: .035, rec: .018, kill: 300, snd: 'pistol', speed: 5.4 },
  kobra:   { name: 'Desert Eagle', short: 'Deagle', slot: 'pistol', price: 700, dmg: 52, head: 3.2, rate: .38, auto: false, mag: 7, res: 35, reload: 2.1, spread: .006, move: .07, rec: .06, kill: 300, snd: 'heavy', speed: 5.3, pen: .3 },
  beretta: { name: 'Beretta M9', short: 'M9', slot: 'pistol', price: 300, dmg: 30, head: 3.5, rate: .14, auto: false, mag: 15, res: 45, reload: 1.8, spread: .007, move: .035, rec: .02, kill: 300, snd: 'pistol', speed: 5.4, vm: 'pistol' },
  fiveseven: { name: 'FN Five-seveN', short: 'Five-seveN', slot: 'pistol', price: 500, dmg: 31, head: 3.6, rate: .14, auto: false, mag: 20, res: 100, reload: 2, spread: .007, move: .03, rec: .018, kill: 300, snd: 'pistol', speed: 5.4, pen: .6, vm: 'pistol' },
  uzi:     { name: 'UZI', short: 'UZI', slot: 'primary', price: 1050, dmg: 20, head: 3, rate: .065, auto: true, mag: 32, res: 128, reload: 2, spread: .022, move: .018, rec: .011, kill: 600, snd: 'smg', speed: 5.4, vm: 'smg', fall: 40, fallMin: .6 },
  aks74u:  { name: 'АКС-74У', short: 'АКС-74У', slot: 'primary', price: 1700, dmg: 27, head: 3.6, rate: .085, auto: true, mag: 30, res: 90, reload: 2.2, spread: .012, move: .035, rec: .02, kill: 400, snd: 'rifle', speed: 5.2, pen: .3, vm: 'smg' },
  p90:     { name: 'FN P90', short: 'P90', slot: 'primary', price: 2350, dmg: 25, head: 3, rate: .07, auto: true, mag: 50, res: 100, reload: 3.1, spread: .016, move: .02, rec: .01, kill: 300, snd: 'smg', speed: 5.3, pen: .5, vm: 'smg' },
  saiga:   { name: 'Сайга-12', short: 'Сайга', slot: 'primary', price: 2000, dmg: 15, head: 2, rate: .28, auto: false, mag: 8, res: 32, reload: 3, spread: .085, move: .02, rec: .06, kill: 500, snd: 'shotgun', speed: 5, pellets: 8, fall: 20, fallMin: .15, vm: 'shotgun' },
  g36:     { name: 'HK G36', short: 'G36', slot: 'primary', price: 2400, dmg: 28, head: 3.8, rate: .09, auto: true, mag: 30, res: 90, reload: 2.4, spread: .006, move: .05, rec: .015, kill: 300, snd: 'rifle', speed: 5.1, pen: .35, vm: 'vihr' },
  scar:    { name: 'FN SCAR-H', short: 'SCAR-H', slot: 'primary', price: 3300, dmg: 40, head: 3.6, rate: .12, auto: true, mag: 20, res: 80, reload: 2.6, spread: .005, move: .065, rec: .03, kill: 300, snd: 'heavy', speed: 4.9, pen: .6, vm: 'rifle' },
  smg:     { name: 'MP5', short: 'MP5', slot: 'primary', price: 1300, dmg: 23, head: 3.2, rate: .075, auto: true, mag: 30, res: 120, reload: 2.1, spread: .018, move: .02, rec: .012, kill: 500, snd: 'smg', speed: 5.3 },
  shotgun: { name: 'Remington 870', short: 'R870', slot: 'primary', price: 1100, dmg: 19, head: 2, rate: .85, auto: false, mag: 8, res: 32, reload: 2.8, spread: .075, move: .02, rec: .08, kill: 600, snd: 'shotgun', speed: 5.1, pellets: 9, fall: 22, fallMin: .15 },
  vihr:    { name: 'M4A1', short: 'M4A1', slot: 'primary', price: 3000, dmg: 29, head: 4, rate: .088, auto: true, mag: 30, res: 90, reload: 2.3, spread: .005, move: .05, rec: .014, kill: 300, snd: 'rifle', speed: 5.1, pen: .4 },
  rifle:   { name: 'АК-47', short: 'АК-47', slot: 'primary', price: 2700, dmg: 35, head: 4, rate: .1, auto: true, mag: 30, res: 90, reload: 2.4, spread: .006, move: .06, rec: .024, kill: 300, snd: 'rifle', speed: 5, pen: .55 },
  dmr:     { name: 'СВД', short: 'СВД', slot: 'primary', price: 3300, dmg: 58, head: 3, rate: .28, auto: false, mag: 15, res: 45, reload: 2.6, spread: .02, scoped: .002, zoom: 42, move: .09, rec: .035, kill: 300, snd: 'heavy', speed: 4.8, pen: .5 },
  lmg:     { name: 'Пулемёт ПКМ', short: 'ПКМ', slot: 'primary', price: 4000, dmg: 31, head: 3.5, rate: .08, auto: true, mag: 100, res: 100, reload: 4.5, spread: .016, move: .08, rec: .016, kill: 300, snd: 'lmg', speed: 4.3, pen: .3 },
  sniper:  { name: 'Снайперская СВ-98', short: 'СВ-98', slot: 'primary', price: 4600, dmg: 115, head: 2, rate: 1.4, auto: false, mag: 5, res: 20, reload: 3, spread: .08, scoped: .0015, zoom: 20, move: .14, rec: .06, kill: 100, snd: 'sniper', speed: 4.5, pen: 1, oneShot: true },
  // Нож: ближний бой, ЛКМ — быстрый удар, ПКМ — сильный
  knife:   { name: 'Нож', short: 'Нож', slot: 'knife', price: 0, dmg: 40, head: 1.3, rate: .5, auto: true, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 1500, snd: 'knife', speed: 5.9, pen: .9, melee: true, range: 1.9, heavy: 1.65, heavyRate: 1.05 },
  // Гранаты (в руке у игрока; урон считает хост)
  he:      { name: 'Осколочная граната', short: 'Граната', slot: 'nade', price: 300, max: 1, dmg: 98, head: 1, rate: 1, auto: false, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 300, snd: 'pistol', speed: 5.4, pen: .3, nade: true },
  flash:   { name: 'Светошумовая граната', short: 'Флешка', slot: 'nade', price: 200, max: 2, dmg: 0, head: 1, rate: 1, auto: false, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 0, snd: 'pistol', speed: 5.4, nade: true },
  smoke:   { name: 'Дымовая граната', short: 'Дым', slot: 'nade', price: 300, max: 1, dmg: 0, head: 1, rate: 1, auto: false, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 0, snd: 'pistol', speed: 5.4, nade: true },
  molly:   { name: 'Коктейль Молотова', short: 'Молотов', slot: 'nade', price: 400, max: 1, dmg: 32, head: 1, rate: 1, auto: false, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 300, snd: 'pistol', speed: 5.4, pen: 1, nade: true },
  decoy:   { name: 'Ложная граната', short: 'Ложная', slot: 'nade', price: 50, max: 1, dmg: 0, head: 1, rate: 1, auto: false, mag: 0, res: 0, reload: 0, spread: 0, move: 0, rec: 0, kill: 0, snd: 'pistol', speed: 5.4, nade: true },
};
export const NADE_TYPES = ['he', 'flash', 'smoke', 'molly', 'decoy'];
export const NADE_KEY = { he: 'nh', flash: 'nf', smoke: 'ns', molly: 'nm', decoy: 'nd' };   // поле игрока со счётчиком
export const ARMOR_PRICE = 650;
// Снаряжение: бронежилет, бронежилет со шлемом (шлем бережёт голову), набор сапёра (только спецназу)
export const GEAR = {
  armor:  { name: 'Бронежилет', price: 650, info: 'Снижает урон по телу на 40%' },
  helmet: { name: 'Бронежилет + шлем', price: 1000, info: 'Тело и голова. Без шлема выстрел в голову не гасится бронёй' },
  kit:    { name: 'Набор сапёра', price: 400, info: 'Обезвреживание бомбы за 5 секунд вместо 10', team: 1 },
};
export const BUY_GROUPS = [
  ['Пистолеты', ['beretta', 'fiveseven', 'kobra']],
  ['Пистолеты-пулемёты', ['uzi', 'smg', 'aks74u', 'p90']],
  ['Дробовики', ['shotgun', 'saiga']],
  ['Винтовки', ['g36', 'rifle', 'vihr', 'scar']],
  ['Снайперские', ['dmr', 'sniper']],
  ['Пулемёты', ['lmg']],
  ['Снаряжение', ['armor', 'helmet', 'kit']],
  ['Гранаты', ['he', 'flash', 'smoke', 'molly', 'decoy']],
];
// ---- Косметика: покупается за кредиты, которые даются за победы и убийства ----
export const KNIVES = {
  tactical: { name: 'Тактический нож', price: 0 },
  bayonet:  { name: 'Штык-нож', price: 600 },
  cleaver:  { name: 'Тесак', price: 700 },
  machete:  { name: 'Мачете', price: 900 },
  kukri:    { name: 'Кукри', price: 1100 },
  dagger:   { name: 'Кинжал', price: 1300 },
  butterfly:{ name: 'Нож-бабочка', price: 1800 },
  karambit: { name: 'Керамбит', price: 2400 },
};
export const SKINS = {
  none:    { name: 'Стандарт', price: 0, tier: 0 },
  forest:  { name: 'Лесной камуфляж', price: 150, tier: 1 },
  desert:  { name: 'Пустынный камуфляж', price: 150, tier: 1 },
  urban:   { name: 'Цифровой город', price: 200, tier: 1 },
  arctic:  { name: 'Арктика', price: 250, tier: 1 },
  carbon:  { name: 'Карбон', price: 400, tier: 2 },
  redline: { name: 'Красная линия', price: 500, tier: 2 },
  ocean:   { name: 'Волна', price: 600, tier: 2 },
  tiger:   { name: 'Тигр', price: 800, tier: 3 },
  sakura:  { name: 'Сакура', price: 900, tier: 3 },
  neon:    { name: 'Неон', price: 1100, tier: 3 },
  flame:   { name: 'Пламя', price: 1400, tier: 4 },
  gold:    { name: 'Золото', price: 2500, tier: 4 },
};
// Наклейки на оружие (рисуются в models.js)
export const STICKERS = {
  star:   { name: 'Звезда', price: 80 },
  bolt:   { name: 'Молния', price: 80 },
  heart:  { name: 'Сердце', price: 100 },
  target: { name: 'Мишень', price: 100 },
  smile:  { name: 'Улыбка', price: 120 },
  paw:    { name: 'Лапа', price: 120 },
  gg:     { name: 'GG', price: 150 },
  crown:  { name: 'Корона', price: 200 },
  flame:  { name: 'Огонёк', price: 200 },
  rubezh: { name: 'Рубеж 5×5', price: 300 },
};
// Кейсы: случайный скин (или нож) за кредиты
export const CASES = {
  army:  { name: 'Армейский кейс', price: 250, tiers: { 1: 60, 2: 30, 3: 10 }, knife: 0, color: '#6f8a4a' },
  elite: { name: 'Элитный кейс', price: 650, tiers: { 2: 50, 3: 34, 4: 16 }, knife: .07, color: '#5a6fb8' },
  blade: { name: 'Кейс с ножом', price: 1600, tiers: {}, knife: 1, color: '#b8862a' },
};
// Какая 3D-модель у какого оружия
export const MODEL_OF = { pistol: 'glock', beretta: 'beretta', fiveseven: 'fiveseven', kobra: 'deagle', uzi: 'uzi', smg: 'mp5', aks74u: 'aksu', p90: 'p90', shotgun: 'pump', saiga: 'saiga', g36: 'g36', rifle: 'ak', vihr: 'm4', scar: 'scar', dmr: 'svd', sniper: 'sv98', lmg: 'pkm' };
export const SKINNABLE = [...Object.keys(MODEL_OF), 'knife'];
export const BUY_LIST = BUY_GROUPS.flatMap(g => g[1]);
