package io.github.jhamelarostad.midfocus;

/** The TV has no Friends, so nothing to push. */
final class Push {
    private Push() {}
    static boolean start() { return false; }
    static String token() { return ""; }
    static void forget() {}
}
