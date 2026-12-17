package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Ускоряет ломание блоков и убирает паузу между ними. Логика в ClientPlayerInteractionManagerMixin. */
public class FastBreak extends Module {
    public final NumberSetting speed = number("Скорость", 1.3, 1, 3, 0.1);

    public FastBreak() { super("FastBreak", Category.PLAYER, "Быстрое ломание блоков"); }
}
