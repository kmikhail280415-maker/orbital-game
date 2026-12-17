package orbit.client.gui;

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.tooltip.Tooltip;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.text.Text;
import orbit.client.module.Module;
import orbit.client.module.ModuleManager;

public class ClickGuiScreen extends Screen {
    public ClickGuiScreen() { super(Text.literal("Orbit Client")); }

    @Override
    protected void init() {
        int bw = 160, bh = 20, gap = 4;
        int total = ModuleManager.all().size();
        int cols = 2;
        int rows = (total + cols - 1) / cols;
        int startX = width / 2 - (cols * bw + gap) / 2;
        int startY = height / 2 - (rows * (bh + gap)) / 2 + 10;
        for (int i = 0; i < total; i++) {
            Module m = ModuleManager.all().get(i);
            int x = startX + (i % cols) * (bw + gap);
            int y = startY + (i / cols) * (bh + gap);
            addDrawableChild(ButtonWidget.builder(label(m), b -> {
                        m.toggle();
                        b.setMessage(label(m));
                        ModuleManager.save();
                    }).dimensions(x, y, bw, bh)
                    .tooltip(Tooltip.of(Text.literal(m.getDescription())))
                    .build());
        }
    }

    private static Text label(Module m) {
        return Text.literal((m.isEnabled() ? "§a● " : "§7○ ") + m.getName());
    }

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int rows = (ModuleManager.all().size() + 1) / 2;
        int top = height / 2 - (rows * 24) / 2 - 6;
        ctx.drawCenteredTextWithShadow(textRenderer, "§lOrbit Client §7— Right Shift", width / 2, top, 0xFF7F5CFF);
    }

    @Override
    public boolean shouldPause() { return false; }
}
