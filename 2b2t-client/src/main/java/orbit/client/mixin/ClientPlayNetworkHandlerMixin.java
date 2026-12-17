package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ClientPlayNetworkHandler;
import net.minecraft.network.packet.s2c.play.EntityVelocityUpdateS2CPacket;
import net.minecraft.network.packet.s2c.play.ExplosionS2CPacket;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.Velocity;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(ClientPlayNetworkHandler.class)
public abstract class ClientPlayNetworkHandlerMixin {
    @Inject(method = "onEntityVelocityUpdate", at = @At("HEAD"), cancellable = true)
    private void orbit$velocity(EntityVelocityUpdateS2CPacket packet, CallbackInfo ci) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (!ModuleManager.on(Velocity.class) || mc.player == null) return;
        if (packet.getEntityId() == mc.player.getId() && mc.isOnThread()) ci.cancel();
    }

    @Inject(method = "onExplosion", at = @At("HEAD"), cancellable = true)
    private void orbit$explosion(ExplosionS2CPacket packet, CallbackInfo ci) {
        MinecraftClient mc = MinecraftClient.getInstance();
        // Пакет без отбрасывания игрока не отменяем — частицы и звук остаются при выключенном модуле
        if (ModuleManager.on(Velocity.class) && mc.isOnThread() && packet.playerKnockback().isPresent()) ci.cancel();
    }
}
