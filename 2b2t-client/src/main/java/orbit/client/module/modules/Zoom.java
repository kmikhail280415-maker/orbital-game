package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;

/** Приближение: держи клавишу «Зум» (по умолчанию C). Логика в GameRendererMixin. */
public class Zoom extends Module {
    public static boolean held;
    public Zoom() { super("Zoom", Category.RENDER, "Приближение на клавишу C (как подзорная труба)"); }
}
