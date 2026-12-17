package orbit.client.module.modules;


import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Отвечает серверу «пак загружен», не скачивая его. Логика в ClientCommonNetworkHandlerMixin. */
public class NoServerPack extends Module {
    public NoServerPack() { super("NoServerPack", Category.MISC, "Не качает ресурс-пак сервера"); }
}
