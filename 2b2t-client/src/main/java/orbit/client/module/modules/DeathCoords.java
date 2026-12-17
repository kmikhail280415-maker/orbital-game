package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Пишет в чат координаты смерти. */
public class DeathCoords extends Module {
    private boolean reported;

    public DeathCoords() { super("DeathCoords", Category.MISC, "Координаты смерти в чат"); }

    @Override public void onTick() {
        if (mc.player.getHealth() > 0) { reported = false; return; }
        if (reported) return;
        reported = true;
        chat("§cСмерть: §f" + mc.player.getBlockX() + " " + mc.player.getBlockY() + " " + mc.player.getBlockZ()
                + " §7(" + mc.world.getRegistryKey().getValue().getPath() + ")");
    }
}
