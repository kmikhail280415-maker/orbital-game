package orbit.client.module.modules;

import net.minecraft.entity.Entity;
import net.minecraft.entity.player.PlayerEntity;
import orbit.client.module.ModuleManager;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Скрывает фальшивых игроков (ботов античита): их нет в списке игроков (Tab). */
public class AntiBot extends Module {
    public AntiBot() { super("AntiBot", Category.COMBAT, "Игнорирует ботов, которых нет в Tab"); }

    public static boolean isBot(Entity e) {
        if (!(e instanceof PlayerEntity p) || !ModuleManager.on(AntiBot.class)) return false;
        return mc.getNetworkHandler() != null && mc.getNetworkHandler().getPlayerListEntry(p.getUuid()) == null;
    }
}
