package orbit.client.module.modules;

import net.minecraft.client.world.ClientWorld;
import net.minecraft.entity.player.PlayerEntity;

import java.util.HashMap;
import java.util.Map;
import java.util.UUID;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** Пишет в чат, когда игрок входит в зону прорисовки или уходит из неё. */
public class VisualRange extends Module {
    private final Map<UUID, String> seen = new HashMap<>();
    private ClientWorld world;

    public VisualRange() { super("VisualRange", Category.MISC, "Сообщает, когда рядом появился игрок"); }

    @Override public void onEnable() { seen.clear(); world = null; }

    @Override public void onTick() {
        boolean silent = world != mc.world;   // после входа в мир не спамим всеми, кто уже рядом
        if (silent) { seen.clear(); world = mc.world; }
        Map<UUID, String> now = new HashMap<>();
        for (PlayerEntity p : mc.world.getPlayers()) {
            if (p == mc.player || AntiBot.isBot(p)) continue;
            now.put(p.getUuid(), p.getName().getString());
            if (!silent && !seen.containsKey(p.getUuid()))
                chat("§c" + p.getName().getString() + " §7появился рядом §8(" + p.getBlockX() + " " + p.getBlockY() + " " + p.getBlockZ() + ")");
        }
        if (!silent) for (var e : seen.entrySet())
            if (!now.containsKey(e.getKey())) chat("§a" + e.getValue() + " §7ушёл");
        seen.clear();
        seen.putAll(now);
    }
}
