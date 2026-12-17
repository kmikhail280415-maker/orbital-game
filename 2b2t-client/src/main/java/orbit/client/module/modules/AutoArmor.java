package orbit.client.module.modules;

import net.minecraft.component.DataComponentTypes;
import net.minecraft.component.type.AttributeModifiersComponent;
import net.minecraft.component.type.EquippableComponent;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;

/** Надевает лучшую броню из инвентаря (по защите и прочности брони). */
public class AutoArmor extends Module {
    private static final EquipmentSlot[] SLOTS = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};
    private static final int[] ARMOR_SLOT_IDS = {5, 6, 7, 8};
    private final BoolSetting keepElytra = bool("Не снимать элитры", true);
    private int delay;

    public AutoArmor() { super("AutoArmor", Category.COMBAT, "Надевает лучшую броню из инвентаря"); }

    private static double score(ItemStack stack, EquipmentSlot slot) {
        EquippableComponent eq = stack.get(DataComponentTypes.EQUIPPABLE);
        if (eq == null || eq.slot() != slot || stack.isOf(Items.ELYTRA)) return -1;
        double s = 0.01;
        AttributeModifiersComponent mods = stack.getOrDefault(DataComponentTypes.ATTRIBUTE_MODIFIERS, AttributeModifiersComponent.DEFAULT);
        for (var entry : mods.modifiers()) {
            if (entry.attribute() == EntityAttributes.ARMOR) s += entry.modifier().value();
            else if (entry.attribute() == EntityAttributes.ARMOR_TOUGHNESS) s += entry.modifier().value() * 0.5;
        }
        return s;
    }

    @Override public void onTick() {
        if (mc.interactionManager == null || mc.currentScreen != null) return;
        if (--delay > 0) return;
        var handler = mc.player.playerScreenHandler;
        if (!handler.getCursorStack().isEmpty()) return;
        for (int a = 0; a < SLOTS.length; a++) {
            EquipmentSlot slot = SLOTS[a];
            ItemStack worn = mc.player.getEquippedStack(slot);
            if (keepElytra.get() && worn.isOf(Items.ELYTRA)) continue;
            double wornScore = worn.isEmpty() ? -1 : score(worn, slot);
            int bestSlot = -1;
            double bestScore = wornScore;
            for (int i = 9; i <= 44; i++) {
                double s = score(handler.getSlot(i).getStack(), slot);
                if (s > bestScore) { bestScore = s; bestSlot = i; }
            }
            if (bestSlot < 0) continue;
            int sync = handler.syncId;
            if (worn.isEmpty()) {
                mc.interactionManager.clickSlot(sync, bestSlot, 0, SlotActionType.QUICK_MOVE, mc.player);
            } else {
                // взять новую → положить в слот брони (старая окажется в курсоре) → вернуть старую на место новой
                mc.interactionManager.clickSlot(sync, bestSlot, 0, SlotActionType.PICKUP, mc.player);
                mc.interactionManager.clickSlot(sync, ARMOR_SLOT_IDS[a], 0, SlotActionType.PICKUP, mc.player);
                mc.interactionManager.clickSlot(sync, bestSlot, 0, SlotActionType.PICKUP, mc.player);
            }
            delay = 4;
            return;
        }
    }
}
