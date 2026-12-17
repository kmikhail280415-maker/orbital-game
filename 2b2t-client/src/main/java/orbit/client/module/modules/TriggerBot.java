package orbit.client.module.modules;

import net.minecraft.entity.LivingEntity;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.EntityHitResult;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** Бьёт, когда прицел наведён на живое существо и оружие перезарядилось. */
public class TriggerBot extends Module {
    public TriggerBot() { super("TriggerBot", Category.COMBAT, "Сам бьёт того, на кого смотришь"); }

    @Override public void onTick() {
        if (mc.interactionManager == null || mc.currentScreen != null || mc.player.isUsingItem()) return;
        if (!(mc.crosshairTarget instanceof EntityHitResult hit)) return;
        if (!(hit.getEntity() instanceof LivingEntity target) || !target.isAlive() || AntiBot.isBot(target)) return;
        if (mc.player.getAttackCooldownProgress(0.5f) < 1f) return;
        mc.interactionManager.attackEntity(mc.player, target);
        mc.player.swingHand(Hand.MAIN_HAND);
    }
}
