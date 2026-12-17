package orbit.client.mixin;

import net.minecraft.client.world.ClientWorld;
import net.minecraft.world.World;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.NoWeather;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(World.class)
public abstract class WorldMixin {
    @Inject(method = {"getRainGradient", "getThunderGradient"}, at = @At("HEAD"), cancellable = true)
    private void orbit$noWeather(float delta, CallbackInfoReturnable<Float> cir) {
        if ((Object) this instanceof ClientWorld && ModuleManager.on(NoWeather.class)) cir.setReturnValue(0f);
    }
}
