package orbit.client.module.modules;

import com.mojang.authlib.GameProfile;
import net.minecraft.client.network.OtherClientPlayerEntity;
import net.minecraft.client.option.Perspective;
import net.minecraft.util.math.Vec3d;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

import java.util.UUID;

/**
 * Камера отделяется от персонажа и летает сквозь блоки; сам персонаж стоит на месте.
 * Ввод персонажа обнуляется в KeyboardInputMixin, мышь крутит камеру через EntityMixin.
 */
public class Freecam extends Module {
    private final NumberSetting speed = number("Скорость", 1.0, 0.1, 5, 0.1);
    private OtherClientPlayerEntity camera;
    private Perspective savedPerspective;

    public Freecam() { super("Freecam", Category.RENDER, "Свободная камера сквозь стены, персонаж стоит"); }

    public OtherClientPlayerEntity camera() { return isEnabled() ? camera : null; }

    @Override public void onEnable() {
        if (mc.player == null || mc.world == null) { setEnabled(false); return; }
        camera = new OtherClientPlayerEntity(mc.world, new GameProfile(UUID.randomUUID(), "Freecam"));
        camera.refreshPositionAndAngles(mc.player.getX(), mc.player.getY(), mc.player.getZ(),
                mc.player.getYaw(), mc.player.getPitch());
        camera.setHeadYaw(mc.player.getYaw());
        camera.noClip = true;
        savedPerspective = mc.options.getPerspective();
        mc.options.setPerspective(Perspective.FIRST_PERSON);
        mc.setCameraEntity(camera);
    }

    @Override public void onDisable() {
        if (mc.player != null) mc.setCameraEntity(mc.player);
        if (savedPerspective != null) mc.options.setPerspective(savedPerspective);
        camera = null;
    }

    @Override public void onTick() {
        if (camera == null || camera.getEntityWorld() != mc.world) { setEnabled(false); return; }

        double forward = 0, strafe = 0, up = 0;
        if (mc.options.forwardKey.isPressed()) forward++;
        if (mc.options.backKey.isPressed()) forward--;
        if (mc.options.leftKey.isPressed()) strafe++;
        if (mc.options.rightKey.isPressed()) strafe--;
        if (mc.options.jumpKey.isPressed()) up++;
        if (mc.options.sneakKey.isPressed()) up--;
        double speed = this.speed.get() * (mc.options.sprintKey.isPressed() ? 2 : 1);

        Vec3d move = ElytraFly.horizontal(camera.getYaw(), forward, strafe, speed).add(0, up * speed, 0);
        camera.lastX = camera.getX();
        camera.lastY = camera.getY();
        camera.lastZ = camera.getZ();
        camera.lastRenderX = camera.getX();
        camera.lastRenderY = camera.getY();
        camera.lastRenderZ = camera.getZ();
        camera.setPosition(camera.getX() + move.x, camera.getY() + move.y, camera.getZ() + move.z);
    }
}
