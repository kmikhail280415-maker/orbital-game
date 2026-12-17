package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Ставит блоки без задержки. Логика в MinecraftClientMixin. */
public class FastPlace extends Module {
    public FastPlace() { super("FastPlace", Category.PLAYER, "Быстрая установка блоков"); }
}
