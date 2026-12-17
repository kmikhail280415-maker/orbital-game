package orbit.client.module.modules;

import net.minecraft.client.gui.screen.DeathScreen;
import orbit.client.module.Category;
import orbit.client.module.Module;

public class AutoRespawn extends Module {
    public AutoRespawn() { super("AutoRespawn", Category.PLAYER, "Сразу возрождается после смерти"); }

    @Override public void onTick() {
        if (mc.currentScreen instanceof DeathScreen) {
            mc.player.requestRespawn();
            mc.setScreen(null);
        }
    }
}
