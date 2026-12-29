package io.github.jhamelarostad.mehfocus;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.TreeMap;

/** Answers the questions parity.js asks, one JSON per line. */
class CoreTest {
    public static void main(String[] a) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, "UTF-8")); java.io.PrintStream out = new java.io.PrintStream(System.out, false, "UTF-8"); String l;
        while ((l = in.readLine()) != null) {
            JSONObject q = new JSONObject(l); long now = q.getLong("now"); Core.Db x = Core.clean(q.getJSONObject("a"), now), y = Core.clean(q.getJSONObject("b"), now);
            List<String> r = new ArrayList<>(); r.add(Core.write(x, null, 0)); r.add(Core.write(y, null, 0));
            r.add(Core.write(Core.syncMerge(x, y, now, new HashMap<>()), null, 0)); r.add(Core.write(Core.syncMerge(y, x, now, new HashMap<>()), null, 0));
            TreeMap<String, Core.Day> d = Core.buildDays(x.sessions); String t = Core.dayKey(now); StringBuilder b = new StringBuilder(); for (String k : d.keySet()) b.append(k).append('=').append(d.get(k).t).append(','); r.add(b.toString());
            r.add(Core.streak(d, t) + " " + Core.bestStreak(d) + " " + String.join(",", Core.weekKeys(t, q.getInt("ws"), q.getInt("off"))) + " " + Core.dur(q.getLong("ms")) + " " + Core.clock(q.getLong("ms"), true) + " " + Core.clock(q.getLong("ms"), false));
            StringBuilder c = new StringBuilder(); Core.canon(c, q.getJSONObject("a")); r.add(c.toString());
            Core.merge(x, y, now); r.add(Core.write(x, null, 0));
            out.println(new JSONArray(r).toString());
        }
        out.flush();
    }
}
