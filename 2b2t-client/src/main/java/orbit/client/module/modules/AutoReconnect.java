package orbit.client.module.modules;

import net.minecraft.client.gui.screen.DisconnectedScreen;
import net.minecraft.client.gui.screen.TitleScreen;
import net.minecraft.client.gui.screen.multiplayer.ConnectScreen;
import net.minecraft.client.gui.screen.multiplayer.MultiplayerScreen;
import net.minecraft.client.network.ServerAddress;
import net.minecraft.client.network.ServerInfo;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

/** Переподключается к последнему серверу через 5 секунд после кика (полезно в очереди). */
public class AutoReconnect extends Module {
    private final NumberSetting delay = number("Задержка, сек", 5, 1, 60, 1);
    public static ServerInfo lastServer;
    private int timer = -1;

    public AutoReconnect() { super("AutoReconnect", Category.MISC, "Автоперезаход через 5 сек после кика"); }

    public int secondsLeft() { return timer < 0 ? -1 : (timer + 19) / 20; }

    /** Вызывается каждый клиентский тик, даже без мира. */
    public void clientTick() {
        if (!isEnabled() || lastServer == null || !(mc.currentScreen instanceof DisconnectedScreen)) {
            timer = -1;
            return;
        }
        if (timer < 0) timer = delay.getInt() * 20;
        if (--timer <= 0) {
            timer = -1;
            ServerInfo info = lastServer;
            ConnectScreen.connect(new MultiplayerScreen(new TitleScreen()), mc,
                    ServerAddress.parse(info.address), info, false, null);
        }
    }
}
