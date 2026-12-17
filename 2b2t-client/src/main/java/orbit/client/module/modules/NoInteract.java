package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Не открывает сундуки, печки, кровати и т. п. по ПКМ, а использует предмет в руке (жемчуг, еду, зелья). Логика в ClientPlayerInteractionManagerMixin. */
public class NoInteract extends Module {
    public final BoolSetting onlyWithItem = bool("Только с предметом", true);

    public NoInteract() { super("NoInteract", Category.PLAYER, "ПКМ по сундуку использует предмет в руке"); }
}
