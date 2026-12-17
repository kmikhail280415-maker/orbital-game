package orbit.client.module.modules;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.EquippableComponent;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** Надевает броню из инвентаря в пустые слоты брони. */
public class AutoArmor extends Module {
    private static final EquipmentSlot[] SLOTS = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
    private int delay;

    public AutoArmor() { super("AutoArmor", Category.COMBAT, "Надевает броню в пустые слоты"); }

    @Override public void onTick() {
        if (mc.interactionManager == null || mc.currentScreen != null) return;
        if (--delay > 0) return;
        if (!mc.player.playerScreenHandler.getCursorStack().isEmpty()) return;
        for (EquipmentSlot slot : SLOTS) {
            if (!mc.player.getEquippedStack(slot).isEmpty()) continue;
            for (int i = 9; i <= 44; i++) {
                ItemStack stack = mc.player.playerScreenHandler.getSlot(i).getStack();
                EquippableComponent eq = stack.get(DataComponentTypes.EQUIPPABLE);
                if (eq != null && eq.slot() == slot) {
                    mc.interactionManager.clickSlot(mc.player.playerScreenHandler.syncId, i, 0, SlotActionType.QUICK_MOVE, mc.player);
                    delay = 4;
                    return;
                }
            }
        }
    }
}
