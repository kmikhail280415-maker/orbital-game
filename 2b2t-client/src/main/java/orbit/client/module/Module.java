package orbit.client.module;

import net.minecraft.client.MinecraftClient;
import net.minecraft.text.Text;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;
import orbit.client.setting.Setting;

import java.util.ArrayList;
import java.util.List;

public abstract class Module {
    protected static final MinecraftClient mc = MinecraftClient.getInstance();
    private final String name;
    private final String description;
    private final Category category;
    private boolean enabled;
    /** GLFW-код клавиши для включения, -1 — без бинда. */
    public int key = -1;
    public boolean keyWasDown;
    private final List<Setting> settings = new ArrayList<>();
    /** 0..1 — для плавной анимации переключателя в меню. */
    public float anim;

    protected Module(String name, Category category, String description) {
        this.name = name;
        this.category = category;
        this.description = description;
    }

    public String getName() { return name; }
    public String getDescription() { return description; }
    public Category getCategory() { return category; }
    public boolean isEnabled() { return enabled; }
    public List<Setting> getSettings() { return settings; }

    protected NumberSetting number(String name, double value, double min, double max, double step) {
        NumberSetting s = new NumberSetting(name, value, min, max, step);
        settings.add(s);
        return s;
    }

    protected BoolSetting bool(String name, boolean value) {
        BoolSetting s = new BoolSetting(name, value);
        settings.add(s);
        return s;
    }

    public void toggle() { setEnabled(!enabled); }

    public void setEnabled(boolean value) {
        if (enabled == value) return;
        enabled = value;
        if (value) onEnable(); else onDisable();
        orbit.client.module.modules.ToggleSounds sounds = ModuleManager.loaded() ? ModuleManager.get(orbit.client.module.modules.ToggleSounds.class) : null;
        if (sounds != null && sounds.isEnabled() && mc.player != null)
            mc.getSoundManager().play(net.minecraft.client.sound.PositionedSoundInstance.ui(
                    net.minecraft.sound.SoundEvents.UI_BUTTON_CLICK.value(), enabled ? 1.4f : 0.9f, sounds.volume.getF()));
    }

    public void onEnable() {}
    public void onDisable() {}
    public void onTick() {}

    protected static void chat(String message) {
        if (mc.player != null) mc.player.sendMessage(Text.literal("§5[Orbit] §r" + message), false);
    }
}
