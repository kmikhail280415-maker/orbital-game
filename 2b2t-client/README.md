# Orbit Client 2.1 — Fabric-мод для 2b2t (Minecraft 1.21.11)

На 2b2t (сервер-анархия) читы разрешены. На других серверах за такие моды банят.

## Установка
1. Поставь [Fabric Loader](https://fabricmc.net/use/) для 1.21.11.
2. Положи в `.minecraft/mods`:
   - `orbit-client-2.1.0.jar` (из `release/`),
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

## Модули (36)

**Бой:** Aura, TriggerBot, Criticals, AutoTotem, AutoArmor, Velocity, AutoLog
**Движение:** ElytraFly, Flight, AutoSprint, NoFall, Step, SafeWalk, Parkour, Spider, AutoWalk
**Визуал:** Fullbright, PlayerESP, MobESP, ItemESP, Freecam, Zoom, NoHurtCam, NoWeather, CoordsHud
**Игрок:** DeathCoords, AutoEat, AutoTool, FastPlace, AutoRespawn, AutoFish, ChestStealer, AntiAFK
**Разное:** VisualRange, AutoReconnect, QueueNotifier

| Модуль | Что делает |
|---|---|
| Aura | Бьёт ближайшего игрока/враждебного моба в радиусе 4.2 |
| TriggerBot | Бьёт того, на кого наведён прицел |
| Criticals | Каждый удар с земли — критический |
| AutoTotem | Тотем всегда во второй руке |
| AutoArmor | Надевает броню в пустые слоты |
| Velocity | Без отбрасывания |
| AutoLog | Выходит с сервера при 3 сердцах (и выключает AutoReconnect) |
| ElytraFly | Управляемый полёт на элитрах (WASD, пробел/Shift, Ctrl — быстрее) |
| Flight | Полёт как в творческом (риск кика) |
| AutoSprint | Бег сам |
| NoFall | Без урона от падения |
| Step | Шаг на целый блок |
| SafeWalk | Не падаешь с края |
| Parkour | Прыжок точно с края блока |
| Spider | Лазанье по стенам |
| AutoWalk | Идёт вперёд сам |
| Fullbright | Видно в темноте |
| PlayerESP / MobESP / ItemESP | Подсветка игроков / мобов / предметов сквозь стены |
| Freecam | Свободная камера |
| Zoom | Приближение на C |
| NoHurtCam | Экран не трясётся от урона |
| NoWeather | Без дождя |
| CoordsHud | Координаты + пересчёт для Ада |
| DeathCoords | Координаты смерти в чат |
| AutoEat | Ест, когда голоден |
| AutoTool | Берёт нужный инструмент при копании |
| FastPlace | Блоки ставятся без задержки |
| AutoRespawn | Мгновенное возрождение |
| AutoFish | Автоматическая рыбалка |
| ChestStealer | Забирает всё из сундука/шалкера |
| AntiAFK | Не кикает за бездействие |
| VisualRange | Пишет в чат, когда рядом появился игрок |
| AutoReconnect | Перезаход через 5 сек после кика |
| QueueNotifier | Позиция в очереди 2b2t, сигнал на 10 |

## Сборка
```
./gradlew build
```
Нужна Java 21. Готовый jar — в `build/libs/`.
