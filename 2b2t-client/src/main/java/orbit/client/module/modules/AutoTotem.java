package orbit.client.module.modules;

import net.minecraft.item.Items;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.module.Category;
import orbit.client.module.Module;

public class AutoTotem extends Module {
    public AutoTotem() { super("AutoTotem", Category.COMBAT, "Держит тотем бессмертия во второй руке"); }

    @Override public void onTick() {
        if (mc.player == null || mc.interactionManager == null) return;
        if (mc.currentScreen != null) return;
        if (mc.player.getOffHandStack().isOf(Items.TOTEM_OF_UNDYING)) return;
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
