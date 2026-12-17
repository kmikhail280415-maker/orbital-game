package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.hud.InGameHud;
import net.minecraft.entity.player.PlayerEntity;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.Freecam;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(InGameHud.class)
public abstract class InGameHudMixin {
    /** В Freecam хотбар, здоровье и голод показываются от настоящего персонажа, а не от камеры. */
    @Inject(method = "getCameraPlayer", at = @At("HEAD"), cancellable = true)
    private void orbit$realPlayer(CallbackInfoReturnable<PlayerEntity> cir) {
        if (ModuleManager.on(Freecam.class) && MinecraftClient.getInstance().player != null)
            cir.setReturnValue(MinecraftClient.getInstance().player);
    }

    /** С PotionHud ванильные иконки эффектов справа сверху не нужны и мешают списку модулей. */
    @Inject(method = "renderStatusEffectOverlay", at = @At("HEAD"), cancellable = true)
    private void orbit$hideVanillaEffects(net.minecraft.client.gui.DrawContext ctx, net.minecraft.client.render.RenderTickCounter tick,
                                          org.spongepowered.asm.mixin.injection.callback.CallbackInfo ci) {
        if (ModuleManager.on(orbit.client.module.modules.PotionHud.class)) ci.cancel();
    }
}
