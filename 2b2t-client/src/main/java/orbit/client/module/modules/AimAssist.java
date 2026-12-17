package orbit.client.module.modules;

import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.mob.Monster;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Плавно доводит прицел до ближайшей цели в поле зрения. */
public class AimAssist extends Module {
    private final NumberSetting range = number("Радиус", 4.5, 2, 8, 0.1);
    private final NumberSetting fov = number("Угол обзора", 90, 10, 180, 5);
    private final NumberSetting speed = number("Скорость", 0.3, 0.05, 1, 0.05);
    private final BoolSetting onlyClick = bool("Только при ЛКМ", false);
    private final BoolSetting mobs = bool("Мобы", false);

    public AimAssist() { super("AimAssist", Category.COMBAT, "Плавно наводит прицел на цель"); }

    @Override public void onTick() {
        if (mc.currentScreen != null) return;
        if (onlyClick.get() && !mc.options.attackKey.isPressed()) return;
        LivingEntity best = null;
        double bestAngle = fov.get() / 2;
        for (Entity e : mc.world.getEntities()) {
            if (!(e instanceof LivingEntity l) || e == mc.player || !l.isAlive() || AntiBot.isBot(e)) continue;
            if (!(e instanceof PlayerEntity p && !p.isSpectator() && !p.isCreative()) && !(mobs.get() && e instanceof Monster)) continue;
            if (mc.player.distanceTo(e) > range.get()) continue;
            float[] rot = rotationsTo(e);
            double angle = Math.abs(MathHelper.wrapDegrees(rot[0] - mc.player.getYaw()));
            if (angle < bestAngle) { bestAngle = angle; best = l; }
        }
        if (best == null) return;
        float[] rot = rotationsTo(best);
        float dyaw = MathHelper.wrapDegrees(rot[0] - mc.player.getYaw());
        float dpitch = rot[1] - mc.player.getPitch();
        mc.player.setYaw(mc.player.getYaw() + dyaw * speed.getF());
        mc.player.setPitch(MathHelper.clamp(mc.player.getPitch() + dpitch * speed.getF(), -90, 90));
    }

    static float[] rotationsTo(Entity target) {
        Vec3d eyes = mc.player.getEyePos();
        Vec3d aim = target.getBoundingBox().getCenter();
        double dx = aim.x - eyes.x, dy = aim.y - eyes.y, dz = aim.z - eyes.z;
        float yaw = (float) Math.toDegrees(Math.atan2(dz, dx)) - 90f;
        float pitch = (float) -Math.toDegrees(Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)));
        return new float[]{yaw, pitch};
    }
}
