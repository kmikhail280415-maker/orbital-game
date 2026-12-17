# Orbit Client 2.2 — Fabric-мод для 2b2t (Minecraft 1.21.11)

На 2b2t (сервер-анархия) читы разрешены. На других серверах за такие моды банят.

## Установка
1. Поставь [Fabric Loader](https://fabricmc.net/use/) для 1.21.11.
2. Положи в `.minecraft/mods`:
   - `orbit-client-2.2.0.jar` (из `release/`),
   - [Fabric API](https://modrinth.com/mod/fabric-api) для 1.21.11.
3. Запусти профиль Fabric.

## Управление
- **Right Shift** — меню: слева вкладки категорий, справа карточки модулей.
- **ЛКМ** по карточке — включить/выключить.
- **ПКМ** по карточке (или значок шестерёнки) — настройки модуля: слайдеры, переключатели, клавиша.
- **Средняя кнопка мыши** по карточке — быстро назначить клавишу (Esc — убрать).
- **Поиск** — поле справа сверху, ищет по всем категориям.
- Окно можно перетаскивать за логотип или заголовок, колесо мыши — прокрутка.
- **C** — зум (когда включён модуль Zoom).

Модули, настройки и бинды сохраняются в `config/orbit-client.properties`.

![Меню](screenshots/menu.png)
![Настройки модуля](screenshots/settings.png)
![В игре: BlockESP, MobESP, Tracers, PotionHud](screenshots/world.png)

## Модули (53)

**Бой:** Aura, AimAssist, TriggerBot, Criticals, AutoTotem, AutoArmor, PotionThrower, MaceHelper, Velocity, AntiBot, AutoLog
**Движение:** ElytraFly, Flight, AutoSprint, NoFall, Step, SafeWalk, Parkour, Spider, ScreenWalk, WindHop, AutoWalk
**Визуал:** Fullbright, PlayerESP, MobESP, ItemESP, BlockESP, Tracers, TargetHud, PotionHud, Freecam, Zoom, SwingAnimation, NoHurtCam, NoWeather, CoordsHud
**Игрок:** DeathCoords, AutoEat, AutoTool, FastBreak, FastPlace, Nuker, NoInteract, ItemScroller, AutoRespawn, AutoFish, ChestStealer, AntiAFK
**Разное:** VisualRange, AutoReconnect, QueueNotifier, NoServerPack, ToggleSounds

| Модуль | Что делает |
|---|---|
| Aura | Бьёт ближайшего игрока/моба в радиусе (радиус, цели, поворот — в настройках) |
| AimAssist | Плавно доводит прицел до цели в поле зрения |
| TriggerBot | Бьёт того, на кого наведён прицел |
| Criticals | Каждый удар с земли — критический |
| AutoTotem | Тотем во второй руке (можно только ниже заданного HP) |
| AutoArmor | Надевает лучшую броню, элитры не снимает |
| PotionThrower | Кидает под ноги взрывное зелье исцеления при низком HP |
| MaceHelper | При ударе в падении сам берёт булаву |
| Velocity | Без отбрасывания |
| AntiBot | Aura, ESP, трейсеры и т. д. игнорируют ботов, которых нет в Tab |
| AutoLog | Выход при низком HP или когда рядом игрок |
| ElytraFly | Управляемый полёт на элитрах |
| Flight | Полёт как в творческом (риск кика) |
| AutoSprint / NoFall / Step / SafeWalk / Parkour / Spider / AutoWalk | Бег, без урона от падения, шаг на блок, не падать с края, прыжок с края, по стенам, автоходьба |
| ScreenWalk | Ходьба с открытым инвентарём/сундуком |
| WindHop | Бросок заряда ветра под ноги + прыжок — максимальная высота |
| Fullbright | Видно в темноте |
| PlayerESP / MobESP / ItemESP | Подсветка игроков / мобов / предметов сквозь стены |
| BlockESP | Обводка сундуков, шалкеров, эндер-сундуков, бочек, спавнеров сквозь стены |
| Tracers | Линии к игрокам (и мобам) |
| TargetHud | Плашка цели: ник, HP, расстояние |
| PotionHud | Эффекты с уровнем и временем |
| Freecam / Zoom | Свободная камера / приближение на C |
| SwingAnimation | Медленная плавная анимация удара |
| NoHurtCam / NoWeather | Экран не трясётся / без дождя |
| CoordsHud / DeathCoords | Координаты на экране / место смерти в чат |
| AutoEat / AutoTool | Ест сам / берёт нужный инструмент |
| FastBreak / FastPlace | Быстрое ломание / установка блоков |
| Nuker | Ломает блоки вокруг |
| NoInteract | ПКМ по сундуку/печке использует предмет в руке (жемчуг, еду) |
| ItemScroller | Shift+ЛКМ, ведя по слотам, — быстрый перенос предметов |
| AutoRespawn / AutoFish / ChestStealer / AntiAFK | Возрождение, рыбалка, забрать всё из сундука, против кика за AFK |
| VisualRange | Пишет в чат, когда рядом появился игрок |
| AutoReconnect / QueueNotifier | Перезаход после кика / позиция в очереди 2b2t |
| NoServerPack | Не качает ресурс-пак сервера |
| ToggleSounds | Щелчок при включении модулей |

## Сборка
```
./gradlew build
```
Нужна Java 21. Готовый jar — в `build/libs/`.
