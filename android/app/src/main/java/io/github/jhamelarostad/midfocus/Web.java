package io.github.jhamelarostad.midfocus;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.MutableContextWrapper;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;

/** The one page of the app. It belongs to the process, not to the screen, so the timer keeps running after the app is swiped away. */
final class Web {
    static final String HOME = "https://jhamelarostad.github.io/mid-focus/";
    static final Handler MAIN = new Handler(Looper.getMainLooper());
    private static final Map<String, String> TYPES = Map.of("html", "text/html", "js", "text/javascript", "css", "text/css", "json", "application/json",
            "svg", "image/svg+xml", "png", "image/png", "woff2", "font/woff2", "mp3", "audio/mpeg", "txt", "text/plain");

    private static MutableContextWrapper context;
    private static WebView view;
    private static boolean loaded;
    private static final List<String> waiting = new ArrayList<>();

    private Web() {}

    static WebView get() {
        if (view == null) create();
        return view;
    }

    static void attach(Activity a, ViewGroup box) {
        WebView v = get();
        context.setBaseContext(a);
        if (v.getParent() != null) ((ViewGroup) v.getParent()).removeView(v);
        box.addView(v, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        v.requestFocus();
    }

    /** Only if the page is still in this activity's box: a newer activity may have taken it already. */
    static void detach(ViewGroup box) {
        if (view == null || view.getParent() != box) return;
        box.removeView(view);
        context.setBaseContext(App.it);
    }

    /** Runs script in the page, starting the page first if the system had stopped it. */
    static void js(String code) {
        MAIN.post(() -> {
            get();
            if (loaded) view.evaluateJavascript(code, null); else waiting.add(code);
        });
    }

    static boolean loaded() { return view != null && loaded; }

    /** Runs script only if the page is there anyway. */
    static void tell(String code) { MAIN.post(() -> { if (loaded()) view.evaluateJavascript(code, null); }); }

    static void ready() {
        MAIN.post(() -> {
            loaded = true;
            for (String c : waiting) view.evaluateJavascript(c, null);
            waiting.clear();
        });
    }

    static void answer(int id, boolean ok, Object value) {
        js("Native.answer(" + id + "," + ok + "," + (value == null ? "null" : value instanceof String s ? JSONObject.quote(s) : value.toString()) + ")");
    }

    @SuppressLint("SetJavaScriptEnabled")
    private static void create() {
        context = new MutableContextWrapper(App.it);
        view = new WebView(context);
        loaded = false;
        view.setBackgroundColor(MainActivity.page()); /* a see-through page would cost a blend on every frame */
        view.setOverScrollMode(WebView.OVER_SCROLL_NEVER);
        view.setHapticFeedbackEnabled(false);
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true); /* for files picked with Import */
        s.setTextZoom(100);
        s.setSupportZoom(false); /* no pinching */
        s.setBuiltInZoomControls(false);
        /* Without this mark the page would think it is inside Facebook or Instagram. */
        s.setUserAgentString(s.getUserAgentString().replace("; wv)", ")"));
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG);
        view.addJavascriptInterface(new Bridge(), "MidNative");
        view.setWebChromeClient(new Chrome());
        view.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString();
                return u.startsWith(HOME) ? asset(r.getUrl()) : null;
            }

            /* The app is one page. Everything else, such as the privacy page, opens in the browser. */
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (HOME.equals(u.buildUpon().clearQuery().fragment(null).build().toString())) return false;
                open(u);
                return true;
            }

            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                ViewGroup box = (ViewGroup) v.getParent();
                if (box != null) box.removeView(v);
                v.destroy();
                if (v == view) {
                    view = null;
                    if (MainActivity.current != null && box != null) attach(MainActivity.current, box);
                    else if (TimerService.running) get();
                }
                return true;
            }
        });
        view.loadUrl(HOME);
    }

    static void open(Uri u) {
        String s = u.getScheme();
        if (!"https".equals(s) && !"http".equals(s) && !"mailto".equals(s)) return;
        try { App.it.startActivity(new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
        catch (android.content.ActivityNotFoundException e) { js("toast('No browser found on this device.')"); }
    }

    private static WebResourceResponse asset(Uri u) {
        String p = u.getPath() == null ? "" : u.getPath().substring("/mid-focus/".length());
        if (p.isEmpty()) p = "index.html"; else if (p.endsWith("/")) p += "index.html";
        String type = TYPES.getOrDefault(p.substring(p.lastIndexOf('.') + 1), "application/octet-stream");
        String charset = type.startsWith("text/") || type.endsWith("json") || type.endsWith("xml") ? "utf-8" : null;
        try {
            return new WebResourceResponse(type, charset, 200, "OK", Map.of("Cache-Control", "no-store"), App.it.getAssets().open("www/" + p));
        } catch (IOException e) {
            if (p.startsWith("companions/")) return null; /* a download: let it go to the website */
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }
    }
}
