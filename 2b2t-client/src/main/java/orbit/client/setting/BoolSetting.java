package orbit.client.setting;

public class BoolSetting extends Setting {
    public boolean value;
    public BoolSetting(String name, boolean value) { super(name); this.value = value; }
    public boolean get() { return value; }
    @Override public String serialize() { return Boolean.toString(value); }
    @Override public void deserialize(String s) { value = Boolean.parseBoolean(s); }
}
