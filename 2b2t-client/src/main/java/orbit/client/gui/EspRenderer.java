package orbit.client.gui;

import com.mojang.blaze3d.pipeline.RenderPipeline;
import com.mojang.blaze3d.platform.DepthTestFunction;
import net.fabricmc.fabric.api.client.rendering.v1.world.WorldRenderContext;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gl.RenderPipelines;
import net.minecraft.client.render.LayeringTransform;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.RenderSetup;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexRendering;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.Entity;
import net.minecraft.entity.mob.Monster;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.shape.VoxelShape;
import net.minecraft.util.shape.VoxelShapes;
import orbit.client.module.ModuleManager;
import orbit.client.module.modules.AntiBot;
import orbit.client.module.modules.BlockESP;
import orbit.client.module.modules.Tracers;
import org.joml.Vector3f;

/** Линии в мире, видимые сквозь стены: обводка блоков (BlockESP) и трейсеры. */
public final class EspRenderer {
    private static final RenderPipeline PIPELINE = RenderPipelines.register(
            RenderPipeline.builder(RenderPipelines.RENDERTYPE_LINES_SNIPPET)
                    .withLocation(Identifier.of("orbit-client", "pipeline/esp_lines"))
                    .withDepthTestFunction(DepthTestFunction.NO_DEPTH_TEST)
                    .withDepthWrite(false)
                    .build());
    private static final RenderLayer LINES = RenderLayer.of("orbit_esp_lines",
            RenderSetup.builder(PIPELINE).layeringTransform(LayeringTransform.VIEW_OFFSET_Z_LAYERING).build());
    private static final VoxelShape CUBE = VoxelShapes.cuboid(new Box(0, 0, 0, 1, 1, 1));

    private EspRenderer() {}

    public static void init() { /* загружает класс и регистрирует пайплайн заранее */ }

    public static void render(WorldRenderContext ctx) {
        MinecraftClient mc = MinecraftClient.getInstance();
        if (mc.world == null || mc.player == null) return;
        boolean blocks = ModuleManager.on(BlockESP.class) && !BlockESP.found.isEmpty();
        Tracers tracers = ModuleManager.get(Tracers.class);
        if (!blocks && !tracers.isEnabled()) return;

        MatrixStack matrices = ctx.matrices();
        VertexConsumer buffer = ctx.consumers().getBuffer(LINES);
        Vec3d cam = mc.gameRenderer.getCamera().getCameraPos();

        if (blocks) {
            for (BlockESP.Entry e : BlockESP.found) {
                VertexRendering.drawOutline(matrices, buffer, CUBE,
                        e.pos().getX() - cam.x, e.pos().getY() - cam.y, e.pos().getZ() - cam.z, e.color(), 2f);
            }
        }

        if (tracers.isEnabled()) {
            float td = mc.getRenderTickCounter().getTickProgress(true);
            Vec3d start = Vec3d.fromPolar(mc.gameRenderer.getCamera().getPitch(), mc.gameRenderer.getCamera().getYaw()).multiply(0.5);
            MatrixStack.Entry entry = matrices.peek();
            for (Entity e : mc.world.getEntities()) {
                if (e == mc.player || e == mc.getCameraEntity() || AntiBot.isBot(e)) continue;
                int color;
                if (e instanceof PlayerEntity && tracers.players.get()) color = 0xFFFF4060;
                else if (e instanceof Monster && tracers.mobs.get()) color = 0xFFFFAA33;
                else continue;
                Vec3d end = e.getLerpedPos(td).add(0, e.getHeight() / 2, 0).subtract(cam);
                Vector3f normal = end.subtract(start).toVector3f().normalize();
                buffer.vertex(entry, (float) start.x, (float) start.y, (float) start.z).color(color)
                        .normal(entry, normal).lineWidth(tracers.width.getF());
                buffer.vertex(entry, (float) end.x, (float) end.y, (float) end.z).color(color)
                        .normal(entry, normal).lineWidth(tracers.width.getF());
            }
        }
    }
}
