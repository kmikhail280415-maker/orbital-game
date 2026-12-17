package orbit.client.module.modules;

import net.minecraft.client.gui.screen.ingame.GenericContainerScreen;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.gui.screen.ingame.ShulkerBoxScreen;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** Забирает всё из сундука или шалкера в инвентарь и закрывает его. */
public class ChestStealer extends Module {
    private int delay;

    public ChestStealer() { super("ChestStealer", Category.PLAYER, "Забирает всё из открытого сундука"); }

    @Override public void onTick() {
        if (!(mc.currentScreen instanceof GenericContainerScreen || mc.currentScreen instanceof ShulkerBoxScreen)) return;
        if (mc.interactionManager == null || --delay > 0) return;
        var handler = ((HandledScreen<?>) mc.currentScreen).getScreenHandler();
        int containerSlots = handler.slots.size() - 36;
        for (int i = 0; i < containerSlots; i++) {
            if (!handler.getSlot(i).getStack().isEmpty()) {
                mc.interactionManager.clickSlot(handler.syncId, i, 0, SlotActionType.QUICK_MOVE, mc.player);
                delay = 2;
                return;
            }
        }
        mc.player.closeHandledScreen();
    }
}
