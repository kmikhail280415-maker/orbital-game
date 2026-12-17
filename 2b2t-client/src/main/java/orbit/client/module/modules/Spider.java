package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Лезет вверх по стенам, если упереться в них и идти вперёд. */
public class Spider extends Module {
    public Spider() { super("Spider", Category.MOVEMENT, "Лазанье по стенам"); }

    @Override public void onTick() {
        if (!mc.player.horizontalCollision || mc.player.forwardSpeed <= 0) return;
        var v = mc.player.getVelocity();
        mc.player.setVelocity(v.x, 0.2, v.z);
    }
}
