package io.github.jhamelarostad.mehfocus;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** Plays the end ring, also with the screen off. Main thread only. */
final class Ringer {
    private static final long[] BUZZ = { 0, 220, 140, 220 };
    private static MediaPlayer player;

    private Ringer() {}

    static boolean playing() { return player != null; }

    @SuppressWarnings("deprecation")
    static void play(String name, int vol, boolean vibrate) {
        stop();
        if (vibrate) { Vibrator v = App.service(Context.VIBRATOR_SERVICE); if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(BUZZ, -1)); else v.vibrate(BUZZ, -1); }
        if (vol <= 0) return;
        MediaPlayer p = new MediaPlayer();
        try (AssetFileDescriptor f = App.it.getAssets().openFd("rings/" + name + ".mp3")) {
            /* As an alarm it sounds in silent mode too; otherwise it follows the media volume. */
            p.setAudioAttributes(new AudioAttributes.Builder().setUsage(Set.silent ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            p.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength());
            p.setWakeMode(App.it, PowerManager.PARTIAL_WAKE_LOCK);
            p.setVolume(vol / 100f, vol / 100f);
            p.setOnCompletionListener(x -> { stop(); TimerService.refresh(); });
            p.prepare(); player = p; p.start();
        } catch (Exception e) { p.release(); player = null; }
    }

    static void stop() { if (player != null) { player.release(); player = null; } }
}
