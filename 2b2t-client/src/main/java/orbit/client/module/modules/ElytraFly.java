package orbit.client.module.modules;

import net.minecraft.util.math.Vec3d;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/**
 * Управляемый полёт на элитрах: летишь туда, куда жмёшь, без потери скорости.
 * W/A/S/D — направление, пробел — вверх, Shift — вниз, без клавиш — зависание.
 * Взлёт обычный: прыжок и ещё раз пробел в воздухе.
 */
public class ElytraFly extends Module {
    private final NumberSetting speed = number("Скорость", 1.2, 0.3, 4, 0.1);       // блоков за тик
    private final NumberSetting boost = number("Ускорение Ctrl", 1.6, 1, 3, 0.1);
    private final NumberSetting vertical = number("Вертикаль", 0.6, 0.1, 2, 0.1);

    public ElytraFly() { super("ElytraFly", Category.MOVEMENT, "Управляемый полёт на элитрах (Ctrl — быстрее)"); }

    @Override public void onTick() {
        if (mc.player == null || !mc.player.isGliding()) return;

        double forward = 0, strafe = 0, up = 0;
        if (mc.options.forwardKey.isPressed()) forward++;
        if (mc.options.backKey.isPressed()) forward--;
        if (mc.options.leftKey.isPressed()) strafe++;
        if (mc.options.rightKey.isPressed()) strafe--;
        if (mc.options.jumpKey.isPressed()) up += vertical.get();
        if (mc.options.sneakKey.isPressed()) up -= vertical.get();

        double speed = this.speed.get() * (mc.options.sprintKey.isPressed() ? boost.get() : 1);
        Vec3d horizontal = horizontal(mc.player.getYaw(), forward, strafe, speed);
        // Без ввода чуть опускаемся: полное зависание сервер чаще считает подозрительным
        double y = up != 0 ? up : (horizontal.lengthSquared() == 0 ? -0.01 : 0);
        mc.player.setVelocity(horizontal.x, y, horizontal.z);
        mc.player.fallDistance = 0;
    }

    static Vec3d horizontal(float yawDeg, double forward, double strafe, double speed) {
        if (forward == 0 && strafe == 0) return Vec3d.ZERO;
        double len = Math.sqrt(forward * forward + strafe * strafe);
        forward /= len;
        strafe /= len;
        double yaw = Math.toRadians(yawDeg);
        double sin = Math.sin(yaw), cos = Math.cos(yaw);
        return new Vec3d((strafe * cos - forward * sin) * speed, 0, (forward * cos + strafe * sin) * speed);
    }
}
