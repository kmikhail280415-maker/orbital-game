package orbit.client.gui;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.world.World;
import orbit.client.OrbitClient;
import orbit.client.module.Module;
import orbit.client.module.ModuleManager;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffectUtil;
import net.minecraft.util.hit.EntityHitResult;
import orbit.client.module.modules.Aura;
import orbit.client.module.modules.PotionHud;
import orbit.client.module.modules.TargetHud;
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
        if (ModuleManager.on(TargetHud.class)) drawTarget(ctx, mc, tr, w, h);
        if (ModuleManager.on(PotionHud.class)) drawPotions(ctx, mc, tr, w, h);
        if (ModuleManager.on(QueueNotifier.class) && QueueNotifier.position >= 0) {
            ctx.drawTextWithShadow(tr, "Очередь §f" + QueueNotifier.position, 2, by, ACCENT);
        }
    }

    private static final String[] ROMAN = {"", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X"};

    private static void drawTarget(DrawContext ctx, MinecraftClient mc, TextRenderer tr, int w, int h) {
        LivingEntity t = Aura.target;
        if (t == null || !t.isAlive() || mc.player.distanceTo(t) > 10) {
            t = mc.crosshairTarget instanceof EntityHitResult hit && hit.getEntity() instanceof LivingEntity l ? l : null;
        }
        if (t == null || !t.isAlive()) return;
        int bw = 124, bh = 34, x = w / 2 - bw / 2, y = h / 2 + 18;
        Render2D.round(ctx, x, y, x + bw, y + bh, 6, 0xD0111117);
        Render2D.round(ctx, x, y, x + 2, y + bh, 1, ClickGuiScreen.ACCENT);
        String name = Render2D.trim(tr, t.getName().getString(), bw - 50);
        ctx.drawTextWithShadow(tr, name, x + 8, y + 6, 0xFFFFFFFF);
        String dist = String.format("%.1fм", mc.player.distanceTo(t));
        ctx.drawTextWithShadow(tr, "§7" + dist, x + bw - 6 - tr.getWidth(dist), y + 6, 0xFFFFFFFF);
        float hp = t.getHealth() + t.getAbsorptionAmount(), max = Math.max(1, t.getMaxHealth());
        float frac = Math.min(1, hp / max);
        int barX = x + 8, barW = bw - 16, barY = y + 22;
        Render2D.round(ctx, barX, barY, barX + barW, barY + 5, 2, 0xFF2E2E3C);
        int color = Render2D.lerpColor(0xFFFF4060, 0xFF4ADE80, frac);
        Render2D.round(ctx, barX, barY, barX + Math.max(4, Math.round(barW * frac)), barY + 5, 2, color);
        String hpText = String.format("%.1f", hp / 2) + " ❤";
        Render2D.smallText(ctx, tr, hpText, x + bw - 8 - (int) (tr.getWidth(hpText) * 0.7f), y + 15, 0xFFB8B8C6, 0.7f);
    }

    private static void drawPotions(DrawContext ctx, MinecraftClient mc, TextRenderer tr, int w, int h) {
        var effects = mc.player.getStatusEffects();
        if (effects.isEmpty()) return;
        int y = h - 14;
        float tickRate = mc.world.getTickManager().getTickRate();
        for (StatusEffectInstance e : effects) {
            String name = e.getEffectType().value().getName().getString();
            int amp = e.getAmplifier();
            if (amp > 0) name += " " + (amp < ROMAN.length ? ROMAN[amp] : Integer.toString(amp + 1));
            String time = StatusEffectUtil.getDurationText(e, 1f, tickRate).getString();
            String line = name + " §7" + time;
            int lw = tr.getWidth(line);
            int color = e.getEffectType().value().getColor() | 0xFF000000;
            ctx.fill(w - lw - 9, y - 2, w - 3, y + 9, 0xA0111117);
            ctx.fill(w - 3, y - 2, w - 1, y + 9, color);
            ctx.drawTextWithShadow(tr, line, w - lw - 6, y, 0xFFFFFFFF);
            y -= 11;
        }
    }
}
