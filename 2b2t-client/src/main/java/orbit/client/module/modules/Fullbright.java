package orbit.client.module.modules;

import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import orbit.client.module.Category;
import orbit.client.module.Module;

public class Fullbright extends Module {
    public Fullbright() { super("Fullbright", Category.RENDER, "Видно в темноте (клиентское ночное зрение)"); }

    @Override public void onTick() {
        if (mc.player != null)
            mc.player.addStatusEffect(new StatusEffectInstance(StatusEffects.NIGHT_VISION, 420, 0, false, false));
    }

    @Override public void onDisable() {
        if (mc.player != null) mc.player.removeStatusEffect(StatusEffects.NIGHT_VISION);
    }
}
