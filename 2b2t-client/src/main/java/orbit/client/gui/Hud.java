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
    private static final int ACCENT = 0xFFC084FC;

    public static void render(DrawContext ctx, RenderTickCounter tick) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.player == null || mc.options.hudHidden || mc.getDebugHud().shouldShowDebugHud()) return;
        TextRenderer tr = mc.textRenderer;
        int w = ctx.getScaledWindowWidth();
        int h = ctx.getScaledWindowHeight();

        // водяной знак
        int ping = mc.getNetworkHandler() != null && mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid()) != null
                ? mc.getNetworkHandler().getPlayerListEntry(mc.player.getUuid()).getLatency() : 0;
        String info = " §7| §f" + mc.getCurrentFps() + " fps §7| §f" + ping + " ms";
        int ww = tr.getWidth(OrbitClient.NAME + info) + 10;
        Render2D.round(ctx, 3, 3, 3 + ww, 17, 4, 0xC0111117);
        Render2D.round(ctx, 3, 3, 5, 17, 1, ClickGuiScreen.ACCENT);
        ctx.drawTextWithShadow(tr, OrbitClient.NAME, 9, 6, 0xFFC084FC);
        ctx.drawTextWithShadow(tr, info, 9 + tr.getWidth(OrbitClient.NAME), 6, 0xFFFFFFFF);

        // список включённых модулей справа сверху, цвет плавно переливается
        List<Module> on = ModuleManager.all().stream().filter(Module::isEnabled)
                .sorted(Comparator.comparingInt((Module m) -> tr.getWidth(m.getName())).reversed()).toList();
        int y = 3;
        long t = System.currentTimeMillis();
        for (int i = 0; i < on.size(); i++) {
            Module m = on.get(i);
            int tw = tr.getWidth(m.getName());
            float wave = (float) (Math.sin((t / 600.0) - i * 0.45) * 0.5 + 0.5);
            int color = Render2D.lerpColor(ClickGuiScreen.ACCENT, 0xFFC084FC, wave);
            ctx.fill(w - tw - 9, y, w - 3, y + 11, 0xA0111117);
            ctx.fill(w - 3, y, w - 1, y + 11, color);
            ctx.drawTextWithShadow(tr, m.getName(), w - tw - 6, y + 2, color);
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
