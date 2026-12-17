package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Замедляет анимацию взмаха руки — плавные «шведские» удары. Логика в LivingEntityMixin. */
public class SwingAnimation extends Module {
    public final NumberSetting slowness = number("Замедление", 2, 1, 5, 0.5);

    public SwingAnimation() { super("SwingAnimation", Category.RENDER, "Медленная плавная анимация удара"); }
}
