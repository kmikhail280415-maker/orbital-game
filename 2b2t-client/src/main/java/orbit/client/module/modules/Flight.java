package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Полёт как в творческом режиме. На многих серверах кикают за полёт — есть антикик-снижение. */
public class Flight extends Module {
    private int ticks;
    private final BoolSetting antiKick = bool("Антикик", true);
    private final NumberSetting speed = number("Скорость", 0.05, 0.02, 0.3, 0.01);

    public Flight() { super("Flight", Category.MOVEMENT, "Полёт как в творческом (риск кика)"); }

    @Override public void onTick() {
        mc.player.getAbilities().allowFlying = true;
        mc.player.getAbilities().setFlySpeed(speed.getF());
        if (antiKick.get() && mc.player.getAbilities().flying && ++ticks % 40 == 0) {
            var v = mc.player.getVelocity();
            mc.player.setVelocity(v.x, -0.04, v.z);
        }
    }

    @Override public void onDisable() {
        if (mc.player == null) return;
        mc.player.getAbilities().setFlySpeed(0.05f);
        if (mc.player.getAbilities().creativeMode) return;
        mc.player.getAbilities().allowFlying = false;
        mc.player.getAbilities().flying = false;
    }
}
