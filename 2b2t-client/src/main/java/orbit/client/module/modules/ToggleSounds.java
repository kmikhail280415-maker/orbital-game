package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Щелчок при включении и выключении модулей. */
public class ToggleSounds extends Module {
    public final NumberSetting volume = number("Громкость", 0.6, 0.1, 1, 0.1);

    public ToggleSounds() { super("ToggleSounds", Category.MISC, "Звук при включении модулей"); }
}
