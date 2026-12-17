package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Бросая заряд ветра, сам смотрит под ноги и прыгает — улетаешь на максимальную высоту. Логика в ClientPlayerInteractionManagerMixin. */
public class WindHop extends Module {
    private float restorePitch = Float.NaN;

    public WindHop() { super("WindHop", Category.MOVEMENT, "Прыжок на заряде ветра на максимум"); }

    public void beforeThrow() {
        if (mc.player == null || !mc.player.isOnGround()) return;
        restorePitch = mc.player.getPitch();
        mc.player.setPitch(90);
        mc.player.jump();
    }

    @Override public void onTick() {
        if (!Float.isNaN(restorePitch)) { mc.player.setPitch(restorePitch); restorePitch = Float.NaN; }
    }
}
