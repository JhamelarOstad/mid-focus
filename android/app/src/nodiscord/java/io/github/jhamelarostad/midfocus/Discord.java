package io.github.jhamelarostad.midfocus;

/** Stands in for the Discord status in builds without Discord's library (see the README), and on TV. */
final class Discord {
    private Discord() {}
    static String state() { return ""; }
    static void sync() {}
    static void off() {}
}
