package orbit.client.module.modules;

import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.minecraft.client.gui.screen.ChatScreen;
import net.minecraft.client.gui.screen.ingame.AbstractSignEditScreen;
import net.minecraft.client.gui.screen.ingame.AnvilScreen;
import net.minecraft.client.gui.screen.ingame.BookEditScreen;
import net.minecraft.client.gui.widget.TextFieldWidget;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Можно ходить с открытым инвентарём, сундуком или меню клиента. */
public class ScreenWalk extends Module {
    public ScreenWalk() { super("ScreenWalk", Category.MOVEMENT, "Ходьба с открытым инвентарём"); }

    @Override public void onTick() {
        var s = mc.currentScreen;
        if (s == null || s instanceof ChatScreen || s instanceof AbstractSignEditScreen || s instanceof AnvilScreen
                || s instanceof BookEditScreen || s.getFocused() instanceof TextFieldWidget) return;
        KeyBinding[] keys = {mc.options.forwardKey, mc.options.backKey, mc.options.leftKey, mc.options.rightKey,
                mc.options.jumpKey, mc.options.sprintKey};
        for (KeyBinding k : keys) {
            InputUtil.Key bound = KeyBindingHelper.getBoundKeyOf(k);
            if (bound.getCategory() == InputUtil.Type.KEYSYM)
                k.setPressed(InputUtil.isKeyPressed(mc.getWindow(), bound.getCode()));
        }
    }
}
