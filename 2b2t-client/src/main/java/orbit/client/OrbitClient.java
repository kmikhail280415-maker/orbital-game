package orbit.client;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keybinding.v1.KeyBindingHelper;
import net.fabricmc.fabric.api.client.message.v1.ClientReceiveMessageEvents;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayConnectionEvents;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.option.KeyBinding;
import net.minecraft.client.util.InputUtil;
import net.minecraft.util.Identifier;
import orbit.client.gui.ClickGuiScreen;
import orbit.client.gui.Hud;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.AutoReconnect;
import orbit.client.module.modules.Freecam;
import orbit.client.module.modules.QueueNotifier;
import org.lwjgl.glfw.GLFW;

public class OrbitClient implements ClientModInitializer {
    public static final String NAME = "Orbit";

    @Override
    public void onInitializeClient() {
        ModuleManager.init();

        KeyBinding guiKey = KeyBindingHelper.registerKeyBinding(new KeyBinding(
                "key.orbit-client.gui", InputUtil.Type.KEYSYM, GLFW.GLFW_KEY_RIGHT_SHIFT,
                KeyBinding.Category.create(Identifier.of("orbit-client", "main"))));

        ClientTickEvents.END_CLIENT_TICK.register(client -> {
            while (guiKey.wasPressed()) client.setScreen(new ClickGuiScreen());
            ModuleManager.get(AutoReconnect.class).clientTick();
            if (client.player != null) ModuleManager.tick();
        });

        ClientPlayConnectionEvents.JOIN.register((handler, sender, client) -> {
            if (client.getCurrentServerEntry() != null) AutoReconnect.lastServer = client.getCurrentServerEntry();
            ModuleManager.get(QueueNotifier.class).reset();
            ModuleManager.get(Freecam.class).setEnabled(false);
        });

        ClientReceiveMessageEvents.GAME.register((message, overlay) -> {
            QueueNotifier q = ModuleManager.get(QueueNotifier.class);
            if (q.isEnabled()) q.onMessage(message);
        });

        HudRenderCallback.EVENT.register(Hud::render);
    }
}
