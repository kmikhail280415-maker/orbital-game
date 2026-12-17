package orbit.client.module.modules;

import net.minecraft.entity.attribute.EntityAttributeInstance;
import net.minecraft.entity.attribute.EntityAttributes;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Заходит на блок целиком без прыжка. */
public class Step extends Module {
    private final NumberSetting height = number("Высота", 1.0, 0.6, 2.5, 0.1);

    public Step() { super("Step", Category.MOVEMENT, "Шаг на целый блок без прыжка"); }

    private void set(double value) {
        if (mc.player == null) return;
        EntityAttributeInstance a = mc.player.getAttributeInstance(EntityAttributes.STEP_HEIGHT);
        if (a != null) a.setBaseValue(value);
    }

    @Override public void onTick() { set(mc.player.isSneaking() ? 0.6 : height.get()); }
    @Override public void onDisable() { set(0.6); }
}
