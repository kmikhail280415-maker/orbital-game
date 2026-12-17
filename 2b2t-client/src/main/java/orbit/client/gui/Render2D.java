package orbit.client.gui;

import net.minecraft.client.font.TextRenderer;
import net.minecraft.client.gui.DrawContext;

/** Простые примитивы для меню: скруглённые прямоугольники, переключатели, мелкий текст. */
public final class Render2D {
    private Render2D() {}

    public static void round(DrawContext c, int x1, int y1, int x2, int y2, int r, int color) {
        r = Math.min(r, Math.min((x2 - x1) / 2, (y2 - y1) / 2));
        if (r <= 0) { c.fill(x1, y1, x2, y2, color); return; }
        c.fill(x1 + r, y1, x2 - r, y2, color);
        c.fill(x1, y1 + r, x1 + r, y2 - r, color);
        c.fill(x2 - r, y1 + r, x2, y2 - r, color);
        for (int i = 0; i < r; i++) {
            double dy = r - i - 0.5;
            int dx = r - (int) Math.round(Math.sqrt(r * r - dy * dy));
            c.fill(x1 + dx, y1 + i, x1 + r, y1 + i + 1, color);
            c.fill(x2 - r, y1 + i, x2 - dx, y1 + i + 1, color);
            c.fill(x1 + dx, y2 - i - 1, x1 + r, y2 - i, color);
            c.fill(x2 - r, y2 - i - 1, x2 - dx, y2 - i, color);
        }
    }

    public static int lerpColor(int a, int b, float t) {
        t = Math.max(0, Math.min(1, t));
        int aa = a >>> 24, ar = a >> 16 & 255, ag = a >> 8 & 255, ab = a & 255;
        int ba = b >>> 24, br = b >> 16 & 255, bg = b >> 8 & 255, bb = b & 255;
        return (int) (aa + (ba - aa) * t) << 24 | (int) (ar + (br - ar) * t) << 16
                | (int) (ag + (bg - ag) * t) << 8 | (int) (ab + (bb - ab) * t);
    }

    /** Переключатель 18×9; t — 0 (выкл) .. 1 (вкл). */
    public static void toggle(DrawContext c, int x, int y, float t, int accent) {
        round(c, x, y, x + 18, y + 9, 4, lerpColor(0xFF34343F, accent, t));
        int kx = x + 1 + Math.round(9 * t);
        round(c, kx, y + 1, kx + 7, y + 8, 3, 0xFFFFFFFF);
    }

    public static void smallText(DrawContext c, TextRenderer tr, String s, int x, int y, int color, float scale) {
        c.getMatrices().pushMatrix();
        c.getMatrices().translate(x, y);
        c.getMatrices().scale(scale, scale);
        c.drawText(tr, s, 0, 0, color, false);
        c.getMatrices().popMatrix();
    }

    public static String trim(TextRenderer tr, String s, int maxWidth) {
        if (tr.getWidth(s) <= maxWidth) return s;
        while (!s.isEmpty() && tr.getWidth(s + "…") > maxWidth) s = s.substring(0, s.length() - 1);
        return s + "…";
    }
}
