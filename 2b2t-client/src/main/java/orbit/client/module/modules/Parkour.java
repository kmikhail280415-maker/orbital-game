package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Прыгает в самый последний момент у края блока. */
public class Parkour extends Module {
    public Parkour() { super("Parkour", Category.MOVEMENT, "Прыжок точно с края блока"); }

    @Override public void onTick() {
        if (!mc.player.isOnGround() || mc.player.isSneaking() || mc.options.jumpKey.isPressed()) return;
        var below = mc.player.getBoundingBox().offset(0, -0.5, 0).expand(-0.001, 0, -0.001);
        if (mc.world.isSpaceEmpty(mc.player, below)) mc.player.jump();
    }
}
