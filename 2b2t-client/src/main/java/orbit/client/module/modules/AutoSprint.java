package orbit.client.module.modules;

import orbit.client.module.Category;
import orbit.client.module.Module;

public class AutoSprint extends Module {
    public AutoSprint() { super("AutoSprint", Category.MOVEMENT, "Всегда бежать при движении вперёд"); }

    @Override public void onTick() {
        if (mc.player == null) return;
        if (mc.player.forwardSpeed > 0 && !mc.player.horizontalCollision && !mc.player.isSneaking()
                && mc.player.getHungerManager().getFoodLevel() > 6)
            mc.player.setSprinting(true);
    }
}
