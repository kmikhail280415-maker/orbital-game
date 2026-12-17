package orbit.client.module.modules;

import orbit.client.module.Category;
import orbit.client.module.Module;

/** Убирает отбрасывание; логика в ClientPlayNetworkHandlerMixin. */
public class Velocity extends Module {
    public Velocity() { super("Velocity", Category.COMBAT, "Без отбрасывания от ударов и взрывов"); }
}
