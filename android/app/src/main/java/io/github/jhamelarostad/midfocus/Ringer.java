package io.github.jhamelarostad.midfocus;

import android.content.Context;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;

/** Plays the end ring, also with the screen off. Used on the main thread only. */
final class Ringer {
    private static MediaPlayer player;
    private static AudioFocusRequest focus;
    static long last;
    /** Runs once when the ring that is playing now ends or is stopped. */
    static Runnable after;

    static boolean playing() { return player != null; }

    private Ringer() {}

    /** As an alarm it sounds in silent mode too; otherwise it follows the media volume and stays in the headphones. */
    static void play(String name, int vol, boolean vibrate) {
        stop();
        last = System.currentTimeMillis();
        App.prefs().edit().putLong("rang", last).apply();
        if (vibrate) App.it.getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(new long[] { 0, 220, 140, 220 }, -1));
        if (vol <= 0) return;
        boolean alarm = !"0".equals(App.prefs().getString("js.alarm", "1"));
        AudioAttributes at = new AudioAttributes.Builder().setUsage(alarm ? AudioAttributes.USAGE_ALARM : AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();
        MediaPlayer p = new MediaPlayer();
        try (AssetFileDescriptor f = App.it.getAssets().openFd("www/rings/" + (name.matches("[a-z]+") ? name : "hassium") + ".mp3")) {
            p.setAudioAttributes(at);
            p.setDataSource(f.getFileDescriptor(), f.getStartOffset(), f.getLength());
            p.setWakeMode(App.it, PowerManager.PARTIAL_WAKE_LOCK);
            p.setVolume(vol / 100f, vol / 100f);
            p.setOnCompletionListener(x -> stop());
            p.prepare();
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK).setAudioAttributes(at).build();
            audio().requestAudioFocus(focus);
            player = p;
            p.start();
        } catch (Exception e) { p.release(); player = null; }
    }

    static void stop() {
        if (player != null) { player.release(); player = null; }
        if (focus != null) { audio().abandonAudioFocusRequest(focus); focus = null; }
        Runnable r = after;
        after = null;
        if (r != null) r.run();
    }

    private static AudioManager audio() { return (AudioManager) App.it.getSystemService(Context.AUDIO_SERVICE); }
}
