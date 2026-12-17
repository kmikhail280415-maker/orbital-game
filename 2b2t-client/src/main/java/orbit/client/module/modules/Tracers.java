package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Линии от прицела к игрокам (и мобам по желанию). Рисует EspRenderer. */
public class Tracers extends Module {
    public final BoolSetting players = bool("Игроки", true);
    public final BoolSetting mobs = bool("Мобы", false);
    public final NumberSetting width = number("Толщина", 1.5, 0.5, 4, 0.5);

    public Tracers() { super("Tracers", Category.RENDER, "Линии к игрокам на экране"); }
}
