package io.github.jhamelarostad.midfocus;

import android.content.Intent;

/** A TV has no home screen widgets. */
final class Widgets {
    private Widgets() {}
    static void set(String json) {}
    static String ticks() { return "[]"; }
    static void tap(Intent i) {}
    static void done(String id, long at) {}
    static void refresh() {}
    static void timer() {}
    static boolean canPin() { return false; }
    static void pin(String kind) {}
}
