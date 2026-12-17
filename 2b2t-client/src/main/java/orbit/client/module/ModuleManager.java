package orbit.client.module;

import net.fabricmc.loader.api.FabricLoader;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.util.InputUtil;
import orbit.client.module.modules.*;

import orbit.client.setting.Setting;

import java.io.IOException;
import java.io.Reader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

public final class ModuleManager {
    private static final List<Module> MODULES = new ArrayList<>();
    private static final Path CONFIG = FabricLoader.getInstance().getConfigDir().resolve("orbit-client.properties");

    public static void init() {
        // Бой
        add(new Aura(), new AimAssist(), new TriggerBot(), new Criticals(), new AutoTotem(), new AutoArmor(),
                new PotionThrower(), new MaceHelper(), new Velocity(), new AntiBot(), new AutoLog());
        // Движение
        add(new ElytraFly(), new Flight(), new AutoSprint(), new NoFall(), new Step(), new SafeWalk(),
                new Parkour(), new Spider(), new ScreenWalk(), new WindHop(), new AutoWalk());
        // Визуал
        add(new Fullbright(), new PlayerESP(), new MobESP(), new ItemESP(), new BlockESP(), new Tracers(),
                new TargetHud(), new PotionHud(), new Freecam(), new Zoom(), new SwingAnimation(),
                new NoHurtCam(), new NoWeather(), new CoordsHud());
        // Игрок (DeathCoords раньше AutoRespawn — чтобы успеть записать место смерти)
        add(new DeathCoords(), new AutoEat(), new AutoTool(), new FastBreak(), new FastPlace(), new Nuker(),
                new NoInteract(), new ItemScroller(), new AutoRespawn(), new AutoFish(), new ChestStealer(), new AntiAFK());
        // Разное
        add(new VisualRange(), new AutoReconnect(), new QueueNotifier(), new NoServerPack(), new ToggleSounds());
        loaded = true;
        load();
    }

    private static boolean loaded;
    public static boolean loaded() { return loaded; }

    private static void add(Module... modules) { MODULES.addAll(Arrays.asList(modules)); }

    public static List<Module> all() { return MODULES; }

    public static List<Module> byCategory(Category c) {
        return MODULES.stream().filter(m -> m.getCategory() == c).toList();
    }

    @SuppressWarnings("unchecked")
    public static <T extends Module> T get(Class<T> type) {
        for (Module m : MODULES) if (type.isInstance(m)) return (T) m;
        throw new IllegalArgumentException(type.getName());
    }

    public static boolean on(Class<? extends Module> type) { return get(type).isEnabled(); }

    public static void tick() {
        for (Module m : MODULES) if (m.isEnabled() && MinecraftClient.getInstance().player != null) m.onTick();
    }

    /** Бинды работают, только когда не открыт никакой экран (чат, инвентарь и т. п.). */
    public static void handleKeys(MinecraftClient mc) {
        boolean changed = false;
        for (Module m : MODULES) {
            if (m.key < 0) continue;
            boolean down = mc.currentScreen == null && InputUtil.isKeyPressed(mc.getWindow(), m.key);
            if (down && !m.keyWasDown) { m.toggle(); changed = true; }
            m.keyWasDown = down;
        }
        if (changed) save();
    }

    public static void load() {
        if (!Files.exists(CONFIG)) return;
        Properties p = new Properties();
        try (Reader r = Files.newBufferedReader(CONFIG, StandardCharsets.UTF_8)) {
            p.load(r);
        } catch (IOException e) { return; }
        for (Module m : MODULES) {
            try {
                for (Setting s : m.getSettings()) {
                    String v = p.getProperty(m.getName() + "." + s.name);
                    if (v != null) s.deserialize(v);
                }
                m.key = Integer.parseInt(p.getProperty(m.getName() + ".key", "-1"));
                m.setEnabled(Boolean.parseBoolean(p.getProperty(m.getName() + ".enabled", "false")));
                m.anim = m.isEnabled() ? 1 : 0;
            } catch (RuntimeException ignored) {}
        }
    }

    public static void save() {
        Properties p = new Properties();
        for (Module m : MODULES) {
            p.setProperty(m.getName() + ".enabled", Boolean.toString(m.isEnabled() && !(m instanceof Freecam)));
            p.setProperty(m.getName() + ".key", Integer.toString(m.key));
            for (Setting s : m.getSettings()) p.setProperty(m.getName() + "." + s.name, s.serialize());
        }
        try (Writer w = Files.newBufferedWriter(CONFIG, StandardCharsets.UTF_8)) {
            p.store(w, "Orbit Client");
        } catch (IOException ignored) {}
    }
}
