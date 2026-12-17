package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Плашка с целью: ник, здоровье, расстояние. Рисует Hud. */
public class TargetHud extends Module {
    public TargetHud() { super("TargetHud", Category.RENDER, "Плашка с ником и HP цели"); }
}
