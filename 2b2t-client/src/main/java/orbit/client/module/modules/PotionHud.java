package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Список активных эффектов с уровнем и временем. Рисует Hud. */
public class PotionHud extends Module {
    public PotionHud() { super("PotionHud", Category.RENDER, "Эффекты зелий и их время на экране"); }
}
