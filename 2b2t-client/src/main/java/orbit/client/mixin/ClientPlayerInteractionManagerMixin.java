package orbit.client.mixin;

import net.minecraft.client.MinecraftClient;
import net.minecraft.client.network.ClientPlayerEntity;
import net.minecraft.client.network.ClientPlayerInteractionManager;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.network.packet.c2s.play.PlayerMoveC2SPacket;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import orbit.client.module.ModuleManager;
import net.minecraft.block.AnvilBlock;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.BlockWithEntity;
import net.minecraft.block.CraftingTableBlock;
import net.minecraft.item.Items;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.util.hit.BlockHitResult;
import orbit.client.module.modules.*;
import org.spongepowered.asm.mixin.Shadow;
import orbit.client.module.modules.AutoTool;
import orbit.client.module.modules.Criticals;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(ClientPlayerInteractionManager.class)
public abstract class ClientPlayerInteractionManagerMixin {
    @Shadow private float currentBreakingProgress;
    @Shadow private int blockBreakingCooldown;
    @Shadow private boolean breakingBlock;
    @Shadow private BlockPos currentBreakingPos;

    @Inject(method = "attackEntity", at = @At("HEAD"))
    private void orbit$criticals(PlayerEntity player, Entity target, CallbackInfo ci) {
        MinecraftClient mc = MinecraftClient.getInstance();
        MaceHelper mace = ModuleManager.get(MaceHelper.class);
        if (mace.isEnabled()) mace.beforeAttack();
        ClientPlayerEntity p = mc.player;
        if (!ModuleManager.on(Criticals.class) || p == null || mc.getNetworkHandler() == null) return;
        if (!(target instanceof LivingEntity) || !p.isOnGround() || p.isTouchingWater() || p.isInLava() || p.isClimbing()) return;
        double x = p.getX(), y = p.getY(), z = p.getZ();
        mc.getNetworkHandler().sendPacket(new PlayerMoveC2SPacket.PositionAndOnGround(x, y + 0.0625, z, false, p.horizontalCollision));
        mc.getNetworkHandler().sendPacket(new PlayerMoveC2SPacket.PositionAndOnGround(x, y, z, false, p.horizontalCollision));
    }

    @Inject(method = {"attackBlock", "updateBlockBreakingProgress"}, at = @At("HEAD"))
    private void orbit$autoTool(BlockPos pos, Direction direction, CallbackInfoReturnable<Boolean> cir) {
        AutoTool tool = ModuleManager.get(AutoTool.class);
        if (tool.isEnabled()) tool.onMine(pos);
    }

    @Inject(method = "updateBlockBreakingProgress", at = @At("HEAD"))
    private void orbit$noBreakCooldown(BlockPos pos, Direction direction, CallbackInfoReturnable<Boolean> cir) {
        if (ModuleManager.on(FastBreak.class)) blockBreakingCooldown = 0;
    }

    @Inject(method = "updateBlockBreakingProgress", at = @At("TAIL"))
    private void orbit$fastBreak(BlockPos pos, Direction direction, CallbackInfoReturnable<Boolean> cir) {
        FastBreak fb = ModuleManager.get(FastBreak.class);
        MinecraftClient mc = MinecraftClient.getInstance();
        if (!fb.isEnabled() || !breakingBlock || mc.player == null || mc.world == null || currentBreakingProgress <= 0) return;
        BlockState state = mc.world.getBlockState(currentBreakingPos);
        currentBreakingProgress += state.calcBlockBreakingDelta(mc.player, mc.world, currentBreakingPos) * (fb.speed.getF() - 1f);
    }

    @Inject(method = "interactBlock", at = @At("HEAD"), cancellable = true)
    private void orbit$noInteract(ClientPlayerEntity player, Hand hand, BlockHitResult hit, CallbackInfoReturnable<ActionResult> cir) {
        NoInteract ni = ModuleManager.get(NoInteract.class);
        if (!ni.isEnabled() || player.isSneaking()) return;
        if (ni.onlyWithItem.get() && player.getStackInHand(hand).isEmpty()) return;
        Block block = player.getEntityWorld().getBlockState(hit.getBlockPos()).getBlock();
        if (block instanceof BlockWithEntity || block instanceof CraftingTableBlock || block instanceof AnvilBlock)
            cir.setReturnValue(ActionResult.PASS);
    }

    @Inject(method = "interactItem", at = @At("HEAD"))
    private void orbit$windHop(PlayerEntity player, Hand hand, CallbackInfoReturnable<ActionResult> cir) {
        WindHop wh = ModuleManager.get(WindHop.class);
        if (wh.isEnabled() && player.getStackInHand(hand).isOf(Items.WIND_CHARGE)) wh.beforeThrow();
    }
}
