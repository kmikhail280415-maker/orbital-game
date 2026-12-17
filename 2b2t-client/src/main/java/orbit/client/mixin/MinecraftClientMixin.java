package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.entity.Entity;
import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.mob.Monster;
import net.minecraft.entity.player.PlayerEntity;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.FastPlace;
import orbit.client.module.modules.ItemESP;
import orbit.client.module.modules.MobESP;
import orbit.client.module.modules.PlayerESP;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(MinecraftClient.class)
public abstract class MinecraftClientMixin {
    @Shadow private int itemUseCooldown;

    @Inject(method = "hasOutline", at = @At("HEAD"), cancellable = true)
    private void orbit$esp(Entity entity, CallbackInfoReturnable<Boolean> cir) {
        MinecraftClient mc = (MinecraftClient) (Object) this;
        if (entity == mc.player || orbit.client.module.modules.AntiBot.isBot(entity)) return;
        if ((entity instanceof PlayerEntity && ModuleManager.on(PlayerESP.class))
                || (entity instanceof Monster && ModuleManager.on(MobESP.class))
                || (entity instanceof ItemEntity && ModuleManager.on(ItemESP.class)))
            cir.setReturnValue(true);
    }

    @Inject(method = "tick", at = @At("HEAD"))
    private void orbit$fastPlace(CallbackInfo ci) {
        if (ModuleManager.on(FastPlace.class) && itemUseCooldown > 0) itemUseCooldown = 0;
    }
}
