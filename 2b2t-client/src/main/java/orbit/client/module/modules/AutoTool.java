package orbit.client.module.modules;

import net.minecraft.block.BlockState;
import net.minecraft.util.math.BlockPos;
import orbit.client.module.Category;
import orbit.client.module.Module;

/** При копании берёт из хотбара самый быстрый инструмент. Вызывается из ClientPlayerInteractionManagerMixin. */
public class AutoTool extends Module {
    public AutoTool() { super("AutoTool", Category.PLAYER, "Сам берёт нужный инструмент"); }

    public void onMine(BlockPos pos) {
        if (mc.player == null || mc.world == null || mc.player.getAbilities().creativeMode) return;
        BlockState state = mc.world.getBlockState(pos);
        var inv = mc.player.getInventory();
        int best = inv.getSelectedSlot();
        float bestSpeed = inv.getStack(best).getMiningSpeedMultiplier(state);
        for (int i = 0; i < 9; i++) {
            float speed = inv.getStack(i).getMiningSpeedMultiplier(state);
            if (speed > bestSpeed) { bestSpeed = speed; best = i; }
        }
        inv.setSelectedSlot(best);
    }
}
