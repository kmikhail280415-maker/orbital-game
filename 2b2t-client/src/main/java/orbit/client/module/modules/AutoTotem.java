package orbit.client.module.modules;

import net.minecraft.item.Items;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

public class AutoTotem extends Module {
    private final NumberSetting health = number("Только ниже, ❤", 10, 1, 10, 0.5);

    public AutoTotem() { super("AutoTotem", Category.COMBAT, "Держит тотем бессмертия во второй руке"); }

    @Override public void onTick() {
        if (mc.player == null || mc.interactionManager == null) return;
        if (mc.currentScreen != null) return;
        if (mc.player.getOffHandStack().isOf(Items.TOTEM_OF_UNDYING)) return;
        if (health.get() < 10 && mc.player.getHealth() > health.get() * 2) return;
        if (!mc.player.currentScreenHandler.getCursorStack().isEmpty()) return;

        // Слоты PlayerScreenHandler: 9-35 рюкзак, 36-44 хотбар, 45 вторая рука
        for (int slot = 9; slot <= 44; slot++) {
            if (mc.player.playerScreenHandler.getSlot(slot).getStack().isOf(Items.TOTEM_OF_UNDYING)) {
                int sync = mc.player.playerScreenHandler.syncId;
                // кнопка 40 = обмен со второй рукой
                mc.interactionManager.clickSlot(sync, slot, 40, SlotActionType.SWAP, mc.player);
                return;
            }
        }
    }
}
