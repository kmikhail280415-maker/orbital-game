package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Каждый удар — критический: перед атакой отправляется маленький «подскок». Логика в ClientPlayerInteractionManagerMixin. */
public class Criticals extends Module {
    public Criticals() { super("Criticals", Category.COMBAT, "Каждый удар с земли — критический"); }
}
