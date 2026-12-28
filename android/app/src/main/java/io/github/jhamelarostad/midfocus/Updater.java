package io.github.jhamelarostad.midfocus;

import android.app.PendingIntent;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finds a newer release on GitHub, checks the file and hands it to Android's installer. */
final class Updater {
    private static final String LIST = "https://api.github.com/repos/JhamelarOstad/mid-focus/releases?per_page=20";
    private static final long MAX = 100L << 20;

    /** An error whose words are meant for the person. */
    static class Say extends Exception { Say(String m) { super(m); } }

    private Updater() {}

    /** Phone files are mid-focus-1.2.3.apk, TV files mid-focus-tv-1.2.3.apk. Capitals don't matter: 1.0.1 was uploaded as mid-focus-TV. */
    private static final Pattern NAME = Pattern.compile("mid-focus-" + (BuildConfig.FLAVOR.equals("tv") ? "tv-" : "") + "(\\d+)\\.(\\d+)\\.(\\d+)\\.apk", Pattern.CASE_INSENSITIVE);

    private static int code(Matcher m) { return Integer.parseInt(m.group(1)) * 10000 + Integer.parseInt(m.group(2)) * 100 + Integer.parseInt(m.group(3)); }

    /** The newest release for this app, or null if this is it. */
    static JSONObject check() throws Exception {
        JSONArray all;
        HttpURLConnection c = open(LIST);
        try {
            if (c.getResponseCode() != 200) throw new Say("GitHub didn’t answer. Try again later.");
            ByteArrayOutputStream o = new ByteArrayOutputStream(); copy(c.getInputStream(), o, null, 4 << 20, 0);
            all = new JSONArray(new String(o.toByteArray(), StandardCharsets.UTF_8));
        } catch (IOException e) { throw new Say("No internet, or GitHub is busy."); }
        finally { c.disconnect(); }
        JSONObject best = null; int top = BuildConfig.VERSION_CODE;
        for (int i = 0; i < all.length(); i++) {
            JSONObject r = all.getJSONObject(i);
            if (r.optBoolean("draft") || r.optBoolean("prerelease")) continue;
            JSONArray files = r.getJSONArray("assets");
            for (int j = 0; j < files.length(); j++) {
                JSONObject f = files.getJSONObject(j); Matcher m = NAME.matcher(f.getString("name"));
                if (!m.matches() || code(m) <= top) continue;
                top = code(m);
                best = new JSONObject().put("version", m.group(1) + "." + m.group(2) + "." + m.group(3)).put("code", top).put("notes", r.isNull("body") ? "" : r.optString("body"))
                        .put("url", f.getString("browser_download_url")).put("size", f.optLong("size")).put("digest", f.isNull("digest") ? "" : f.optString("digest"));
            }
        }
        return best;
    }

    static void install(JSONObject u) throws Exception {
        String url = u.getString("url"), digest = u.optString("digest");
        if (!url.startsWith("https://github.com/JhamelarOstad/mid-focus/releases/download/")) throw new Say("That isn’t our download.");
        File f = new File(App.it.getCacheDir(), "update.apk");
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        HttpURLConnection c = open(url);
        try (OutputStream o = new FileOutputStream(f)) {
            if (c.getResponseCode() != 200) throw new Say("The download didn’t start. Try again later.");
            copy(c.getInputStream(), o, sha, MAX, u.optLong("size"));
        } catch (IOException e) { throw new Say("The download stopped. Try again."); }
        finally { c.disconnect(); }
        StringBuilder hex = new StringBuilder("sha256:"); for (byte b : sha.digest()) hex.append(String.format("%02x", b));
        if (!digest.isEmpty() && !digest.equalsIgnoreCase(hex.toString())) { f.delete(); throw new Say("The download was damaged. Try again."); }
        trusted(f, u.getInt("code"));

        PackageInstaller in = App.it.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(App.it.getPackageName());
        try (PackageInstaller.Session s = in.openSession(in.createSession(p))) {
            try (InputStream i = new FileInputStream(f); OutputStream o = s.openWrite("app", 0, f.length())) { copy(i, o, null, MAX, 0); s.fsync(o); }
            /* Android fills in its answer, so this one intent has to be changeable. It names our own receiver. */
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(App.it, 1, new Intent(App.it, Events.class).setAction("installed"), flags).getIntentSender());
        }
        f.delete();
    }

    /** Android would refuse a foreign file too, but only after asking. Check first: our app, our key, really newer. */
    @SuppressWarnings("deprecation")
    private static void trusted(File f, int code) throws Exception {
        PackageManager m = App.it.getPackageManager();
        int flag = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo a = m.getPackageArchiveInfo(f.getPath(), flag), b = m.getPackageInfo(App.it.getPackageName(), flag);
        if (a == null || !App.it.getPackageName().equals(a.packageName) || a.versionCode != code || code <= BuildConfig.VERSION_CODE || signers(a).isEmpty() || !signers(a).equals(signers(b))) {
            f.delete(); throw new Say("That file isn’t a proper Mid Focus update, so it wasn’t installed.");
        }
    }

    @SuppressWarnings("deprecation")
    private static Set<Signature> signers(PackageInfo p) {
        Signature[] s = Build.VERSION.SDK_INT >= 28 ? p.signingInfo == null ? null : p.signingInfo.getApkContentsSigners() : p.signatures;
        return s == null ? Set.of() : new HashSet<>(Arrays.asList(s));
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "mid-focus-app");
        return c;
    }

    /** With a size it also tells the page how far the download is. */
    private static void copy(InputStream in, OutputStream out, MessageDigest d, long max, long size) throws IOException {
        byte[] b = new byte[1 << 16]; int n, told = -1; long sum = 0;
        while ((n = in.read(b)) > 0) {
            if ((sum += n) > max) throw new IOException("too big");
            out.write(b, 0, n); if (d != null) d.update(b, 0, n);
            int pct = size > 0 ? (int) Math.min(100, sum * 100 / size) : 0;
            if (size > 0 && pct / 5 != told) { told = pct / 5; Web.js("Native.progress(" + pct + ")"); }
        }
    }
}
