package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Не даёт упасть с края блока, как будто зажат Shift. Логика в PlayerEntityMixin. */
public class SafeWalk extends Module {
    public SafeWalk() { super("SafeWalk", Category.MOVEMENT, "Не падаешь с края блока"); }
}
