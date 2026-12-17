package orbit.client.module;

import net.fabricmc.loader.api.FabricLoader;
import orbit.client.module.modules.*;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;

public final class ModuleManager {
    private static final List<Module> MODULES = new ArrayList<>();
    private static final Path CONFIG = FabricLoader.getInstance().getConfigDir().resolve("orbit-client.txt");

    public static void init() {
        MODULES.add(new Fullbright());
        MODULES.add(new AutoSprint());
        MODULES.add(new AutoTotem());
        MODULES.add(new NoFall());
        MODULES.add(new PlayerESP());
        MODULES.add(new Velocity());
        MODULES.add(new AutoReconnect());
        MODULES.add(new QueueNotifier());
        MODULES.add(new ElytraFly());
        MODULES.add(new Freecam());
        MODULES.add(new Aura());
        MODULES.add(new CoordsHud());
        load();
    }

    public static List<Module> all() { return MODULES; }

    @SuppressWarnings("unchecked")
    public static <T extends Module> T get(Class<T> type) {
        for (Module m : MODULES) if (type.isInstance(m)) return (T) m;
        throw new IllegalArgumentException(type.getName());
    }

    public static boolean on(Class<? extends Module> type) { return get(type).isEnabled(); }

    public static void tick() {
        for (Module m : MODULES) if (m.isEnabled()) m.onTick();
    }

    public static void load() {
        if (!Files.exists(CONFIG)) return;
        try {
            Set<String> enabled = new HashSet<>(Files.readAllLines(CONFIG));
            for (Module m : MODULES) if (enabled.contains(m.getName())) m.setEnabled(true);
        } catch (IOException ignored) {}
    }

    public static void save() {
        List<String> lines = new ArrayList<>();
        for (Module m : MODULES) if (m.isEnabled() && !(m instanceof Freecam)) lines.add(m.getName());
        try { Files.write(CONFIG, lines); } catch (IOException ignored) {}
    }
}
