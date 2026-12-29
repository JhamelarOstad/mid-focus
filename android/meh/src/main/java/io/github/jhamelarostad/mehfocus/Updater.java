package io.github.jhamelarostad.mehfocus;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds a newer meh-focus-1.2.3.apk among the GitHub releases, checks it and hands it to Android's installer. */
final class Updater {
    private static final String LIST = "https://api.github.com/repos/JhamelarOstad/mid-focus/releases?per_page=30", FROM = "https://github.com/JhamelarOstad/mid-focus/releases/download/";
    private static final Pattern NAME = Pattern.compile("meh-focus-(\\d{1,3})\\.(\\d{1,2})\\.(\\d{1,2})\\.apk", Pattern.CASE_INSENSITIVE);

    static final class Found { int code; String version, notes, url, digest; long size; }
    interface Progress { void at(int percent); }

    private Updater() {}

    private static int code(Matcher m) { return Integer.parseInt(m.group(1)) * 10000 + Integer.parseInt(m.group(2)) * 100 + Integer.parseInt(m.group(3)); }

    /** The newest release, or null if this is it. */
    static Found check() throws Exception {
        Net.Answer a = Net.call("GET", LIST, null, null, null);
        if (a.code != 200) throw new App.Say("GitHub didn’t answer. Try again later.");
        JSONArray all = new JSONArray(a.text); Found best = null; int top = BuildConfig.VERSION_CODE;
        for (int i = 0; i < all.length(); i++) {
            JSONObject r = all.getJSONObject(i); if (r.optBoolean("draft") || r.optBoolean("prerelease")) continue;
            JSONArray files = r.getJSONArray("assets");
            for (int j = 0; j < files.length(); j++) {
                JSONObject f = files.getJSONObject(j); Matcher m = NAME.matcher(f.getString("name"));
                if (!m.matches() || code(m) <= top) continue;
                best = new Found(); best.code = top = code(m); best.version = m.group(1) + "." + m.group(2) + "." + m.group(3); best.notes = r.isNull("body") ? "" : r.optString("body");
                best.url = f.getString("browser_download_url"); best.size = f.optLong("size"); best.digest = f.isNull("digest") ? "" : f.optString("digest");
            }
        }
        return best;
    }

    static void install(Found u, Progress say) throws Exception {
        if (!u.url.startsWith(FROM)) throw new App.Say("That isn’t our download.");
        File f = new File(App.it.getCacheDir(), "update.apk"); MessageDigest sha = MessageDigest.getInstance("SHA-256"); HttpURLConnection c = null;
        try (OutputStream o = new FileOutputStream(f)) {
            c = Net.open(u.url); if (c.getResponseCode() != 200) throw new App.Say("The download didn’t start. Try again later.");
            InputStream in = c.getInputStream(); byte[] b = new byte[32768]; int n, told = -1; long sum = 0;
            while ((n = in.read(b)) > 0) {
                if ((sum += n) > 50 << 20) throw new IOException("too big"); o.write(b, 0, n); sha.update(b, 0, n);
                int pct = u.size > 0 ? (int) Math.min(100, sum * 100 / u.size) : 0; if (pct / 5 != told) { told = pct / 5; App.MAIN.post(() -> say.at(pct)); }
            }
        } catch (IOException e) { throw new App.Say("The download stopped. Try again."); } finally { if (c != null) c.disconnect(); }
        StringBuilder hex = new StringBuilder("sha256:"); for (byte b : sha.digest()) hex.append(Character.forDigit(b >> 4 & 15, 16)).append(Character.forDigit(b & 15, 16));
        if (!u.digest.isEmpty() && !u.digest.equalsIgnoreCase(hex.toString())) { f.delete(); throw new App.Say("The download was damaged. Try again."); }
        if (!trusted(f, u.code)) { f.delete(); throw new App.Say("That file isn’t a proper Meh Focus update, so it wasn’t installed."); }

        PackageInstaller in = App.it.getPackageManager().getPackageInstaller(); PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(App.it.getPackageName());
        try (PackageInstaller.Session s = in.openSession(in.createSession(p))) {
            try (InputStream i = new FileInputStream(f); OutputStream o = s.openWrite("app", 0, f.length())) { byte[] b = new byte[32768]; int n; while ((n = i.read(b)) > 0) o.write(b, 0, n); s.fsync(o); }
            /* Android fills in its answer, so this one intent has to be changeable. It names our own receiver. */
            s.commit(PendingIntent.getBroadcast(App.it, 1, new Intent(App.it, Events.class).setAction("installed"), PendingIntent.FLAG_UPDATE_CURRENT).getIntentSender());
        }
        f.delete();
    }

    /** Android would refuse a foreign file too, but only after asking. Check first: our app, our key, really newer.
        The old signature flag is used on purpose: Android 9 leaves the new one empty for a file. */
    @SuppressWarnings("deprecation")
    private static boolean trusted(File f, int code) throws PackageManager.NameNotFoundException {
        PackageManager m = App.it.getPackageManager(); String me = App.it.getPackageName();
        PackageInfo a = m.getPackageArchiveInfo(f.getPath(), PackageManager.GET_SIGNATURES), b = m.getPackageInfo(me, PackageManager.GET_SIGNATURES);
        return a != null && me.equals(a.packageName) && a.versionCode == code && code > BuildConfig.VERSION_CODE && a.signatures != null && a.signatures.length > 0
                && new HashSet<Signature>(Arrays.asList(a.signatures)).equals(new HashSet<Signature>(Arrays.asList(b.signatures)));
    }
}
