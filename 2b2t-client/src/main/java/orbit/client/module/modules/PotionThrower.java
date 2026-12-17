package orbit.client.module.modules;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.PotionContentsComponent;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.util.Hand;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Кидает себе под ноги взрывное зелье исцеления, когда мало здоровья. */
public class PotionThrower extends Module {
    private final NumberSetting hearts = number("Сердца", 5, 1, 10, 0.5);
    private final NumberSetting cooldown = number("Пауза, тики", 10, 2, 40, 1);
    private int timer;
    private int restoreSlot = -1;
    private float restorePitch;

    public PotionThrower() { super("PotionThrower", Category.COMBAT, "Кидает зелье исцеления при низком HP"); }

    private static boolean isHealing(ItemStack s) {
        if (!s.isOf(Items.SPLASH_POTION)) return false;
        PotionContentsComponent c = s.get(DataComponentTypes.POTION_CONTENTS);
        if (c == null) return false;
        for (StatusEffectInstance e : c.getEffects()) if (e.getEffectType() == StatusEffects.INSTANT_HEALTH) return true;
        return false;
    }

    @Override public void onTick() {
        if (restoreSlot >= 0) {
            mc.player.getInventory().setSelectedSlot(restoreSlot);
            mc.player.setPitch(restorePitch);
            restoreSlot = -1;
        }
        if (timer > 0) { timer--; return; }
        if (mc.interactionManager == null || mc.currentScreen != null || mc.player.isUsingItem()) return;
        if (mc.player.getHealth() > hearts.get() * 2) return;
        var inv = mc.player.getInventory();
        for (int i = 0; i < 9; i++) {
            if (!isHealing(inv.getStack(i))) continue;
            restoreSlot = inv.getSelectedSlot();
            restorePitch = mc.player.getPitch();
            inv.setSelectedSlot(i);
            mc.player.setPitch(90);
            mc.interactionManager.interactItem(mc.player, Hand.MAIN_HAND);
            timer = cooldown.getInt();
            return;
        }
    }
}
