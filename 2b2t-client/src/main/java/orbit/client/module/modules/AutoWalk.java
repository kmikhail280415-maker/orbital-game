package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

public class AutoWalk extends Module {
    public AutoWalk() { super("AutoWalk", Category.MOVEMENT, "Идёт вперёд сам (для дальних путей)"); }

    @Override public void onTick() { mc.options.forwardKey.setPressed(true); }
    @Override public void onDisable() { mc.options.forwardKey.setPressed(false); }
}
