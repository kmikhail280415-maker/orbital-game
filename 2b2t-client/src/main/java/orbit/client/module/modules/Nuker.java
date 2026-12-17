package orbit.client.module.modules;

import net.minecraft.block.BlockState;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** Ломает все блоки вокруг по очереди (кроме бедрока и жидкостей). */
public class Nuker extends Module {
    private final NumberSetting range = number("Радиус", 4, 1, 5, 0.5);
    private final BoolSetting keepFloor = bool("Не копать под собой", true);
    private final BoolSetting instantOnly = bool("Только мгновенные", false);

    public Nuker() { super("Nuker", Category.PLAYER, "Ломает блоки вокруг автоматически"); }

    @Override public void onTick() {
        if (mc.interactionManager == null || mc.currentScreen != null) return;
        int r = (int) Math.ceil(range.get());
        BlockPos feet = mc.player.getBlockPos();
        var eyes = mc.player.getEyePos();
        BlockPos best = null;
        double bestDist = range.get() * range.get();
        for (BlockPos pos : BlockPos.iterate(feet.add(-r, -r, -r), feet.add(r, r, r))) {
            if (keepFloor.get() && pos.getY() < feet.getY()) continue;
            BlockState state = mc.world.getBlockState(pos);
            if (state.isAir() || !state.getFluidState().isEmpty()) continue;
            float hardness = state.getHardness(mc.world, pos);
            if (hardness < 0) continue;
            if (instantOnly.get() && state.calcBlockBreakingDelta(mc.player, mc.world, pos) < 1f) continue;
            double d = eyes.squaredDistanceTo(pos.toCenterPos());
            if (d < bestDist) { bestDist = d; best = pos.toImmutable(); }
        }
        if (best == null) return;
        mc.interactionManager.updateBlockBreakingProgress(best, Direction.UP);
        mc.player.swingHand(Hand.MAIN_HAND);
    }
}
