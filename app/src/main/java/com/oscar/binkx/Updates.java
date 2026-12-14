package com.oscar.binkx;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.os.Build;

import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;

/** Binkx updates: checks the public GitHub release, notifies, and (in MainActivity) installs in one tap. */
public final class Updates {
    static final String LATEST = "https://api.github.com/repos/oscarowkr/Binkx-Browser/releases/latest";
    static final String RELEASES = "https://github.com/oscarowkr/Binkx-Browser/releases/latest";

    /** {version, apk, notes} of the newest release, or null if offline / none. Blocking: call off the main thread. */
    static volatile boolean tester; // tester mode: also offered test builds before they go public
    static void loadTester(Context ctx) { tester = ctx.getSharedPreferences("binkx", Context.MODE_PRIVATE).getBoolean("tester", false); }
    static JSONObject latest() {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(tester ? LATEST.replace("/latest", "?per_page=1") : LATEST).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(8000);
            c.setRequestProperty("Accept", "application/vnd.github+json");
            if (c.getResponseCode() != 200) return null;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            try (InputStream in = c.getInputStream()) { byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) b.write(buf, 0, n); }
            String raw = b.toString("UTF-8").trim();
            JSONObject r = raw.startsWith("[") ? new JSONArray(raw).getJSONObject(0) : new JSONObject(raw); // testers get the newest build, test or public
            String tag = r.optString("tag_name", "").replaceFirst("^v", "").replaceFirst("-.*$", "");
            String apk = null;
            JSONArray as = r.optJSONArray("assets");
            if (as != null) for (int i = 0; i < as.length(); i++) {
                JSONObject a = as.getJSONObject(i);
                if (a.optString("name").endsWith(".apk")) apk = a.optString("browser_download_url");
            }
            JSONObject o = new JSONObject();
            o.put("version", tag);
            o.put("name", r.optString("name", ""));
            o.put("apk", apk == null ? RELEASES : apk);
            o.put("notes", r.optString("body", ""));
            return o;
        } catch (Exception e) { return null; }
    }

    static String current(Context ctx) {
        try { PackageInfo p = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0); return p.versionName; }
        catch (Exception e) { return "0"; }
    }

    /** true if a is a newer version than b (1.10.0 > 1.9.3) */
    static boolean newer(String a, String b) {
        String[] x = legacy(a.split("\\.")), y = legacy(b.split("\\."));
        for (int i = 0; i < Math.max(x.length, y.length); i++) {
            int p = i < x.length ? num(x[i]) : 0, q = i < y.length ? num(y[i]) : 0;
            if (p != q) return p > q;
        }
        return false;
    }
    // 1.10–1.12.x were the old internal numbers; they count as older than the new public-style 1.x
    private static String[] legacy(String[] v) { if (v.length > 1 && num(v[0]) == 1 && num(v[1]) >= 10) { String[] c = v.clone(); c[0] = "0"; return c; } return v; }
    private static int num(String s) { try { return Integer.parseInt(s.replaceAll("\\D", "")); } catch (Exception e) { return 0; } }

    static void schedule(Context ctx) {
        PeriodicWorkRequest req = new PeriodicWorkRequest.Builder(Check.class, 8, TimeUnit.HOURS)
                .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
                .build();
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("binkx-updates", ExistingPeriodicWorkPolicy.KEEP, req);
    }

    static void notifyUpdate(Context ctx, String version, String name) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("updates", "Binkx updates", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = new Intent(ctx, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP).putExtra("binkxUpdate", true);
        PendingIntent pi = PendingIntent.getActivity(ctx, 7, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder n = new NotificationCompat.Builder(ctx, "updates")
                .setSmallIcon(R.mipmap.ic_launcher_mono)
                .setContentTitle((name == null || name.isEmpty() ? "Binkx " + version : name) + " is here ✨")
                .setContentText("Tap to update — it only takes a few seconds")
                .setContentIntent(pi).setAutoCancel(true);
        try { NotificationManagerCompat.from(ctx).notify(42, n.build()); } catch (SecurityException ignored) { }
    }

    public static class Check extends Worker {
        public Check(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }
        @NonNull @Override public Result doWork() {
            Context ctx = getApplicationContext();
            loadTester(ctx);
            JSONObject l = latest();
            if (l == null) return Result.success();
            String v = l.optString("version");
            android.content.SharedPreferences sp = ctx.getSharedPreferences("binkx", Context.MODE_PRIVATE);
            if (newer(v, current(ctx)) && !v.equals(sp.getString("notified", ""))) {
                Updates.notifyUpdate(ctx, v, l.optString("name"));
                sp.edit().putString("notified", v).apply();
            }
            return Result.success();
        }
    }
}
