package orbit.client.module.modules;

import net.minecraft.text.Text;
import orbit.client.module.ModuleManager;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Выходит с сервера, когда здоровья осталось 3 сердца или меньше. */
public class AutoLog extends Module {
    private final NumberSetting hearts = number("Сердца", 3, 1, 10, 0.5);

    private final orbit.client.setting.BoolSetting onPlayer = bool("Игрок рядом", false);

    public AutoLog() { super("AutoLog", Category.COMBAT, "Выход при низком HP или игроке рядом"); }

    @Override public void onTick() {
        if (mc.getNetworkHandler() == null || mc.player.getAbilities().creativeMode) return;
        float hp = mc.player.getHealth();
        if (hp <= 0) return;
        String reason = null;
        if (hp <= hearts.get() * 2) reason = "осталось " + String.format("%.1f", hp / 2) + " сердца";
        else if (onPlayer.get()) {
            for (var p : mc.world.getPlayers())
                if (p != mc.player && !AntiBot.isBot(p)) { reason = "рядом игрок " + p.getName().getString(); break; }
        }
        if (reason == null) return;
        ModuleManager.get(AutoReconnect.class).setEnabled(false);
        setEnabled(false);
        ModuleManager.save();
        mc.getNetworkHandler().getConnection().disconnect(
                Text.literal("[Orbit] AutoLog: " + reason));
    }
}
