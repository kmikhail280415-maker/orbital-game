package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Раз в 15 секунд подпрыгивает и чуть поворачивается, чтобы не кикнуло за AFK. */
public class AntiAFK extends Module {
    private int ticks;
    private boolean left;
    private final NumberSetting interval = number("Интервал, сек", 15, 5, 120, 1);

    public AntiAFK() { super("AntiAFK", Category.PLAYER, "Не даёт кикнуть за бездействие"); }

    @Override public void onTick() {
        if (++ticks < interval.getInt() * 20) return;
        ticks = 0;
        left = !left;
        mc.player.setYaw(mc.player.getYaw() + (left ? 15 : -15));
        if (mc.player.isOnGround()) mc.player.jump();
        mc.player.swingHand(net.minecraft.util.Hand.MAIN_HAND);
    }
}
