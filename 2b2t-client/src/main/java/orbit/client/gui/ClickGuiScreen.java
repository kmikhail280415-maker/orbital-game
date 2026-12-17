package orbit.client.gui;

import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.input.KeyInput;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.module.ModuleManager;
import org.lwjgl.glfw.GLFW;

/**
 * Меню в виде панелей по категориям.
 * ЛКМ — вкл/выкл, ПКМ — назначить клавишу (Esc/Backspace/Delete — убрать бинд).
 */
public class ClickGuiScreen extends Screen {
    private static final int ACCENT = 0xFF7F5CFF;
    private static final int ROW = 13, HEADER = 15, GAP = 4;
    private Module binding;

    public ClickGuiScreen() { super(Text.literal("Orbit Client")); }

    private int panelWidth() {
        int cats = Category.values().length;
        return Math.min(112, (width - 8 - GAP * (cats - 1)) / cats);
    }

    private int panelX(int index) {
        int cats = Category.values().length, w = panelWidth();
        int total = cats * w + (cats - 1) * GAP;
        return (width - total) / 2 + index * (w + GAP);
    }

    private static final int TOP = 22;

    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        super.render(ctx, mouseX, mouseY, delta);
        int w = panelWidth();
        Module hovered = null;
        ctx.drawCenteredTextWithShadow(textRenderer, "§lOrbit Client", width / 2, 6, ACCENT);

        Category[] cats = Category.values();
        for (int c = 0; c < cats.length; c++) {
            int x = panelX(c);
            var mods = ModuleManager.byCategory(cats[c]);
            int bottom = TOP + HEADER + mods.size() * ROW;
            ctx.fill(x, TOP, x + w, TOP + HEADER, ACCENT);
            ctx.drawCenteredTextWithShadow(textRenderer, cats[c].title, x + w / 2, TOP + 4, 0xFFFFFFFF);
            ctx.fill(x, TOP + HEADER, x + w, bottom, 0xC0101018);

            for (int i = 0; i < mods.size(); i++) {
                Module m = mods.get(i);
                int y = TOP + HEADER + i * ROW;
                boolean hover = mouseX >= x && mouseX < x + w && mouseY >= y && mouseY < y + ROW;
                if (hover) hovered = m;
                if (m.isEnabled()) ctx.fill(x, y, x + 2, y + ROW, ACCENT);
                if (hover) ctx.fill(x, y, x + w, y + ROW, 0x30FFFFFF);
                int color = m.isEnabled() ? 0xFFFFFFFF : 0xFF8A8A99;
                ctx.drawTextWithShadow(textRenderer, m.getName(), x + 5, y + 3, color);

                String right = m == binding ? "§e..." : (m.key >= 0 ? "§7" + keyName(m.key) : "");
                if (!right.isEmpty())
                    ctx.drawTextWithShadow(textRenderer, right, x + w - 3 - textRenderer.getWidth(right), y + 3, 0xFFFFFFFF);
            }
        }

        String hint = binding != null
                ? "§eНажми клавишу для §f" + binding.getName() + "§e (Esc — убрать бинд)"
                : hovered != null ? "§f" + hovered.getDescription()
                : "§7ЛКМ — вкл/выкл   ПКМ — бинд клавиши   Right Shift — это меню";
        ctx.drawCenteredTextWithShadow(textRenderer, hint, width / 2, height - 14, 0xFFFFFFFF);
    }

    private static String keyName(int key) {
        String s = InputUtil.Type.KEYSYM.createFromCode(key).getLocalizedText().getString();
        return s.length() > 6 ? s.substring(0, 6) : s.toUpperCase();
    }

    private Module moduleAt(double mx, double my) {
        int w = panelWidth();
        Category[] cats = Category.values();
        for (int c = 0; c < cats.length; c++) {
            int x = panelX(c);
            if (mx < x || mx >= x + w) continue;
            var mods = ModuleManager.byCategory(cats[c]);
            int i = (int) Math.floor((my - TOP - HEADER) / ROW);
            if (my >= TOP + HEADER && i >= 0 && i < mods.size()) return mods.get(i);
        }
        return null;
    }

    @Override
    public boolean mouseClicked(Click click, boolean doubled) {
        Module m = moduleAt(click.x(), click.y());
        if (m == null) { binding = null; return super.mouseClicked(click, doubled); }
        if (click.button() == GLFW.GLFW_MOUSE_BUTTON_LEFT) {
            m.toggle();
            ModuleManager.save();
        } else if (click.button() == GLFW.GLFW_MOUSE_BUTTON_RIGHT) {
            binding = binding == m ? null : m;
        }
        return true;
    }

    @Override
    public boolean keyPressed(KeyInput input) {
        if (binding != null) {
            int key = input.getKeycode();
            boolean clear = key == GLFW.GLFW_KEY_ESCAPE || key == GLFW.GLFW_KEY_BACKSPACE || key == GLFW.GLFW_KEY_DELETE;
            binding.key = clear ? -1 : key;
            binding.keyWasDown = !clear;   // чтобы модуль не переключился сразу после закрытия меню
            binding = null;
            ModuleManager.save();
            return true;
        }
        return super.keyPressed(input);
    }

    @Override
    public boolean shouldPause() { return false; }
}
