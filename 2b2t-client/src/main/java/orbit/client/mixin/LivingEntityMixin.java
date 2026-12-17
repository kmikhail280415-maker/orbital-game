package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.entity.LivingEntity;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.SwingAnimation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(LivingEntity.class)
public abstract class LivingEntityMixin {
    @Inject(method = "getHandSwingDuration", at = @At("RETURN"), cancellable = true)
    private void orbit$slowSwing(CallbackInfoReturnable<Integer> cir) {
        if ((Object) this != MinecraftClient.getInstance().player) return;
        SwingAnimation s = ModuleManager.get(SwingAnimation.class);
        if (s.isEnabled()) cir.setReturnValue(Math.round(cir.getReturnValueI() * s.slowness.getF()));
    }
}
