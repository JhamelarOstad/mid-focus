package io.github.jhamelarostad.midfocus;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.LinkAddress;
import android.net.LinkProperties;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.PowerManager;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/** The optional MarvelTubes clock on the home Wi-Fi. Nothing is sent anywhere until an address was chosen in Settings. */
final class Tube {
    private static final ExecutorService LINE = Executors.newSingleThreadExecutor();
    private static final String AWAY = "The clock can’t be reached. Your timer works without it.";
    private static volatile int turn;
    private static volatile String say = "";

    private Tube() {}

    static JSONObject state() throws JSONException { return new JSONObject().put("addr", App.prefs().getString("tube", "")).put("name", App.prefs().getString("tube.name", "")).put("say", say); }

    /** The timer changed. tube is where the clock should be, or missing when it should be left alone. */
    static void plan(JSONObject p) {
        int mine = ++turn;
        String addr = App.prefs().getString("tube", "");
        JSONObject want = p.optJSONObject("tube");
        boolean on = App.prefs().getBoolean("tube.on", false);
        if (addr.isEmpty() || want == null && !on) return;
        PowerManager.WakeLock w = App.it.getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "midfocus:clock");
        w.acquire(60000);
        LINE.execute(() -> {
            try {
                Thread.sleep(200); /* a skip and a start often come together */
                for (int i = 0; mine == turn; i++) try {
                    TubeSync s = new TubeSync(line(addr), () -> mine != turn);
                    if (want == null) { s.release(); App.prefs().edit().putBoolean("tube.on", false).apply(); say = ""; break; }
                    if (want.getBoolean("run")) App.prefs().edit().putBoolean("tube.on", true).apply();
                    String r = s.follow(want, !on);
                    if (r != null) say = r;
                    break;
                } catch (TubeSync.Refused e) { say = "The clock said no: " + e.getMessage(); if (i > 1) break; Thread.sleep(1000); }
                catch (IOException e) { say = AWAY; if (i > 1) break; Thread.sleep(2000); }
            } catch (JSONException | InterruptedException | RuntimeException e) { say = TubeSync.STUCK; }
            finally { if (w.isHeld()) w.release(); }
        });
    }

    /** Checks an address someone typed, then remembers it. */
    static JSONObject connect(String typed) throws Exception {
        String a = typed.trim().replaceFirst("(?i)^http://", "").replaceFirst("[/?#].*$", "");
        if (!a.matches("[A-Za-z0-9.-]+(:\\d{1,5})?")) throw new Updater.Say("Type the address you open the clock’s page with, such as 192.168.0.25.");
        try { return keep(a, new TubeSync(line(a), () -> false).look()); }
        catch (TubeSync.Refused | JSONException e) { throw new Updater.Say("Something answered there, but it isn’t a MarvelTubes clock."); }
        catch (IOException e) { throw new Updater.Say(e instanceof Quiet ? e.getMessage() : "Nothing answered there. Check that the clock is on and on the same Wi-Fi."); }
    }

    static void forget() { turn++; say = ""; App.prefs().edit().remove("tube").remove("tube.name").remove("tube.on").apply(); }

    private static JSONObject keep(String addr, JSONObject all) throws JSONException {
        JSONObject h = all.optJSONObject("hardware");
        String name = h == null ? "" : h.optString("model");
        App.prefs().edit().putString("tube", addr).putString("tube.name", name.isEmpty() ? "MarvelTubes" : name).remove("tube.on").apply();
        say = "";
        return state();
    }

    /** Asks the up to 254 addresses next to the phone's own, once, only when the person taps Find. */
    static JSONObject find() throws Exception {
        Network n = wifi();
        LinkProperties lp = App.it.getSystemService(ConnectivityManager.class).getLinkProperties(n);
        byte[] me = null;
        if (lp != null) for (LinkAddress l : lp.getLinkAddresses()) if (l.getAddress() instanceof Inet4Address && l.getAddress().isSiteLocalAddress()) me = l.getAddress().getAddress();
        if (me == null) throw new Updater.Say("Couldn’t look around on this Wi-Fi. Type the clock’s address instead.");
        String base = (me[0] & 255) + "." + (me[1] & 255) + "." + (me[2] & 255) + ".";
        AtomicReference<JSONObject> got = new AtomicReference<>();
        AtomicReference<String> where = new AtomicReference<>();
        ExecutorService many = Executors.newFixedThreadPool(40);
        List<Future<?>> all = new ArrayList<>();
        for (int i = 1; i < 255; i++) {
            if (i == (me[3] & 255)) continue;
            String a = base + i;
            all.add(many.submit(() -> {
                if (got.get() != null) return;
                try { JSONObject j = new TubeSync(line(a, 1200), () -> false).look(); if (got.compareAndSet(null, j)) where.set(a); } catch (IOException | JSONException | RuntimeException e) { /* not a clock */ }
            }));
        }
        many.shutdown();
        many.awaitTermination(40, TimeUnit.SECONDS);
        many.shutdownNow();
        if (where.get() == null) throw new Updater.Say("No clock found on this Wi-Fi. Type its address instead.");
        return keep(where.get(), got.get());
    }

    private static final class Quiet extends IOException { Quiet(String m) { super(m); } }

    /** The Wi-Fi itself, also when mobile data or a VPN is what the phone uses for everything else. */
    private static Network wifi() throws IOException {
        ConnectivityManager c = (ConnectivityManager) App.it.getSystemService(Context.CONNECTIVITY_SERVICE);
        for (Network n : c.getAllNetworks()) {
            NetworkCapabilities k = c.getNetworkCapabilities(n);
            if (k != null && !k.hasTransport(NetworkCapabilities.TRANSPORT_VPN) && (k.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || k.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET))) return n;
        }
        throw new Quiet("Your phone isn’t on Wi-Fi.");
    }

    private static TubeSync.Http line(String addr) { return line(addr, 3000); }

    private static TubeSync.Http line(String addr, int patience) {
        return (method, path, body, revision) -> {
            Network n = wifi();
            int c = addr.indexOf(':');
            InetAddress ip = null;
            for (InetAddress x : n.getAllByName(c < 0 ? addr : addr.substring(0, c))) if (x instanceof Inet4Address) { ip = x; break; }
            /* This talks without encryption, so it never leaves the home network. */
            if (ip == null || !(ip.isSiteLocalAddress() || ip.isLinkLocalAddress())) throw new Quiet("That address isn’t on your home network.");
            HttpURLConnection h = (HttpURLConnection) n.openConnection(new URL("http://" + ip.getHostAddress() + (c < 0 ? "" : addr.substring(c)) + path));
            try {
                h.setConnectTimeout(patience); h.setReadTimeout(patience * 2);
                h.setInstanceFollowRedirects(false); h.setUseCaches(false);
                h.setRequestMethod(method);
                h.setRequestProperty("Connection", "close");
                if (revision != null && !revision.isEmpty()) h.setRequestProperty("If-Match", revision);
                if (body != null) {
                    byte[] b = body.toString().getBytes(StandardCharsets.UTF_8);
                    h.setDoOutput(true); h.setFixedLengthStreamingMode(b.length); h.setRequestProperty("Content-Type", "application/json");
                    try (OutputStream o = h.getOutputStream()) { o.write(b); }
                }
                int code = h.getResponseCode();
                ByteArrayOutputStream got = new ByteArrayOutputStream();
                try (InputStream in = code < 400 ? h.getInputStream() : h.getErrorStream()) {
                    byte[] b = new byte[8192];
                    for (int k; in != null && (k = in.read(b)) > 0; ) { got.write(b, 0, k); if (got.size() > 1 << 19) throw new IOException("too much"); }
                }
                JSONObject j;
                try { j = new JSONObject(got.toString("UTF-8")); } catch (JSONException e) { j = new JSONObject(); if (method.equals("GET")) throw new TubeSync.Refused("NOT_A_CLOCK", "no answer it understands"); }
                if (code < 200 || code > 299 || !j.optBoolean("ok", true)) {
                    JSONObject e = j.optJSONObject("error");
                    throw new TubeSync.Refused(e == null ? "HTTP_ERROR" : e.optString("code", "HTTP_ERROR"), e == null ? "error " + code : e.optString("message", e.optString("code", "error " + code)));
                }
                return j;
            } finally { h.disconnect(); }
        };
    }
}
