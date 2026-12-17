package orbit.client.mixin;

import net.minecraft.client.input.Input;
import net.minecraft.client.input.KeyboardInput;
import net.minecraft.util.PlayerInput;
import net.minecraft.util.math.Vec2f;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.Freecam;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

@Mixin(KeyboardInput.class)
public abstract class KeyboardInputMixin extends Input {
    /** В Freecam клавиши двигают камеру, а не персонажа. */
    @Inject(method = "tick", at = @At("TAIL"))
    private void orbit$freezeInFreecam(CallbackInfo ci) {
        if (ModuleManager.on(Freecam.class)) {
            this.playerInput = PlayerInput.DEFAULT;
            this.movementVector = Vec2f.ZERO;
        }
    }
}
