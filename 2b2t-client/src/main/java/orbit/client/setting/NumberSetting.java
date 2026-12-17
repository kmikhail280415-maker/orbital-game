package orbit.client.setting;

public class NumberSetting extends Setting {
    public final double min, max, step;
    private double value;

    public NumberSetting(String name, double value, double min, double max, double step) {
        super(name);
        this.min = min; this.max = max; this.step = step;
        set(value);
    }

    public double get() { return value; }
    public float getF() { return (float) value; }
    public int getInt() { return (int) Math.round(value); }

    public void set(double v) {
        v = Math.round(v / step) * step;
        value = Math.max(min, Math.min(max, v));
    }

    /** 0..1 — положение ползунка. */
    public double fraction() { return (value - min) / (max - min); }

    public String display() {
        return step >= 1 ? Integer.toString(getInt()) : String.format(java.util.Locale.ROOT, step >= 0.1 ? "%.1f" : "%.2f", value);
    }

    @Override public String serialize() { return Double.toString(value); }
    @Override public void deserialize(String s) { set(Double.parseDouble(s)); }
}
