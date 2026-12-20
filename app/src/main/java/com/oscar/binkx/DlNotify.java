package com.oscar.binkx;

import android.app.DownloadManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.widget.RemoteViews;

/** Live download notification with Binkx's wavy progress bar (Material 3 Expressive style). */
final class DlNotify {
    private static final String CH = "downloads";
    private static final Handler H = new Handler(Looper.getMainLooper());

    static void track(Context ctx, long id, String name) {
        Context app = ctx.getApplicationContext();
        NotificationManager nm = (NotificationManager) app.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CH, "Downloads", NotificationManager.IMPORTANCE_LOW));
        final int nid = (int) (7000 + (id % 1000));
        final float[] phase = {0};
        Runnable tick = new Runnable() {
            @Override public void run() {
                long done = 0, total = -1; int status = DownloadManager.STATUS_RUNNING;
                try {
                    DownloadManager dm = (DownloadManager) app.getSystemService(Context.DOWNLOAD_SERVICE);
                    Cursor c = dm.query(new DownloadManager.Query().setFilterById(id));
                    if (c != null) {
                        if (c.moveToFirst()) {
                            done = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                            total = c.getLong(c.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                            status = c.getInt(c.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        } else status = DownloadManager.STATUS_FAILED;
                        c.close();
                    }
                } catch (Exception e) { status = DownloadManager.STATUS_FAILED; }
                PendingIntent open = PendingIntent.getActivity(app, nid, new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE);
                if (status == DownloadManager.STATUS_SUCCESSFUL || status == DownloadManager.STATUS_FAILED) {
                    boolean ok = status == DownloadManager.STATUS_SUCCESSFUL;
                    Notification.Builder b = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(app, CH) : new Notification.Builder(app))
                            .setSmallIcon(android.R.drawable.stat_sys_download_done)
                            .setContentTitle(ok ? "Downloaded" : "Download didn't finish")
                            .setContentText(name).setAutoCancel(true).setContentIntent(open);
                    nm.notify(nid, b.build());
                    return;
                }
                float p = total > 0 ? Math.min(1f, done / (float) total) : -1f;
                phase[0] += 0.9f;
                RemoteViews v = new RemoteViews(app.getPackageName(), R.layout.notif_download);
                v.setTextViewText(R.id.dl_title, name);
                v.setTextViewText(R.id.dl_pct, p < 0 ? "" : Math.round(p * 100) + "%");
                v.setTextViewText(R.id.dl_sub, total > 0 ? size(done) + " of " + size(total) : size(done));
                v.setImageViewBitmap(R.id.dl_wave, wave(p, phase[0], app));
                Notification.Builder b = (Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(app, CH) : new Notification.Builder(app))
                        .setSmallIcon(android.R.drawable.stat_sys_download)
                        .setOngoing(true).setOnlyAlertOnce(true).setContentIntent(open)
                        .setCustomContentView(v).setCustomBigContentView(v)
                        .setStyle(new Notification.DecoratedCustomViewStyle());
                nm.notify(nid, b.build());
                H.postDelayed(this, 500);
            }
        };
        H.post(tick);
    }

    private static String size(long b) {
        if (b < 1024) return b + " B";
        if (b < 1024 * 1024) return Math.round(b / 1024f) + " KB";
        if (b < 1024L * 1024 * 1024) return String.format(java.util.Locale.UK, "%.1f MB", b / 1048576f);
        return String.format(java.util.Locale.UK, "%.2f GB", b / 1073741824f);
    }

    /** wavy filled part up to p, a small gap, then a flat track with a dot at the end */
    private static Bitmap wave(float p, float phase, Context ctx) {
        int w = 720, h = 48; float mid = h / 2f, amp = 7f, len = 44f, stroke = 10f;
        Bitmap bm = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(bm);
        boolean dark = (ctx.getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        int col = dark ? 0xFFA8C7FA : 0xFF1A73E8;
        Paint on = new Paint(Paint.ANTI_ALIAS_FLAG); on.setStyle(Paint.Style.STROKE); on.setStrokeWidth(stroke); on.setStrokeCap(Paint.Cap.ROUND); on.setColor(col);
        Paint off = new Paint(on); off.setColor((col & 0x00FFFFFF) | 0x40000000);
        float pw = p < 0 ? w * 0.35f : Math.max(stroke, (w - 24) * p);
        Path path = new Path();
        float start = stroke / 2;
        path.moveTo(start, mid);
        for (float x = start; x <= pw; x += 2) path.lineTo(x, mid + (float) Math.sin((x + phase * 10) / len * 2 * Math.PI) * amp);
        c.drawPath(path, on);
        float gap = pw + 14;
        if (gap < w - stroke) {
            c.drawLine(gap, mid, w - stroke, mid, off);
            Paint dot = new Paint(Paint.ANTI_ALIAS_FLAG); dot.setColor(col);
            c.drawCircle(w - stroke / 2, mid, stroke / 2, dot);
        }
        return bm;
    }
}
