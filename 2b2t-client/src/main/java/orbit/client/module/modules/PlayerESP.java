package orbit.client.module.modules;

import orbit.client.module.Category;
import orbit.client.module.Module;

/** Подсветка игроков сквозь стены; логика в MinecraftClientMixin. */
public class PlayerESP extends Module {
    public PlayerESP() { super("PlayerESP", Category.RENDER, "Подсветка других игроков сквозь стены"); }
}
