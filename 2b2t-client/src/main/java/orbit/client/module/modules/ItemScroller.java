package orbit.client.module.modules;

import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.client.util.InputUtil;
import net.minecraft.screen.slot.SlotActionType;
import orbit.client.mixin.HandledScreenAccessor;
import org.lwjgl.glfw.GLFW;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Зажми Shift + ЛКМ и води мышью по слотам — предметы перекидываются сами. */
public class ItemScroller extends Module {
    private final NumberSetting delay = number("Задержка, тики", 0, 0, 5, 1);
    private int timer;

    public ItemScroller() { super("ItemScroller", Category.PLAYER, "Shift+ЛКМ по слотам — быстрый перенос"); }

    @Override public void onTick() {
        if (!(mc.currentScreen instanceof HandledScreen<?> screen) || mc.interactionManager == null) return;
        if (timer > 0) { timer--; return; }
        long w = mc.getWindow().getHandle();
        boolean shift = InputUtil.isKeyPressed(mc.getWindow(), GLFW.GLFW_KEY_LEFT_SHIFT);
        if (!shift || GLFW.glfwGetMouseButton(w, GLFW.GLFW_MOUSE_BUTTON_LEFT) != GLFW.GLFW_PRESS) return;
        var slot = ((HandledScreenAccessor) screen).orbit$focusedSlot();
        if (slot == null || !slot.hasStack()) return;
        mc.interactionManager.clickSlot(screen.getScreenHandler().syncId, slot.id, 0, SlotActionType.QUICK_MOVE, mc.player);
        timer = delay.getInt();
    }
}
