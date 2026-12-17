package orbit.client.gui;

import net.minecraft.client.gui.Click;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.TextFieldWidget;
import net.minecraft.client.input.KeyInput;
import net.minecraft.client.util.InputUtil;
import net.minecraft.text.Text;
import net.minecraft.util.math.MathHelper;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.module.ModuleManager;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;
import orbit.client.setting.Setting;
import org.lwjgl.glfw.GLFW;

import java.util.List;
import java.util.Locale;

import static orbit.client.gui.Render2D.*;

/**
 * Меню-окно: слева вкладки категорий, справа карточки модулей с переключателями.
 * ЛКМ по карточке — вкл/выкл, ПКМ или ⚙ — настройки модуля, колесо — прокрутка,
 * окно перетаскивается за логотип или заголовок.
 */
public class ClickGuiScreen extends Screen {
    public static final int ACCENT = 0xFF8B5CF6;
    private static final int ACCENT_2 = 0xFFC084FC;
    private static final int BG = 0xF2111117, SIDEBAR = 0xF20B0B10, CARD = 0xFF1B1B24, CARD_HOVER = 0xFF24242F;
    private static final int TEXT = 0xFFEDEDF2, MUTED = 0xFF8A8A9A;
    private static final String[] ICONS = {"⚔", "»", "◉", "☺", "⚙"};

    private static final int SIDEBAR_W = 108, HEADER_H = 30, CARD_H = 34, CARD_GAP = 5;

    // Состояние сохраняется между открытиями меню
    private static Category tab = Category.COMBAT;
    private static int offsetX, offsetY;

    private int winW, winH, winX, winY;
    private Module settingsOf;
    private Module binding;
    private double scroll, scrollTarget;
    private boolean draggingWindow;
    private double dragStartX, dragStartY;
    private NumberSetting draggingSlider;
    private int sliderX, sliderW;
    private TextFieldWidget search;
    private long openedAt, lastFrame;

    public ClickGuiScreen() { super(Text.literal("Orbit Client")); }

    @Override
    protected void init() {
        winW = Math.min(460, width - 20);
        winH = Math.min(280, height - 20);
        clampWindow();
        search = new TextFieldWidget(textRenderer, 0, 0, 110, 12, Text.literal("Поиск"));
        search.setDrawsBackground(false);
        search.setPlaceholder(Text.literal("Поиск…").withColor(MUTED));
        search.setMaxLength(32);
        search.setChangedListener(s -> { scrollTarget = scroll = 0; settingsOf = null; });
        addDrawableChild(search);
        openedAt = lastFrame = System.nanoTime();
    }

    private void clampWindow() {
        winX = MathHelper.clamp((width - winW) / 2 + offsetX, 0, Math.max(0, width - winW));
        winY = MathHelper.clamp((height - winH) / 2 + offsetY, 0, Math.max(0, height - winH));
    }

    private boolean searching() { return search != null && !search.getText().isBlank(); }

    private List<Module> visibleModules() {
        if (!searching()) return ModuleManager.byCategory(tab);
        String q = search.getText().toLowerCase(Locale.ROOT).trim();
        return ModuleManager.all().stream().filter(m -> m.getName().toLowerCase(Locale.ROOT).contains(q)
                || m.getDescription().toLowerCase(Locale.ROOT).contains(q)).toList();
    }

    // ---------- области ----------
    private int contentX() { return winX + SIDEBAR_W + 10; }
    private int contentY() { return winY + HEADER_H + 4; }
    private int contentW() { return winW - SIDEBAR_W - 20; }
    private int contentH() { return winH - HEADER_H - 10; }
    private int cardW() { return (contentW() - CARD_GAP) / 2; }

    private int tabY(int i) { return winY + 44 + i * 22; }

    private static boolean in(double mx, double my, int x, int y, int w, int h) {
        return mx >= x && mx < x + w && my >= y && my < y + h;
    }

    // ---------- отрисовка ----------
    @Override
    public void render(DrawContext ctx, int mouseX, int mouseY, float delta) {
        long now = System.nanoTime();
        float dt = Math.min(0.1f, (now - lastFrame) / 1e9f);
        lastFrame = now;
        for (Module m : ModuleManager.all()) {
            float target = m.isEnabled() ? 1 : 0;
            m.anim += (target - m.anim) * Math.min(1, dt * 14);
        }
        scroll += (scrollTarget - scroll) * Math.min(1, dt * 16);

        float open = Math.min(1, (now - openedAt) / 1.6e8f);
        float scale = 0.92f + 0.08f * (1 - (1 - open) * (1 - open));
        float cx = winX + winW / 2f, cy = winY + winH / 2f;
        ctx.getMatrices().pushMatrix();
        ctx.getMatrices().translate(cx, cy);
        ctx.getMatrices().scale(scale, scale);
        ctx.getMatrices().translate(-cx, -cy);

        // тень и окно
        round(ctx, winX - 2, winY - 1, winX + winW + 2, winY + winH + 3, 9, 0x40000000);
        round(ctx, winX, winY, winX + winW, winY + winH, 8, BG);
        round(ctx, winX, winY, winX + SIDEBAR_W, winY + winH, 8, SIDEBAR);
        ctx.fill(winX + SIDEBAR_W - 8, winY, winX + SIDEBAR_W, winY + winH, SIDEBAR);
        ctx.fill(winX + SIDEBAR_W, winY + 6, winX + SIDEBAR_W + 1, winY + winH - 6, 0xFF1E1E28);

        drawSidebar(ctx, mouseX, mouseY);
        drawHeader(ctx);

        ctx.enableScissor(winX + SIDEBAR_W + 1, contentY() - 2, winX + winW - 2, winY + winH - 4);
        if (settingsOf != null) drawSettings(ctx, mouseX, mouseY);
        else drawCards(ctx, mouseX, mouseY);
        ctx.disableScissor();

        ctx.getMatrices().popMatrix();

        search.setX(winX + winW - 128);
        search.setY(winY + 11);
        super.render(ctx, mouseX, mouseY, delta);

        String hint = binding != null ? "Нажми клавишу для " + binding.getName() + " · Esc — убрать бинд"
                : "ЛКМ — вкл/выкл · ПКМ — настройки · Right Shift — закрыть";
        if (winY + winH + 14 <= height)
            ctx.drawCenteredTextWithShadow(textRenderer, hint, width / 2, winY + winH + 5,
                    binding != null ? 0xFFFFD166 : 0xAAFFFFFF);
        else if (binding != null)
            ctx.drawCenteredTextWithShadow(textRenderer, hint, contentX() + contentW() / 2, winY + winH - 12, 0xFFFFD166);
    }

    private void drawSidebar(DrawContext ctx, int mx, int my) {
        // логотип
        ctx.getMatrices().pushMatrix();
        ctx.getMatrices().translate(winX + 12, winY + 12);
        ctx.getMatrices().scale(1.6f, 1.6f);
        ctx.drawText(textRenderer, "Orbit", 0, 0, ACCENT_2, true);
        ctx.getMatrices().popMatrix();
        smallText(ctx, textRenderer, "client · 1.21.11", winX + 13, winY + 28, MUTED, 0.7f);

        Category[] cats = Category.values();
        for (int i = 0; i < cats.length; i++) {
            int y = tabY(i);
            boolean selected = !searching() && cats[i] == tab;
            boolean hover = in(mx, my, winX + 6, y, SIDEBAR_W - 12, 19);
            if (selected) {
                round(ctx, winX + 6, y, winX + SIDEBAR_W - 6, y + 19, 5, 0x338B5CF6);
                round(ctx, winX + 6, y + 4, winX + 8, y + 15, 1, ACCENT);
            } else if (hover) {
                round(ctx, winX + 6, y, winX + SIDEBAR_W - 6, y + 19, 5, 0x14FFFFFF);
            }
            int color = selected ? TEXT : hover ? 0xFFC8C8D4 : MUTED;
            ctx.drawText(textRenderer, ICONS[i], winX + 14, y + 6, selected ? ACCENT_2 : color, false);
            ctx.drawText(textRenderer, cats[i].title, winX + 27, y + 6, color, false);
            long on = ModuleManager.byCategory(cats[i]).stream().filter(Module::isEnabled).count();
            if (on > 0) {
                String n = Long.toString(on);
                ctx.drawText(textRenderer, n, winX + SIDEBAR_W - 12 - textRenderer.getWidth(n), y + 6, 0xFF6D6D80, false);
            }
        }

        long total = ModuleManager.all().stream().filter(Module::isEnabled).count();
        smallText(ctx, textRenderer, "Включено: " + total + " / " + ModuleManager.all().size(),
                winX + 12, winY + winH - 14, MUTED, 0.75f);
    }

    private void drawHeader(DrawContext ctx) {
        String title = settingsOf != null ? "← " + settingsOf.getName()
                : searching() ? "Поиск" : tab.title;
        ctx.drawText(textRenderer, "§l" + title, contentX(), winY + 12, TEXT, false);
        // поле поиска
        int sx = winX + winW - 134;
        round(ctx, sx, winY + 7, winX + winW - 10, winY + 23, 5, search.isFocused() ? 0xFF262633 : 0xFF1B1B24);
    }

    private void drawCards(DrawContext ctx, int mx, int my) {
        List<Module> mods = visibleModules();
        int cw = cardW();
        boolean mouseInContent = in(mx, my, contentX(), contentY(), contentW(), contentH());
        for (int i = 0; i < mods.size(); i++) {
            Module m = mods.get(i);
            int x = contentX() + (i % 2) * (cw + CARD_GAP);
            int y = contentY() + (i / 2) * (CARD_H + CARD_GAP) - (int) scroll;
            if (y + CARD_H < contentY() - 2 || y > winY + winH) continue;
            boolean hover = mouseInContent && in(mx, my, x, y, cw, CARD_H);

            round(ctx, x, y, x + cw, y + CARD_H, 6, hover ? CARD_HOVER : CARD);
            if (m.anim > 0.01f)
                round(ctx, x, y, x + cw, y + CARD_H, 6, lerpColor(0x008B5CF6, 0x1E8B5CF6, m.anim));

            int nameColor = lerpColor(0xFFB8B8C6, 0xFFFFFFFF, m.anim);
            String name = m.getName();
            ctx.drawText(textRenderer, name, x + 8, y + 7, nameColor, false);
            if (m.key >= 0 || m == binding) {
                String k = m == binding ? "…" : keyName(m.key);
                int kx = x + 12 + textRenderer.getWidth(name);
                int kw = (int) (textRenderer.getWidth(k) * 0.7f) + 6;
                round(ctx, kx, y + 6, kx + kw, y + 15, 3, 0xFF2C2C3A);
                smallText(ctx, textRenderer, k, kx + 3, y + 8, 0xFFB8B8C6, 0.7f);
            }
            smallText(ctx, textRenderer, trim(textRenderer, m.getDescription(), (int) ((cw - 34) / 0.72f)),
                    x + 8, y + 20, MUTED, 0.72f);

            toggle(ctx, x + cw - 26, y + 7, m.anim, ACCENT);
            if (!m.getSettings().isEmpty() || hover)
                ctx.drawText(textRenderer, "⚙", x + cw - 19, y + 21, hover ? 0xFFB8B8C6 : 0xFF55556A, false);
        }
        if (mods.isEmpty())
            ctx.drawCenteredTextWithShadow(textRenderer, "Ничего не найдено", contentX() + contentW() / 2, contentY() + 30, MUTED);
    }

    private int settingsContentHeight() {
        int h = 18 + 22 + 22;
        for (Setting s : settingsOf.getSettings()) h += s instanceof NumberSetting ? 28 : 22;
        return h;
    }

    private void drawSettings(DrawContext ctx, int mx, int my) {
        Module m = settingsOf;
        int x = contentX(), w = contentW();
        int y = contentY() - (int) scroll;
        smallText(ctx, textRenderer, m.getDescription(), x, y + 2, MUTED, 0.8f);
        y += 18;

        // Включён
        round(ctx, x, y, x + w, y + 18, 5, CARD);
        ctx.drawText(textRenderer, "Включён", x + 8, y + 5, TEXT, false);
        toggle(ctx, x + w - 26, y + 5, m.anim, ACCENT);
        y += 22;

        for (Setting s : m.getSettings()) {
            if (s instanceof NumberSetting n) {
                round(ctx, x, y, x + w, y + 24, 5, CARD);
                ctx.drawText(textRenderer, n.name, x + 8, y + 4, TEXT, false);
                String v = n.display();
                ctx.drawText(textRenderer, v, x + w - 8 - textRenderer.getWidth(v), y + 4, ACCENT_2, false);
                int bx = x + 8, bw = w - 16, by = y + 16;
                round(ctx, bx, by, bx + bw, by + 3, 1, 0xFF2E2E3C);
                int fill = (int) Math.round(bw * n.fraction());
                round(ctx, bx, by, bx + Math.max(2, fill), by + 3, 1, ACCENT);
                round(ctx, bx + fill - 3, by - 2, bx + fill + 4, by + 5, 3, 0xFFFFFFFF);
                y += 28;
            } else if (s instanceof BoolSetting b) {
                round(ctx, x, y, x + w, y + 18, 5, CARD);
                ctx.drawText(textRenderer, b.name, x + 8, y + 5, TEXT, false);
                toggle(ctx, x + w - 26, y + 5, b.value ? 1 : 0, ACCENT);
                y += 22;
            }
        }

        // Бинд
        boolean hover = in(mx, my, x, y, w, 18);
        round(ctx, x, y, x + w, y + 18, 5, hover ? CARD_HOVER : CARD);
        ctx.drawText(textRenderer, "Клавиша", x + 8, y + 5, TEXT, false);
        String k = m == binding ? "нажми клавишу…" : m.key >= 0 ? keyName(m.key) : "нет";
        ctx.drawText(textRenderer, k, x + w - 8 - textRenderer.getWidth(k), y + 5, m == binding ? 0xFFFFD166 : MUTED, false);
    }

    private static String keyName(int key) {
        String s = InputUtil.Type.KEYSYM.createFromCode(key).getLocalizedText().getString();
        return s.length() > 8 ? s.substring(0, 8) : s.toUpperCase(Locale.ROOT);
    }

    // ---------- ввод ----------
    @Override
    public boolean mouseClicked(Click click, boolean doubled) {
        double mx = click.x(), my = click.y();
        int button = click.button();

        if (in(mx, my, winX + winW - 134, winY + 7, 124, 16)) {
            search.setFocused(true);
            setFocused(search);
            return super.mouseClicked(click, doubled);
        }
        search.setFocused(false);
        setFocused(null);

        // вкладки
        Category[] cats = Category.values();
        for (int i = 0; i < cats.length; i++) {
            if (in(mx, my, winX + 6, tabY(i), SIDEBAR_W - 12, 19)) {
                tab = cats[i];
                settingsOf = null;
                binding = null;
                search.setText("");
                scroll = scrollTarget = 0;
                return true;
            }
        }

        // заголовок «← Модуль»
        if (settingsOf != null && in(mx, my, contentX(), winY + 6, contentW() - 130, 20)) {
            settingsOf = null;
            binding = null;
            scroll = scrollTarget = 0;
            return true;
        }

        if (in(mx, my, contentX(), contentY(), contentW(), contentH())) {
            if (settingsOf != null) return clickSettings(mx, my);
            return clickCards(mx, my, button);
        }

        // перетаскивание за логотип/заголовок
        if (in(mx, my, winX, winY, winW, HEADER_H) || in(mx, my, winX, winY, SIDEBAR_W, 40)) {
            draggingWindow = true;
            dragStartX = mx - offsetX;
            dragStartY = my - offsetY;
            return true;
        }
        binding = null;
        return super.mouseClicked(click, doubled);
    }

    private boolean clickCards(double mx, double my, int button) {
        List<Module> mods = visibleModules();
        int cw = cardW();
        for (int i = 0; i < mods.size(); i++) {
            int x = contentX() + (i % 2) * (cw + CARD_GAP);
            int y = contentY() + (i / 2) * (CARD_H + CARD_GAP) - (int) scroll;
            if (!in(mx, my, x, y, cw, CARD_H)) continue;
            Module m = mods.get(i);
            boolean gear = in(mx, my, x + cw - 24, y + 18, 18, 14);
            if (button == GLFW.GLFW_MOUSE_BUTTON_RIGHT || (button == GLFW.GLFW_MOUSE_BUTTON_LEFT && gear)) {
                settingsOf = m;
                binding = null;
                scroll = scrollTarget = 0;
            } else if (button == GLFW.GLFW_MOUSE_BUTTON_MIDDLE) {
                binding = binding == m ? null : m;
            } else if (button == GLFW.GLFW_MOUSE_BUTTON_LEFT) {
                m.toggle();
                ModuleManager.save();
            }
            return true;
        }
        return true;
    }

    private boolean clickSettings(double mx, double my) {
        Module m = settingsOf;
        int x = contentX(), w = contentW();
        int y = contentY() - (int) scroll + 18;
        if (in(mx, my, x, y, w, 18)) { m.toggle(); ModuleManager.save(); return true; }
        y += 22;
        for (Setting s : m.getSettings()) {
            if (s instanceof NumberSetting n) {
                if (in(mx, my, x, y, w, 24)) {
                    draggingSlider = n;
                    sliderX = x + 8;
                    sliderW = w - 16;
                    updateSlider(mx);
                    return true;
                }
                y += 28;
            } else if (s instanceof BoolSetting b) {
                if (in(mx, my, x, y, w, 18)) { b.value = !b.value; ModuleManager.save(); return true; }
                y += 22;
            }
        }
        if (in(mx, my, x, y, w, 18)) binding = binding == m ? null : m;
        return true;
    }

    private void updateSlider(double mx) {
        double f = MathHelper.clamp((mx - sliderX) / sliderW, 0, 1);
        draggingSlider.set(draggingSlider.min + f * (draggingSlider.max - draggingSlider.min));
    }

    @Override
    public boolean mouseDragged(Click click, double dx, double dy) {
        if (draggingSlider != null) { updateSlider(click.x()); return true; }
        if (draggingWindow) {
            offsetX = (int) (click.x() - dragStartX);
            offsetY = (int) (click.y() - dragStartY);
            clampWindow();
            offsetX = winX - (width - winW) / 2;
            offsetY = winY - (height - winH) / 2;
            return true;
        }
        return super.mouseDragged(click, dx, dy);
    }

    @Override
    public boolean mouseReleased(Click click) {
        if (draggingSlider != null) ModuleManager.save();
        draggingSlider = null;
        draggingWindow = false;
        return super.mouseReleased(click);
    }

    @Override
    public boolean mouseScrolled(double mx, double my, double h, double v) {
        int contentHeight = settingsOf != null ? settingsContentHeight()
                : ((visibleModules().size() + 1) / 2) * (CARD_H + CARD_GAP);
        double max = Math.max(0, contentHeight - contentH() + 4);
        scrollTarget = MathHelper.clamp(scrollTarget - v * 20, 0, max);
        return true;
    }

    @Override
    public boolean keyPressed(KeyInput input) {
        int key = input.getKeycode();
        if (binding != null) {
            boolean clear = key == GLFW.GLFW_KEY_ESCAPE || key == GLFW.GLFW_KEY_BACKSPACE || key == GLFW.GLFW_KEY_DELETE;
            binding.key = clear ? -1 : key;
            binding.keyWasDown = !clear;   // чтобы модуль не переключился сразу после закрытия меню
            binding = null;
            ModuleManager.save();
            return true;
        }
        if (!search.isFocused()) {
            if (key == GLFW.GLFW_KEY_RIGHT_SHIFT) { close(); return true; }
            if (key == GLFW.GLFW_KEY_BACKSPACE && settingsOf != null) { settingsOf = null; return true; }
        } else if (key == GLFW.GLFW_KEY_ESCAPE) {
            search.setFocused(false);
            setFocused(null);
            return true;
        }
        return super.keyPressed(input);
    }


    @Override
    public boolean shouldPause() { return false; }
}
