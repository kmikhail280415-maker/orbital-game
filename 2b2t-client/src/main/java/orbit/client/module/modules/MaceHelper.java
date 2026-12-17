package orbit.client.module.modules;

import net.minecraft.item.Items;
import orbit.client.module.Category;
import orbit.client.module.Module;
import orbit.client.setting.BoolSetting;
import orbit.client.setting.NumberSetting;

/** При ударе в падении сам берёт булаву из хотбара. Вызывается из ClientPlayerInteractionManagerMixin. */
public class MaceHelper extends Module {
    private final NumberSetting minFall = number("Высота падения", 1.5, 1, 10, 0.5);

    public MaceHelper() { super("MaceHelper", Category.COMBAT, "Берёт булаву при ударе в падении"); }

    public void beforeAttack() {
        if (mc.player == null || mc.player.fallDistance < minFall.get()) return;
        var inv = mc.player.getInventory();
        if (inv.getSelectedStack().isOf(Items.MACE)) return;
        for (int i = 0; i < 9; i++) if (inv.getStack(i).isOf(Items.MACE)) { inv.setSelectedSlot(i); return; }
    }
}
