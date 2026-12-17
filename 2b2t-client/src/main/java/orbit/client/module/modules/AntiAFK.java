package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Раз в 15 секунд подпрыгивает и чуть поворачивается, чтобы не кикнуло за AFK. */
public class AntiAFK extends Module {
    private int ticks;
    private boolean left;

    public AntiAFK() { super("AntiAFK", Category.PLAYER, "Не даёт кикнуть за бездействие"); }

    @Override public void onTick() {
        if (++ticks < 300) return;
        ticks = 0;
        left = !left;
        mc.player.setYaw(mc.player.getYaw() + (left ? 15 : -15));
        if (mc.player.isOnGround()) mc.player.jump();
        mc.player.swingHand(net.minecraft.util.Hand.MAIN_HAND);
    }
}
