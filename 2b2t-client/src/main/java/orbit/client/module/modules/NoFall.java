package orbit.client.module.modules;

import net.minecraft.network.packet.c2s.play.PlayerMoveC2SPacket;
import orbit.client.module.Category;
import orbit.client.module.Module;

public class NoFall extends Module {
    public NoFall() { super("NoFall", Category.MOVEMENT, "Убирает урон от падения"); }

    @Override public void onTick() {
        if (mc.player == null || mc.getNetworkHandler() == null) return;
        if (mc.player.isGliding() || mc.player.getAbilities().creativeMode) return;
        if (mc.player.fallDistance > 2.5f) {
            mc.getNetworkHandler().sendPacket(new PlayerMoveC2SPacket.OnGroundOnly(true, mc.player.horizontalCollision));
            mc.player.fallDistance = 0;
        }
    }
}
