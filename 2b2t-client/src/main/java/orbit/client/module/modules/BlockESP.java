package orbit.client.module.modules;

import net.minecraft.block.entity.*;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.ChunkPos;

import java.util.ArrayList;
import java.util.List;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Обводка хранилищ сквозь стены: сундуки, шалкеры, эндер-сундуки, бочки, спавнеры. Рисует EspRenderer. */
public class BlockESP extends Module {
    public record Entry(BlockPos pos, int color) {}

    private final BoolSetting chests = bool("Сундуки", true);
    private final BoolSetting ender = bool("Эндер-сундуки", true);
    private final BoolSetting shulkers = bool("Шалкеры", true);
    private final BoolSetting barrels = bool("Бочки", true);
    private final BoolSetting spawners = bool("Спавнеры", true);
    private final BoolSetting furnaces = bool("Печки и воронки", false);
    private final NumberSetting limit = number("Максимум", 300, 50, 1000, 50);

    public static volatile List<Entry> found = List.of();
    private int timer;

    public BlockESP() { super("BlockESP", Category.RENDER, "Сундуки, шалкеры и спавнеры сквозь стены"); }

    @Override public void onDisable() { found = List.of(); }

    @Override public void onTick() {
        if (--timer > 0) return;
        timer = 10;
        List<Entry> list = new ArrayList<>();
        ChunkPos center = mc.player.getChunkPos();
        int r = mc.options.getClampedViewDistance();
        for (int cx = center.x - r; cx <= center.x + r; cx++) {
            for (int cz = center.z - r; cz <= center.z + r; cz++) {
                if (!mc.world.getChunkManager().isChunkLoaded(cx, cz)) continue;
                for (BlockEntity be : mc.world.getChunk(cx, cz).getBlockEntities().values()) {
                    int color = colorOf(be);
                    if (color != 0) list.add(new Entry(be.getPos(), color));
                }
            }
        }
        BlockPos p = mc.player.getBlockPos();
        list.sort((a, b) -> Double.compare(a.pos.getSquaredDistance(p), b.pos.getSquaredDistance(p)));
        found = list.size() > limit.getInt() ? List.copyOf(list.subList(0, limit.getInt())) : List.copyOf(list);
    }

    private int colorOf(BlockEntity be) {
        if (be instanceof TrappedChestBlockEntity) return chests.get() ? 0xFFFF5050 : 0;
        if (be instanceof ChestBlockEntity) return chests.get() ? 0xFFFFAA33 : 0;
        if (be instanceof EnderChestBlockEntity) return ender.get() ? 0xFFB040FF : 0;
        if (be instanceof ShulkerBoxBlockEntity) return shulkers.get() ? 0xFFFF66CC : 0;
        if (be instanceof BarrelBlockEntity) return barrels.get() ? 0xFFC08040 : 0;
        if (be instanceof MobSpawnerBlockEntity) return spawners.get() ? 0xFF40FFFF : 0;
        if (be instanceof AbstractFurnaceBlockEntity || be instanceof HopperBlockEntity) return furnaces.get() ? 0xFFAAAAAA : 0;
        return 0;
    }
}
