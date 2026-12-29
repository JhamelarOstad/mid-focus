package io.github.jhamelarostad.mehfocus;

import android.app.Application;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;

public class App extends Application {
    static App it;
    static final Handler MAIN = new Handler(Looper.getMainLooper());

    @Override public void onCreate() { super.onCreate(); it = this; Engine.load(); }

    static SharedPreferences prefs() { return it.getSharedPreferences("meh", Context.MODE_PRIVATE); }
    @SuppressWarnings("unchecked") static <T> T service(String name) { return (T) it.getSystemService(name); }

    /** An error whose words are meant for the person. */
    static class Say extends Exception { Say(String m) { super(m); } }
    interface Job { void run() throws Exception; }
    interface Done { void done(String error); }
    /** Slow work off the main thread. done gets null, or what went wrong. */
    static void work(Job j, Done d) {
        new Thread(() -> {
            String e = null;
            try { j.run(); } catch (Say x) { e = x.getMessage(); } catch (Exception | OutOfMemoryError x) { e = "That didn’t work. Try again."; }
            String r = e; MAIN.post(() -> d.done(r));
        }).start();
    }
}
