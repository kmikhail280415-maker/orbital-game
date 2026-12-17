package orbit.client.module.modules;

import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import orbit.client.module.Category;
import orbit.client.setting.NumberSetting;
import orbit.client.module.Module;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Следит за очередью 2b2t: показывает позицию в HUD и пищит, когда очередь почти прошла. */
public class QueueNotifier extends Module {
    private static final Pattern POS = Pattern.compile("(?i)position in queue:?\\s*(\\d+)");
    public static int position = -1;
    private boolean warned;
    private final NumberSetting alertAt = number("Сигнал на", 10, 1, 100, 1);

    public QueueNotifier() { super("QueueNotifier", Category.MISC, "Позиция в очереди 2b2t и сигнал на 10"); }

    public void onMessage(Text message) {
        Matcher m = POS.matcher(message.getString());
        if (!m.find()) return;
        position = Integer.parseInt(m.group(1));
        if (position <= alertAt.getInt() && !warned && mc.player != null) {
            warned = true;
            mc.player.playSound(SoundEvents.BLOCK_NOTE_BLOCK_PLING.value(), 1f, 1f);
        }
        if (position > alertAt.getInt()) warned = false;
    }

    public void reset() { position = -1; warned = false; }
}
