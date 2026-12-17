package orbit.client.module.modules;

import net.minecraft.item.Items;
import net.minecraft.util.Hand;
import orbit.client.mixin.FishingBobberAccessor;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** Сама вытаскивает удочку при поклёвке и закидывает снова. */
public class AutoFish extends Module {
    private int recastTimer = -1;

    public AutoFish() { super("AutoFish", Category.PLAYER, "Автоматическая рыбалка"); }

    @Override public void onTick() {
        if (mc.interactionManager == null || !mc.player.getMainHandStack().isOf(Items.FISHING_ROD)) return;
        if (recastTimer > 0 && --recastTimer == 0) {
            mc.interactionManager.interactItem(mc.player, Hand.MAIN_HAND);
            recastTimer = -1;
            return;
        }
        var hook = mc.player.fishHook;
        if (hook != null && ((FishingBobberAccessor) hook).orbit$caughtFish() && recastTimer < 0) {
            mc.interactionManager.interactItem(mc.player, Hand.MAIN_HAND);
            recastTimer = 15;
        }
    }
}
