package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.OtherClientPlayerEntity;
import net.minecraft.entity.Entity;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.Freecam;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(Entity.class)
public abstract class EntityMixin {
    /** В Freecam мышь поворачивает камеру, а персонаж смотрит туда же, куда смотрел. */
    @Inject(method = "changeLookDirection", at = @At("HEAD"), cancellable = true)
    private void orbit$freecamLook(double dx, double dy, CallbackInfo ci) {
        if ((Object) this != MinecraftClient.getInstance().player) return;
        OtherClientPlayerEntity cam = ModuleManager.get(Freecam.class).camera();
        if (cam == null) return;
        cam.changeLookDirection(dx, dy);
        cam.setHeadYaw(cam.getYaw());
        ci.cancel();
    }
}
