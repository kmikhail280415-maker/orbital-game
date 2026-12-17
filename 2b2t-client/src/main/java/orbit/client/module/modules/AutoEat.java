package orbit.client.module.modules;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Ест еду из хотбара, когда голод опускается до 8 окорочков. */
public class AutoEat extends Module {
    private final NumberSetting hunger = number("Голод", 16, 1, 19, 1);
    private int prevSlot = -1;

    public AutoEat() { super("AutoEat", Category.PLAYER, "Сам ест, когда проголодался"); }

    private static boolean isGoodFood(ItemStack s) {
        if (s.get(DataComponentTypes.FOOD) == null) return false;
        return !s.isOf(Items.ROTTEN_FLESH) && !s.isOf(Items.SPIDER_EYE) && !s.isOf(Items.POISONOUS_POTATO)
                && !s.isOf(Items.PUFFERFISH) && !s.isOf(Items.CHORUS_FRUIT) && !s.isOf(Items.SUSPICIOUS_STEW);
    }

    @Override public void onTick() {
        var inv = mc.player.getInventory();
        if (prevSlot >= 0) {
            boolean keepEating = mc.player.getHungerManager().getFoodLevel() < 20 && isGoodFood(inv.getSelectedStack());
            if (keepEating && mc.currentScreen == null) {
                mc.options.useKey.setPressed(true);
                return;
            }
            stop();
            return;
        }
        if (mc.currentScreen != null || mc.player.isUsingItem()) return;
        if (mc.player.getHungerManager().getFoodLevel() > hunger.getInt()) return;
        for (int i = 0; i < 9; i++) {
            if (isGoodFood(inv.getStack(i))) {
                prevSlot = inv.getSelectedSlot();
                inv.setSelectedSlot(i);
                mc.options.useKey.setPressed(true);
                return;
            }
        }
    }

    private void stop() {
        mc.options.useKey.setPressed(false);
        if (prevSlot >= 0 && mc.player != null) mc.player.getInventory().setSelectedSlot(prevSlot);
        prevSlot = -1;
    }

    @Override public void onDisable() { if (prevSlot >= 0) stop(); }
}
