package orbit.client.module.modules;

import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.mob.Monster;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.Hand;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import orbit.client.module.Category;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Сам бьёт ближайшего игрока или враждебного моба в радиусе удара, дожидаясь полной перезарядки. */
public class Aura extends Module {
    private final NumberSetting range = number("Радиус", 4.2, 3, 6, 0.1);
    private final BoolSetting players = bool("Игроки", true);
    private final BoolSetting mobs = bool("Мобы", true);
    private final BoolSetting rotate = bool("Поворот к цели", true);

    public static LivingEntity target;

    public Aura() { super("Aura", Category.COMBAT, "Автоудар по игрокам и мобам рядом"); }

    @Override public void onDisable() { target = null; }

    @Override public void onTick() {
        if (mc.player == null || mc.world == null || mc.interactionManager == null) return;
        if (mc.currentScreen != null || mc.player.isUsingItem() || mc.player.isSpectator()) return;
        if (mc.player.getAttackCooldownProgress(0.5f) < 1f) return;

        LivingEntity target = null;
        Aura.target = null;
        double best = range.get() * range.get();
        for (Entity e : mc.world.getEntities()) {
            if (!(e instanceof LivingEntity living) || !isTarget(living)) continue;
            double d = mc.player.squaredDistanceTo(e);
            if (d <= best) { best = d; target = living; }
        }
        Aura.target = target;
        if (target == null) return;

        if (rotate.get()) lookAt(target);
        mc.interactionManager.attackEntity(mc.player, target);
        mc.player.swingHand(Hand.MAIN_HAND);
    }

    private boolean isTarget(LivingEntity e) {
        if (e == mc.player || !e.isAlive() || e.isInvulnerable() || AntiBot.isBot(e)) return false;
        if (e instanceof PlayerEntity p) return players.get() && !p.isSpectator() && !p.isCreative();
        return mobs.get() && e instanceof Monster;
    }

    private void lookAt(Entity target) {
        Vec3d eyes = mc.player.getEyePos();
        Vec3d aim = target.getBoundingBox().getCenter();
        double dx = aim.x - eyes.x, dy = aim.y - eyes.y, dz = aim.z - eyes.z;
        float yaw = (float) Math.toDegrees(Math.atan2(dz, dx)) - 90f;
        float pitch = (float) -Math.toDegrees(Math.atan2(dy, Math.sqrt(dx * dx + dz * dz)));
        mc.player.setYaw(yaw);
        mc.player.setPitch(MathHelper.clamp(pitch, -90f, 90f));
    }
}
