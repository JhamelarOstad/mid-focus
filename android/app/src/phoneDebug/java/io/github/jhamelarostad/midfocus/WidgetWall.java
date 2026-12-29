package io.github.jhamelarostad.midfocus;

import android.app.Activity;
import android.appwidget.AppWidgetHost;
import android.appwidget.AppWidgetHostView;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.os.Bundle;
import android.util.Log;
import android.util.SizeF;
import android.view.View;
import android.view.ViewGroup;
import android.widget.AdapterView;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Test build only: a small home screen that shows our own widgets at the sizes it is told, takes their pictures and taps them.
    show: "todo:240x240,timer:300x140"  shots: a folder name  tap: "todo:w_tick:0" (name of the view, and the row in a list) */
public class WidgetWall extends Activity {
    private AppWidgetHost host;
    private LinearLayout wall;
    private final Map<String, AppWidgetHostView> views = new HashMap<>();

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        host = new AppWidgetHost(this, 77);
        host.deleteHost();
        ScrollView s = new ScrollView(this);
        wall = new LinearLayout(this);
        wall.setOrientation(LinearLayout.VERTICAL);
        s.addView(wall);
        setContentView(s);
        host.startListening();
        onNewIntent(getIntent());
    }

    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String show = i.getStringExtra("show"), shots = i.getStringExtra("shots"), tap = i.getStringExtra("tap");
        if (show != null) show(show);
        if (tap != null) tap(tap.split(":"));
        if (shots != null) wall.postDelayed(() -> shoot(shots), 2500);
    }

    private void show(String all) {
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        host.deleteHost();
        host.startListening();
        wall.removeAllViews();
        views.clear();
        float d = getResources().getDisplayMetrics().density;
        for (String one : all.split(",")) {
            String kind = one.split(":")[0], size = one.split(":")[1];
            int w = Integer.parseInt(size.split("x")[0]), h = Integer.parseInt(size.split("x")[1]), id = host.allocateAppWidgetId();
            Bundle o = new Bundle();
            o.putParcelableArrayList(AppWidgetManager.OPTION_APPWIDGET_SIZES, new ArrayList<>(List.of(new SizeF(w, h))));
            ComponentName c = new ComponentName(this, getPackageName() + ".Widgets" + Character.toUpperCase(kind.charAt(0)) + kind.substring(1));
            boolean ok = m.bindAppWidgetIdIfAllowed(id, c, o);
            Log.i("wall", kind + " bound " + ok);
            if (!ok) continue;
            AppWidgetHostView v = host.createView(getApplicationContext(), id, m.getAppWidgetInfo(id));
            v.setPadding(0, 0, 0, 0);
            LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(Math.round(w * d), Math.round(h * d));
            p.bottomMargin = 20;
            FrameLayout f = new FrameLayout(this);
            f.addView(v, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            wall.addView(f, p);
            views.put(one, v);
            views.putIfAbsent(kind, v);
        }
    }

    private void shoot(String folder) {
        File dir = new File(getFilesDir(), folder);
        dir.mkdirs();
        for (Map.Entry<String, AppWidgetHostView> e : views.entrySet()) {
            View v = e.getValue();
            if (!e.getKey().contains(":") || v.getWidth() == 0) continue;
            Bitmap b = Bitmap.createBitmap(v.getWidth(), v.getHeight(), Bitmap.Config.ARGB_8888);
            v.draw(new Canvas(b));
            try (FileOutputStream o = new FileOutputStream(new File(dir, e.getKey().replace(':', '-') + ".png"))) { b.compress(Bitmap.CompressFormat.PNG, 100, o); } catch (java.io.IOException x) { Log.w("wall", x); }
        }
        Log.i("wall", "shot " + folder);
    }

    private void tap(String[] t) {
        View v = views.get(t[0]);
        if (v != null && t.length > 2) { AdapterView<?> l = v.findViewById(R.id.w_items); v = l == null ? null : l.getChildAt(Integer.parseInt(t[2])); }
        if (v != null) v = v.findViewById(getResources().getIdentifier(t[1], "id", getPackageName()));
        Log.i("wall", "tap " + String.join(":", t) + " " + (v != null && v.performClick()));
    }

    @Override protected void onDestroy() { host.stopListening(); super.onDestroy(); }
}
