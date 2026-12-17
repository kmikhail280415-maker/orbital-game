package orbit.client.gui;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.world.World;
import orbit.client.OrbitClient;
import orbit.client.module.Module;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.CoordsHud;
import orbit.client.module.modules.QueueNotifier;

import java.util.Comparator;
import java.util.List;

public final class Hud {
    private static final int ACCENT = 0xFF7F5CFF;

    public static void render(DrawContext ctx, RenderTickCounter tick) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.player == null || mc.options.hudHidden || mc.getDebugHud().shouldShowDebugHud()) return;
        TextRenderer tr = mc.textRenderer;
        int w = ctx.getScaledWindowWidth();
        int h = ctx.getScaledWindowHeight();

        ctx.drawTextWithShadow(tr, OrbitClient.NAME + " §7" + mc.getCurrentFps() + " FPS", 2, 2, ACCENT);

        // Список включённых модулей справа сверху
        List<Module> on = ModuleManager.all().stream().filter(Module::isEnabled)
                .sorted(Comparator.comparingInt((Module m) -> tr.getWidth(m.getName())).reversed()).toList();
        int y = 2;
        for (Module m : on) {
            int tw = tr.getWidth(m.getName());
            ctx.fill(w - tw - 5, y - 1, w, y + 10, 0x90000000);
            ctx.fill(w - 1, y - 1, w, y + 10, ACCENT);
            ctx.drawTextWithShadow(tr, m.getName(), w - tw - 3, y, 0xFFFFFFFF);
            y += 11;
        }

        int by = h - 12;
        if (ModuleManager.on(CoordsHud.class)) {
            double x = mc.player.getX(), py = mc.player.getY(), z = mc.player.getZ();
            boolean nether = mc.world.getRegistryKey() == World.NETHER;
            double f = nether ? 8 : 0.125;
            String main = String.format("XYZ §f%.1f %.1f %.1f", x, py, z);
            String other = String.format("%s §f%.1f %.1f", nether ? "Обычный мир" : "Ад", x * f, z * f);
            ctx.drawTextWithShadow(tr, other, 2, by, ACCENT);
            by -= 10;
            ctx.drawTextWithShadow(tr, main, 2, by, ACCENT);
            by -= 10;
        }
        if (ModuleManager.on(QueueNotifier.class) && QueueNotifier.position >= 0) {
            ctx.drawTextWithShadow(tr, "Очередь §f" + QueueNotifier.position, 2, by, ACCENT);
        }
    }
}
