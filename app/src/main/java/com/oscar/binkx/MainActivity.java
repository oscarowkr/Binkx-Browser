package com.oscar.binkx;

import android.app.Activity;
import android.app.DownloadManager;
import android.app.SearchManager;
import android.content.ActivityNotFoundException;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInfo;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Outline;
import android.os.CancellationSignal;
import android.view.ViewOutlineProvider;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Message;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.ViewGroup;
import android.view.MotionEvent;
import android.view.ContextThemeWrapper;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.URLUtil;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import androidx.credentials.Credential;
import androidx.credentials.CredentialManager;
import androidx.credentials.CredentialOption;
import androidx.credentials.CredentialManagerCallback;
import androidx.credentials.CustomCredential;
import androidx.credentials.GetCredentialRequest;
import androidx.credentials.GetCredentialResponse;
import androidx.credentials.exceptions.GetCredentialException;
import androidx.core.content.ContextCompat;
import com.google.android.libraries.identity.googleid.GetGoogleIdOption;
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.webkit.Profile;
import androidx.webkit.WebSettingsCompat;
import androidx.webkit.ProfileStore;
import androidx.webkit.WebViewAssetLoader;
import androidx.webkit.WebViewCompat;
import androidx.webkit.WebViewFeature;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Set;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Binkx Browse for Android.
 * The look (bars, tabs, menus, settings) is the Binkx UI in assets/ui, drawn by one transparent WebView.
 * Each browser tab is its own real Chromium WebView underneath it.
 */
public class MainActivity extends Activity {

    private static final String UI_URL = "https://appassets.androidplatform.net/assets/ui/index.html";
    private static final int FILE_CHOOSER = 42;
    private static final int MATCH = ViewGroup.LayoutParams.MATCH_PARENT;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final Map<Integer, WebView> tabs = new HashMap<>();
    private final Map<String, String[]> blobTokens = new HashMap<>();
    private final Map<Long, String> dlNames = new HashMap<>();
    private final Set<Integer> ghostTabs = new HashSet<>();
    private static final String GHOST_PROFILE = "ghost";

    private FrameLayout root;
    private PageHost pageHost;
    private WebView ui;
    private float density;

    private int insetGest; // space for the swipe-up line itself (some phones report far more than it needs)
    private int insetTop, insetBottom, insetLeft, insetRight, imeBottom;
    private boolean uiFull = true;      // UI covers the whole screen (new tab page, menus, tab switcher)
    private int uiHeightDp = 72;        // height of the UI strip when a page is showing
    private int pageTopDp = 0;          // space the UI reserves above the page (tablet top bar)
    private int pageBottomDp = 72;      // space the UI reserves below the page (phone bottom bar)
    private int shownTab = -1;
    private int nextNativeId = 100000;  // ids for tabs opened by pages (window.open)
    private int cardRadiusDp = 0, cardSideDp = 0, cardGapDp = 0; // page shown as a floating rounded card

    private volatile boolean adblock = false;
    private boolean desktopMode = false;
    private boolean pageDark = false;
    private boolean adblockStrict = false;
    private String pendingUpdateUrl = null;
    private String pendingWidget = null;
    private final java.util.Map<String, Object[]> linkOut = new java.util.concurrent.ConcurrentHashMap<>();

    // Chromebooks / keyboards: browser shortcuts work even while a web page has focus
    @Override
    public boolean dispatchKeyEvent(android.view.KeyEvent e) {
        if (e.getAction() == android.view.KeyEvent.ACTION_DOWN && e.isCtrlPressed() && uiReady) {
            String k = null;
            switch (e.getKeyCode()) {
                case android.view.KeyEvent.KEYCODE_T: k = e.isShiftPressed() ? "reopen" : "newtab"; break;
                case android.view.KeyEvent.KEYCODE_N: k = e.isShiftPressed() ? "ghost" : "newtab"; break;
                case android.view.KeyEvent.KEYCODE_W: k = "close"; break;
                case android.view.KeyEvent.KEYCODE_L: case android.view.KeyEvent.KEYCODE_K: k = "search"; break;
                case android.view.KeyEvent.KEYCODE_R: k = "reload"; break;
                case android.view.KeyEvent.KEYCODE_D: k = "bookmark"; break;
                case android.view.KeyEvent.KEYCODE_H: k = "history"; break;
                case android.view.KeyEvent.KEYCODE_J: k = "downloads"; break;
                case android.view.KeyEvent.KEYCODE_TAB: k = e.isShiftPressed() ? "prevtab" : "nexttab"; break;
            }
            if (k != null) { send("key", obj("k", k)); return true; }
        }
        if (e.getAction() == android.view.KeyEvent.ACTION_DOWN && e.isAltPressed() && uiReady) {
            if (e.getKeyCode() == android.view.KeyEvent.KEYCODE_DPAD_LEFT) { send("key", obj("k", "back")); return true; }
            if (e.getKeyCode() == android.view.KeyEvent.KEYCODE_DPAD_RIGHT) { send("key", obj("k", "forward")); return true; }
        }
        return super.dispatchKeyEvent(e);
    }
    // looks along the bottom strip of the page for fixed/sticky things you can tap (bottom nav bars, cookie buttons, chat bubbles…)
    // Looks at the strip under Binkx's bar. 2 = the page must make room (something sits right under the slim bar), 1 = only keep the bar slim (its buttons are off to the side), 0 = fine.
    // Ordinary scrolling pages just get a little extra space at the very end instead.
    private static final String PROBE_JS = "(()=>{try{const H=innerHeight,W=innerWidth,Z=__ZONE__,B=document.body,D=document.documentElement;const tap=e=>!!e.closest('a,button,input,select,textarea,label,summary,svg,[role=button],[role=tab],[role=link],[onclick],[tabindex]')||getComputedStyle(e).cursor==='pointer';const fixed=e=>{for(let n=e;n&&n!==B&&n!==D;n=n.parentElement){const p=getComputedStyle(n).position;if(p==='fixed'||p==='sticky')return true;}return false;};const half=126,mid=x=>x>W/2-half&&x<W/2+half;let lvl=0;const root=document.scrollingElement||D,rootMax=root.scrollHeight-H;const lift=e=>{let end=null;for(let n=e;n&&n!==B&&n!==D;n=n.parentElement){if(n.scrollHeight>n.clientHeight+4&&/auto|scroll/.test(getComputedStyle(n).overflowY)){if(n.scrollTop+n.clientHeight<n.scrollHeight-6)return [true,n];end=end||n;}}if(rootMax>4&&!/hidden|clip/.test(getComputedStyle(D).overflowY+(getComputedStyle(B).overflowY))){if(root.scrollTop<rootMax-6)return [true,root];end=end||root;}return [false,end];};let stuck=null;for(const y of [H-12,H-Z*0.35,H-Z*0.7])for(let x=W*0.08;x<W;x+=W*0.05){const e=document.elementFromPoint(x,y);if(!e)continue;const t=tap(e);if(t&&fixed(e)){if(mid(x))return 2;lvl=1;}if((!stuck||stuck[1]===root)&&(t||/^(IFRAME|CANVAS|EMBED|OBJECT)$/.test(e.tagName))){const l=lift(e);if(!l[0]&&!fixed(e)){if(mid(x)||l[1]===root)stuck=l;else lvl=1;}}}const paint=(e,n)=>{for(;e;e=e.parentElement){const s=getComputedStyle(e),m=s.backgroundColor.match(/[\\d.]+/g)||[];if(/^(IMG|svg|VIDEO|CANVAS)$/i.test(e.tagName)||s.backgroundImage!=='none'||(m.length===3||+m[3]>0.05))return true;if(e===n)return false;}return false;};for(const n of document.querySelectorAll('body *')){const s=getComputedStyle(n);if(s.position!=='fixed'&&s.position!=='sticky')continue;if(s.visibility==='hidden'||s.display==='none'||+s.opacity===0||s.pointerEvents==='none')continue;const r=n.getBoundingClientRect();if(r.width>W*0.4&&r.height>24&&r.height<H*0.4&&r.bottom>H-Z&&r.top<H-8&&n.querySelector('a,button,svg,img,[role]')){let hit=false;for(const x of [W/2-60,W/2,W/2+60]){const e=document.elementFromPoint(x,Math.min(H-6,Math.max(r.top+4,H-40)));if(e&&n.contains(e)&&paint(e,n))hit=true;}if(hit)return 2;lvl=1;}}if(!stuck)return lvl;const sc=stuck[1];if(sc===root){if(window.__bxRoom)return lvl;window.__bxRoom=1;const h0=root.scrollHeight,s=document.createElement('style');D.appendChild(s);for(const css of ['html{padding-bottom:'+Z+'px!important}','body::after{content:\"\"!important;display:block!important;clear:both;width:100%;height:'+Z+'px!important}']){s.textContent=css;if(root.scrollHeight>=h0+Z*0.6)return lvl;}s.remove();}if(sc)addEventListener('resize',()=>{sc.scrollTop=sc.scrollHeight},{once:true});return 2;}catch(e){return 0;}})()";
    private final java.util.Map<Integer, PageDownloads> pageDownloads = new HashMap<>();   // pages follow Binkx dark mode
    private int textZoom = 100;         // page text size (%), ignores the system font scale
    private String mobileUA, desktopUA;

    private boolean uiReady = false;
    private String pendingOpen = null;
    private boolean backEnabled = false;
    private Object backCallback = null; // OnBackInvokedCallback on Android 13+

    private View customView;
    private WebChromeClient.CustomViewCallback customViewCallback;
    private ValueCallback<Uri[]> fileCallback;
    private BroadcastReceiver downloadReceiver;

    // ------------------------------------------------------------------ lifecycle

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        density = getResources().getDisplayMetrics().density;

        // edge-to-edge: draw behind status bar, navigation bar and camera cutout — no black bars
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = Build.VERSION.SDK_INT >= 30
                    ? WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS
                    : WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
        }

        root = new FrameLayout(this);
        root.setBackgroundColor(0xFFEEF0F6);
        pageHost = new PageHost(this);
        pageHost.setOutlineProvider(new ViewOutlineProvider() {
            @Override public void getOutline(View v, Outline o) { o.setRoundRect(0, 0, v.getWidth(), v.getHeight(), px(cardRadiusDp)); }
        });
        pageHost.setClipToOutline(true);
        root.addView(pageHost, new FrameLayout.LayoutParams(MATCH, MATCH));
        // v1.2: keep websites hidden until Binkx's start-up loader opens up (no flash of the page first)
        boolean night = (getResources().getConfiguration().uiMode & android.content.res.Configuration.UI_MODE_NIGHT_MASK) == android.content.res.Configuration.UI_MODE_NIGHT_YES;
        root.setBackgroundColor(night ? 0xFF1B1C21 : 0xFFEEF1F8);
        pageHost.setVisibility(View.INVISIBLE);
        main.postDelayed(() -> pageHost.setVisibility(View.VISIBLE), 8000); // safety net

        // the UI layer always covers the whole screen (resizing a WebView mid-animation is what made it laggy);
        // touches outside the bar fall through to the page underneath
        ui = new WebView(this) {
            private boolean passing = false;
            @Override public boolean dispatchTouchEvent(MotionEvent ev) {
                if (ev.getActionMasked() == MotionEvent.ACTION_DOWN) {
                    passing = !uiFull && !inUiStrip(ev.getX(), ev.getY()) && !onDivider(ev.getX(), ev.getY());
                    if (passing && pairA >= 0) { // tapping a side of a Tab Pair makes it the active tab
                        int hit = ev.getX() < pageHost.getLeft() + pairSplitPx() ? pairA : pairB;
                        if (hit != pairFocus) { pairFocus = hit; send("paneTap", obj("id", hit)); }
                    }
                }
                if (passing) return false;
                return super.dispatchTouchEvent(ev);
            }
        };
        ui.setBackgroundColor(Color.TRANSPARENT);
        setupUi();
        root.addView(ui, new FrameLayout.LayoutParams(MATCH, MATCH));
        setContentView(root);
        pendingWidget = getIntent() == null ? null : getIntent().getStringExtra("binkxWidget");
        Updates.schedule(this);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 9);

        ViewCompat.setOnApplyWindowInsetsListener(root, (v, insets) -> {
            Insets sys = insets.getInsets(WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            Insets ime = insets.getInsets(WindowInsetsCompat.Type.ime());
            insetTop = sys.top;
            insetBottom = sys.bottom;
            boolean gestures = insets.getInsets(WindowInsetsCompat.Type.tappableElement()).bottom == 0; // no ◁ ○ □ buttons
            insetGest = gestures ? Math.min(sys.bottom, px(26)) : sys.bottom;
            insetLeft = sys.left;
            insetRight = sys.right;
            imeBottom = ime.bottom;
            layoutViews();
            sendInsets();
            return WindowInsetsCompat.CONSUMED;
        });

        registerDownloadReceiver();
        pendingOpen = openTargetFrom(getIntent());
        ui.loadUrl(UI_URL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra("binkxUpdate", false)) { if (uiReady) send("openUpdate", new JSONObject()); return; }
        String widget = intent.getStringExtra("binkxWidget");
        if (widget != null) { if (uiReady) send("widget", obj("what", widget)); else pendingWidget = widget; return; }
        String target = openTargetFrom(intent);
        if (target == null) return;
        if (uiReady) send("open", obj("url", target));
        else pendingOpen = target;
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        density = getResources().getDisplayMetrics().density;
        send("dark", obj("on", isNight()));
        layoutViews();
        sendInsets();
    }

    @Override
    protected void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
        send("pause", new JSONObject());
    }

    @Override
    protected void onResume() {
        super.onResume();
        // back from "allow installs from Binkx": carry straight on with the update
        if (pendingUpdateUrl != null && (Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls())) {
            String u = pendingUpdateUrl; pendingUpdateUrl = null;
            downloadUpdate(u);
        } else if (pendingUpdateUrl != null) {
            send("updateState", obj("state", "needsPermission"));
        }
        if (uiReady) send("resume", new JSONObject());
    }

    @Override
    protected void onDestroy() {
        if (downloadReceiver != null) {
            try { unregisterReceiver(downloadReceiver); } catch (Exception ignored) { }
        }
        for (WebView w : tabs.values()) w.destroy();
        tabs.clear();
        ui.destroy();
        super.onDestroy();
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == FILE_CHOOSER && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
        }
    }

    // ------------------------------------------------------------------ back handling (predictive back on Android 13+)

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        if (customView != null) { hideCustomView(); return; }
        if (backEnabled) send("back", new JSONObject());
        else super.onBackPressed();
    }

    /** Only claim the back gesture when Binkx has something to go back to, so Android can show its back-to-home preview.
     *  Fix: on some phones (Samsung) a panel could close mid-gesture, Binkx then let go of the gesture and the release
     *  closed the whole app. Now Binkx holds on to the gesture until it finishes, and lets go a moment later. */
    private boolean backGesture = false;
    private final Runnable releaseBack = this::doReleaseBack;
    @android.annotation.SuppressLint("NewApi")
    private void updateBackCallback() {
        if (Build.VERSION.SDK_INT < 33) return;
        boolean want = backEnabled || customView != null;
        main.removeCallbacks(releaseBack);
        if (want && backCallback == null) {
            OnBackInvokedCallback cb;
            if (Build.VERSION.SDK_INT >= 34) {
                cb = new android.window.OnBackAnimationCallback() {
                    @Override public void onBackStarted(android.window.BackEvent e) { backGesture = true; }
                    @Override public void onBackCancelled() { backGesture = false; updateBackCallback(); }
                    @Override public void onBackInvoked() { backGesture = false; if (customView != null) hideCustomView(); else send("back", new JSONObject()); updateBackCallback(); }
                };
            } else {
                cb = () -> { if (customView != null) hideCustomView(); else send("back", new JSONObject()); };
            }
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
            backCallback = cb;
        } else if (!want && backCallback != null) {
            main.postDelayed(releaseBack, 450);
        }
    }
    @android.annotation.SuppressLint("NewApi")
    private void doReleaseBack() {
        if (backCallback == null || backEnabled || customView != null) return;
        if (backGesture) { main.postDelayed(releaseBack, 300); return; }
        getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
        backCallback = null;
    }

    // ------------------------------------------------------------------ layout

    private int px(int dp) { return Math.round(dp * density); }

    /** Holds the websites. It also draws frosted glass exactly where Binkx's bar floats:
     *  the page is recorded once, then a blurred copy of it is drawn inside each bar's outline. */
    @android.annotation.TargetApi(31)
    private class PageHost extends FrameLayout {
        float[] glass = new float[0]; // left, top, right, bottom, left radius, right radius (screen px) for each piece
        private android.graphics.RenderNode page;
        private final java.util.ArrayList<android.graphics.RenderNode> panes = new java.util.ArrayList<>();
        private android.graphics.RenderEffect frost;
        private boolean glassDark;
        void setGlassDark(boolean on) { if (on != glassDark) { glassDark = on; frost = null; invalidate(); } }
        private final android.graphics.Path outline = new android.graphics.Path();
        PageHost(Context c) { super(c); }
        // scrolling inside a box on the page never reaches WebView's scroll listener, so watch the finger too
        private float dragY; private int dragDir;
        @Override public boolean dispatchTouchEvent(MotionEvent e) {
            int a = e.getActionMasked();
            if (a == MotionEvent.ACTION_DOWN) { dragY = e.getY(); dragDir = 0; }
            else if (a == MotionEvent.ACTION_MOVE && e.getPointerCount() == 1) {
                float d = e.getY() - dragY; int dir = d < 0 ? 1 : -1;
                if (dir == dragDir) { if ((dir > 0) == (d < 0)) dragY = e.getY(); }
                else if (Math.abs(d) > px(26)) { dragDir = dir; dragY = e.getY(); send("drag", obj("id", shownTab, "down", dir > 0)); }
            }
            return super.dispatchTouchEvent(e);
        }
        private boolean on() { return Build.VERSION.SDK_INT >= 31 && glass.length > 0; }
        @Override public void onDescendantInvalidated(View child, View target) {
            super.onDescendantInvalidated(child, target);
            if (on()) invalidate(); // page moved: refresh the glass in the same frame
        }
        @Override protected void dispatchDraw(android.graphics.Canvas canvas) {
            if (!on() || !canvas.isHardwareAccelerated() || getWidth() == 0 || getHeight() == 0 || ui == null || ui.getVisibility() != View.VISIBLE) { super.dispatchDraw(canvas); return; }
            drawGlass(canvas);
        }
        private void drawGlass(android.graphics.Canvas canvas) {
            int w = getWidth(), h = getHeight(), pad = px(50);
            if (page == null || frost == null) {
                page = new android.graphics.RenderNode("binkxPage");
                page.setUseCompositingLayer(true, null); // the page is drawn once and reused
                android.graphics.ColorMatrix m = new android.graphics.ColorMatrix(); m.setSaturation(1.7f);
                if (glassDark) { android.graphics.ColorMatrix dim = new android.graphics.ColorMatrix(); dim.setScale(.36f, .36f, .36f, 1f); m.postConcat(dim); } // dark glass stays dark over white sites
                frost = android.graphics.RenderEffect.createColorFilterEffect(new android.graphics.ColorMatrixColorFilter(m),
                        android.graphics.RenderEffect.createBlurEffect(px(28), px(28), android.graphics.Shader.TileMode.CLAMP));
            }
            page.setPosition(0, 0, w, h);
            android.graphics.RecordingCanvas rc = page.beginRecording(w, h);
            try { super.dispatchDraw(rc); } finally { page.endRecording(); }
            canvas.drawRenderNode(page);
            for (int i = 0; i * 6 + 5 < glass.length; i++) {
                float l = glass[i * 6] - getLeft(), t = glass[i * 6 + 1] - getTop(), r = glass[i * 6 + 2] - getLeft(), b = glass[i * 6 + 3] - getTop();
                if (r - l < 2 || b - t < 2 || t >= h || b <= 0) continue;
                int x0 = Math.max(0, (int) l - pad), y0 = Math.max(0, (int) t - pad), x1 = Math.min(w, (int) r + pad), y1 = Math.min(h, (int) b + pad);
                if (x1 <= x0 || y1 <= y0) continue;
                while (panes.size() <= i) panes.add(new android.graphics.RenderNode("binkxGlass"));
                android.graphics.RenderNode g = panes.get(i);
                g.setPosition(x0, y0, x1, y1);
                g.setRenderEffect(frost);
                android.graphics.RecordingCanvas gc = g.beginRecording(x1 - x0, y1 - y0);
                try { gc.translate(-x0, -y0); gc.drawRenderNode(page); } finally { g.endRecording(); }
                float rl = glass[i * 6 + 4], rr = glass[i * 6 + 5];
                outline.reset();
                outline.addRoundRect(l, t, r, b, new float[]{ rl, rl, rr, rr, rr, rr, rl, rl }, android.graphics.Path.Direction.CW);
                int s = canvas.save();
                canvas.clipPath(outline);
                canvas.drawRenderNode(g);
                canvas.restoreToCount(s);
            }
        }
    }
    private float pageBlur = 0;
    private android.animation.ValueAnimator pageBlurAnim;
    /** The whole page softly goes out of focus behind menus, settings and search */
    @android.annotation.TargetApi(31)
    private void setPageBlurred(boolean on) {
        if (Build.VERSION.SDK_INT < 31) return;
        if (pageBlurAnim != null) pageBlurAnim.cancel();
        pageBlurAnim = android.animation.ValueAnimator.ofFloat(pageBlur, on ? 1f : 0f);
        pageBlurAnim.setDuration(on ? 280 : 220);
        pageBlurAnim.addUpdateListener(a -> {
            pageBlur = (float) a.getAnimatedValue();
            float r = pageBlur * px(20);
            pageHost.setRenderEffect(r < 1 ? null : android.graphics.RenderEffect.createBlurEffect(r, r, android.graphics.Shader.TileMode.CLAMP));
        });
        pageBlurAnim.start();
    }

    private void layoutViews() {
        if (pageHost == null || ui == null) return;
        FrameLayout.LayoutParams pl = (FrameLayout.LayoutParams) pageHost.getLayoutParams();
        // full-screen browsing: the page runs right down behind the gesture bar (status bar stays)
        boolean imm = immersive && pageTopDp == 0; // stays full-screen behind menus, settings and the tabs page too
        pl.topMargin = insetTop + px(pageTopDp) + px(cardGapDp);
        pl.leftMargin = insetLeft + px(cardSideDp);
        pl.rightMargin = insetRight + px(cardSideDp);
        pl.bottomMargin = imeBottom > 0 ? imeBottom : imm && pageBottomDp == 0 ? 0 : (imm ? insetGest : insetBottom) + px(pageBottomDp);
        pageHost.setLayoutParams(pl);
        pageHost.invalidateOutline();

        FrameLayout.LayoutParams ul = (FrameLayout.LayoutParams) ui.getLayoutParams();
        if (ul.height != MATCH) { ul.height = MATCH; ul.gravity = Gravity.TOP; ui.setLayoutParams(ul); }
        // keyboard open on a web page: the bottom bar steps aside
        ui.setVisibility(!uiFull && pageTopDp == 0 && imeBottom > 0 ? View.GONE : View.VISIBLE);
        if (pairA >= 0) pageHost.post(this::layoutPair);
    }

    private boolean immersive = false;
    private volatile int topTouchDp = 0; // notifications at the top of the screen
    private volatile int touchL = -1, touchR = -1; // the bar only catches taps between these (dp); -1 = full width
    private boolean inUiStrip(float x, float y) {
        if (topTouchDp > 0 && y < px(topTouchDp)) return true;
        if (pageTopDp > 0) return y < insetTop + px(uiHeightDp);          // tablet: bar on top
        if (y <= ui.getHeight() - (touchL >= 0 ? insetGest : insetBottom) - px(uiHeightDp)) return false; // phone: bar at the bottom
        return touchL < 0 || (x >= px(touchL) && x <= px(touchR));         // beside the slim bar belongs to the page
    }

    private void sendInsets() {
        JSONObject o = new JSONObject();
        try {
            o.put("top", insetTop / density);
            o.put("bottom", insetBottom / density);
            o.put("gest", insetGest / density);
            o.put("left", insetLeft / density);
            o.put("right", insetRight / density);
            o.put("ime", imeBottom / density);
        } catch (Exception ignored) { }
        send("insets", o);
    }

    private boolean isNight() {
        return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    // ------------------------------------------------------------------ the Binkx UI

    private void setupUi() {
        WebSettings s = ui.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        ui.setOverScrollMode(View.OVER_SCROLL_NEVER);
        ui.setVerticalScrollBarEnabled(false);
        ui.setHorizontalScrollBarEnabled(false);
        final WebViewAssetLoader loader = new WebViewAssetLoader.Builder()
                .addPathHandler("/assets/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();
        ui.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return loader.shouldInterceptRequest(request.getUrl());
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // the UI itself never navigates away
            }
        });
        ui.addJavascriptInterface(new Bridge(), "BinkxNative");
        ui.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = callback;
                Intent pick = new Intent(Intent.ACTION_GET_CONTENT).setType("*/*").addCategory(Intent.CATEGORY_OPENABLE)
                        .putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"*/*"});
                try { startActivityForResult(Intent.createChooser(pick, "Pick a file to send"), FILE_CHOOSER); }
                catch (ActivityNotFoundException e) { fileCallback = null; return false; }
                return true;
            }
        });
    }

    /** Sends an event to the Binkx UI: window.fromNative(name, data) */
    private void send(String event, JSONObject data) {
        final String js = "window.fromNative&&window.fromNative(" + JSONObject.quote(event) + "," + data.toString() + ")";
        main.post(() -> { if (ui != null) ui.evaluateJavascript(js, null); });
    }

    private static JSONObject obj(Object... kv) {
        JSONObject o = new JSONObject();
        try {
            for (int i = 0; i + 1 < kv.length; i += 2) o.put((String) kv[i], kv[i + 1] == null ? JSONObject.NULL : kv[i + 1]);
        } catch (Exception ignored) { }
        return o;
    }

    private String openTargetFrom(Intent intent) {
        if (intent == null) return null;
        if (Intent.ACTION_VIEW.equals(intent.getAction()) && intent.getData() != null) return intent.getData().toString();
        if (Intent.ACTION_WEB_SEARCH.equals(intent.getAction())) return intent.getStringExtra(SearchManager.QUERY);
        if (Intent.ACTION_SEND.equals(intent.getAction())) { handleShareIn(intent); return null; }
        return null;
    }

    /** Something shared *into* Binkx from another app: hand it to the UI so it can send it to your other devices. */
    private void handleShareIn(Intent intent) {
        final String text = intent.getStringExtra(Intent.EXTRA_TEXT);
        final Uri stream = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        new Thread(() -> {
            JSONObject o = new JSONObject();
            try {
                if (stream != null) {
                    String name = "file";
                    try (Cursor c = getContentResolver().query(stream, null, null, null, null)) {
                        if (c != null && c.moveToFirst()) {
                            int i = c.getColumnIndex(android.provider.OpenableColumns.DISPLAY_NAME);
                            if (i >= 0) name = c.getString(i);
                        }
                    }
                    try (InputStream in = getContentResolver().openInputStream(stream)) {
                        ByteArrayOutputStream bo = new ByteArrayOutputStream();
                        byte[] buf = new byte[65536]; int n, total = 0;
                        while (in != null && (n = in.read(buf)) > 0) { bo.write(buf, 0, n); total += n; if (total > 14 * 1024 * 1024) throw new Exception("too big"); }
                        o.put("name", name);
                        o.put("mime", getContentResolver().getType(stream));
                        o.put("data", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
                    }
                } else if (text != null) {
                    o.put("text", text);
                }
            } catch (Exception e) {
                try { o.put("error", "That file is too big to send (14 MB max)"); } catch (Exception ignored) { }
            }
            main.post(() -> { if (uiReady) send("shareIn", o); else pendingShare = o; });
        }).start();
    }
    private JSONObject pendingShare = null;

    @android.annotation.SuppressLint("RequiresFeature")
    private void googleSignIn() { googleSignIn(false); }
    /** Sign in with Google. If the button flow closes instantly (some phones do this silently), retry once with the classic account sheet. */
    private void googleSignIn(boolean classic) {
        String clientId = getString(R.string.google_web_client_id).trim();
        if (clientId.isEmpty()) { send("account", obj("error", "setup")); return; }
        final long started = android.os.SystemClock.elapsedRealtime();
        CredentialOption option = classic
                ? new com.google.android.libraries.identity.googleid.GetGoogleIdOption.Builder()
                    .setServerClientId(clientId).setFilterByAuthorizedAccounts(false).setAutoSelectEnabled(false).build()
                : new com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption.Builder(clientId).build();
        GetCredentialRequest request = new GetCredentialRequest.Builder().addCredentialOption(option).build();
        CredentialManager.create(this).getCredentialAsync(this, request, new CancellationSignal(), ContextCompat.getMainExecutor(this),
                new CredentialManagerCallback<GetCredentialResponse, GetCredentialException>() {
                    @Override public void onResult(GetCredentialResponse result) {
                        Credential c = result.getCredential();
                        if (c instanceof CustomCredential && GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL.equals(c.getType())) {
                            try {
                                GoogleIdTokenCredential g = GoogleIdTokenCredential.Companion.createFrom(c.getData());
                                send("account", obj("idToken", g.getIdToken(), "name", g.getDisplayName(),
                                        "picture", g.getProfilePictureUri() == null ? "" : g.getProfilePictureUri().toString()));
                            } catch (Exception e) { send("account", obj("error", e.getMessage())); }
                        } else send("account", obj("error", "Unexpected sign-in result"));
                    }
                    @Override public void onError(GetCredentialException e) {
                        long took = android.os.SystemClock.elapsedRealtime() - started;
                        boolean cancel = e instanceof androidx.credentials.exceptions.GetCredentialCancellationException;
                        boolean instant = took < 1500;
                        if (!classic && (instant || !cancel)) { googleSignIn(true); return; } // try the other Google sheet once
                        boolean userCancelled = cancel && !instant && (e.getMessage() == null || !e.getMessage().contains("blocked"));
                        String msg = e.getMessage() == null ? e.getClass().getSimpleName() : e.getMessage();
                        send("account", obj("error", userCancelled ? "cancelled" : msg + " (" + e.getClass().getSimpleName() + ")",
                                "type", e.getClass().getSimpleName()));
                    }
                });
    }

    /** Everything the UI can ask Android to do. Called on a background thread, so we hop to the main thread. */
    // ---- updates: download the APK with progress, then hand it to Android's installer ----
    private void downloadUpdate(String url) {
        if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
            // one-time: Android needs "allow from this source" for Binkx before it can install updates
            pendingUpdateUrl = url;
            send("updateState", obj("state", "permission"));
            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
            return;
        }
        send("updateState", obj("state", "downloading", "p", 0));
        new Thread(() -> {
            try {
                java.io.File dir = new java.io.File(getCacheDir(), "updates");
                dir.mkdirs();
                java.io.File f = new java.io.File(dir, "Binkx.apk");
                HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                c.setInstanceFollowRedirects(true);
                c.setConnectTimeout(15000); c.setReadTimeout(30000);
                long total = c.getContentLengthLong(), done = 0; int last = -1;
                try (InputStream in = c.getInputStream(); java.io.FileOutputStream out = new java.io.FileOutputStream(f)) {
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n); done += n;
                        int p = total > 0 ? (int) (done * 100 / total) : 0;
                        if (p != last) { last = p; int pp = p; main.post(() -> send("updateState", obj("state", "downloading", "p", pp))); }
                    }
                }
                main.post(() -> {
                    send("updateState", obj("state", "installing"));
                    Uri u = androidx.core.content.FileProvider.getUriForFile(this, "com.oscar.binkx.files", f);
                    Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive")
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                });
            } catch (Exception e) {
                main.post(() -> send("updateState", obj("state", "failed", "error", String.valueOf(e.getMessage()))));
            }
        }).start();
    }

    private class Bridge {
        @JavascriptInterface public void ready() {
            main.post(() -> {
                uiReady = true;
                sendInsets();
                send("dark", obj("on", isNight()));
                if (pendingOpen != null) { send("open", obj("url", pendingOpen)); pendingOpen = null; }
                if (pendingShare != null) { send("shareIn", pendingShare); pendingShare = null; }
                if (pendingWidget != null) { send("widget", obj("what", pendingWidget)); pendingWidget = null; }
            });
        }
        /** -> event "update" {current, version, apk, notes, newer} (or {offline:true}) */
        /** anonymous active count: GitHub counts downloads of these tiny files (nothing else is sent) */
        @JavascriptInterface public void countActive(String kind) {
            if (!"day".equals(kind) && !"month".equals(kind)) return;
            new Thread(() -> {
                try {
                    java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL("https://github.com/oscarowkr/Binkx-Browser/releases/download/v1.10.1/binkx-" + kind + "-android.txt").openConnection();
                    c.setConnectTimeout(8000); c.setReadTimeout(8000); c.setUseCaches(false);
                    try (java.io.InputStream in = c.getInputStream()) { while (in.read() >= 0) { } }
                    c.disconnect();
                } catch (Exception ignored) { }
            }).start();
        }
        @JavascriptInterface public void setTester(boolean on) { getSharedPreferences("binkx", MODE_PRIVATE).edit().putBoolean("tester", on).apply(); Updates.tester = on; }
        @JavascriptInterface public boolean isTester() { return getSharedPreferences("binkx", MODE_PRIVATE).getBoolean("tester", false); }
        @JavascriptInterface public void checkUpdate() {
            Updates.loadTester(MainActivity.this);
            new Thread(() -> {
                JSONObject l = Updates.latest();
                String cur = Updates.current(MainActivity.this);
                try {
                    if (l == null) l = obj("offline", true);
                    else l.put("newer", Updates.newer(l.optString("version"), cur));
                    l.put("current", cur);
                } catch (Exception ignored) { }
                JSONObject out = l;
                main.post(() -> send("update", out));
            }).start();
        }
        /** native page card motion for tab open / close / swipe (the page isn't part of the UI WebView) */
        @JavascriptInterface public void animatePage(String kind) {
            main.post(() -> {
                View v = pageHost;
                v.animate().cancel();
                switch (kind) {
                    case "open":
                        v.setPivotX(v.getWidth() / 2f); v.setPivotY(v.getHeight());
                        v.setScaleX(.9f); v.setScaleY(.9f); v.setAlpha(0f); v.setTranslationY(48 * density); v.setTranslationX(0);
                        v.animate().scaleX(1).scaleY(1).alpha(1).translationY(0).setDuration(460)
                                .setInterpolator(new android.view.animation.OvershootInterpolator(1.05f)).start();
                        break;
                    case "close":
                        v.setPivotX(v.getWidth() / 2f); v.setPivotY(v.getHeight());
                        v.animate().scaleX(.86f).scaleY(.86f).alpha(0f).translationY(70 * density).setDuration(210)
                                .setInterpolator(new android.view.animation.AccelerateInterpolator(1.4f)).start();
                        v.postDelayed(() -> { if (v.getAlpha() < .05f) { v.setAlpha(1); v.setScaleX(1); v.setScaleY(1); v.setTranslationY(0); } }, 900);
                        break;
                    case "left": case "right":
                        float dir = kind.equals("left") ? -1 : 1;
                        v.setTranslationX(dir * 70 * density); v.setAlpha(.4f); v.setScaleX(.96f); v.setScaleY(.96f);
                        v.animate().translationX(0).alpha(1).scaleX(1).scaleY(1).setDuration(380)
                                .setInterpolator(new android.view.animation.DecelerateInterpolator(2f)).start();
                        break;
                    default:
                        v.setAlpha(1); v.setScaleX(1); v.setScaleY(1); v.setTranslationX(0); v.setTranslationY(0);
                }
            });
        }
        /** smart bar: does the page have its own fixed, tappable buttons in the strip where Binkx's bar floats? */
        @JavascriptInterface public void probeBottom(int id, int zonePx) {
            main.post(() -> {
                WebView w = tabs.get(id);
                if (w == null) return;
                w.evaluateJavascript(PROBE_JS.replace("__ZONE__", String.valueOf(zonePx)),
                        v -> send("bottomProbe", obj("id", id, "hit", "2".equals(v) ? 2 : "1".equals(v) ? 1 : 0)));
            });
        }
        // ---- Binkx Link: big incoming files are written straight into Downloads, piece by piece ----
        @JavascriptInterface public String linkOpen(String name, String mime) {
            try {
                String safe = (name == null || name.isEmpty() ? "file" : name).replaceAll("[\\\\/:*?\"<>|]", "_");
                java.io.OutputStream out; Uri uri = null; java.io.File file = null;
                if (Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues v = new android.content.ContentValues();
                    v.put(android.provider.MediaStore.Downloads.DISPLAY_NAME, safe);
                    v.put(android.provider.MediaStore.Downloads.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    v.put(android.provider.MediaStore.Downloads.IS_PENDING, 1);
                    uri = getContentResolver().insert(android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                    out = getContentResolver().openOutputStream(uri);
                } else {
                    file = new java.io.File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS), safe);
                    out = new java.io.FileOutputStream(file);
                }
                String id = UUID.randomUUID().toString();
                linkOut.put(id, new Object[]{ new java.io.BufferedOutputStream(out, 1 << 20), uri, file, safe });
                return id;
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public boolean linkWrite(String id, String b64) {
            Object[] o = linkOut.get(id);
            if (o == null) return false;
            try { ((java.io.OutputStream) o[0]).write(android.util.Base64.decode(b64, android.util.Base64.NO_WRAP)); return true; }
            catch (Exception e) { return false; }
        }
        @JavascriptInterface public String linkClose(String id) {
            Object[] o = linkOut.remove(id);
            if (o == null) return "";
            try {
                ((java.io.OutputStream) o[0]).close();
                if (o[1] != null && Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues v = new android.content.ContentValues();
                    v.put(android.provider.MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update((Uri) o[1], v, null, null);
                }
            } catch (Exception ignored) { }
            return "Downloads/" + o[3];
        }
        @JavascriptInterface public void linkAbort(String id) {
            Object[] o = linkOut.remove(id);
            if (o == null) return;
            try { ((java.io.OutputStream) o[0]).close(); } catch (Exception ignored) { }
            try { if (o[1] != null) getContentResolver().delete((Uri) o[1], null, null); else if (o[2] != null) ((java.io.File) o[2]).delete(); } catch (Exception ignored) { }
        }
        /** Remix: {site: script}. Runs before a page draws, and only on that site */
        @JavascriptInterface public void setRemix(String json) {
            main.post(() -> { try { remixes = new JSONObject(json); } catch (Exception e) { return; } for (WebView w : tabs.values()) hookRemix(w); });
        }
        @JavascriptInterface public boolean canBlur() { return Build.VERSION.SDK_INT >= 31; }
        /** frosted glass pieces, in dp: "l,t,r,b,leftRadius,rightRadius;…" */
        @JavascriptInterface public void setGlass(String spec) {
            String[] v = spec == null || spec.isEmpty() ? new String[0] : spec.split("[,;]");
            float[] out = new float[v.length];
            try { for (int i = 0; i < v.length; i++) out[i] = Float.parseFloat(v[i]) * density; } catch (Exception e) { return; }
            main.post(() -> { if (!java.util.Arrays.equals(out, pageHost.glass)) { pageHost.glass = out; pageHost.invalidate(); } });
        }
        @JavascriptInterface public void setGlassDark(boolean on) { main.post(() -> pageHost.setGlassDark(on)); }
        @JavascriptInterface public void setPageBlur(boolean on) { main.post(() -> setPageBlurred(on)); }
        @JavascriptInterface public void setTouchSpan(int left, int right) { touchL = left; touchR = right; }
        @JavascriptInterface public void setTopTouch(int dp) { topTouchDp = Math.max(0, dp); }
        @JavascriptInterface public void downloadImage(int id, String src) {
            main.post(() -> {
                PageDownloads pd = pageDownloads.get(id);
                if (pd == null) return;
                String mime = java.net.URLConnection.guessContentTypeFromName(src.split("[?#]")[0]);
                if (src.startsWith("data:")) mime = src.substring(5, Math.max(5, src.indexOf(';')));
                pd.onDownloadStart(src, null, null, mime == null || mime.isEmpty() ? "image/jpeg" : mime, 0);
            });
        }
        @JavascriptInterface public String getClipboard() {
            try {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm == null || !cm.hasPrimaryClip() || cm.getPrimaryClip().getItemCount() == 0) return "";
                CharSequence t = cm.getPrimaryClip().getItemAt(0).coerceToText(MainActivity.this);
                return t == null ? "" : t.toString();
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void setClipboard(String text) {
            main.post(() -> {
                android.content.ClipboardManager cm = (android.content.ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(android.content.ClipData.newPlainText("Binkx", text));
            });
        }
        @JavascriptInterface public void installUpdate(String url) { main.post(() -> downloadUpdate(url)); }
        @JavascriptInterface public String version() {
            try {
                PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
                return p.versionName;
            } catch (Exception e) { return "?"; }
        }
        @JavascriptInterface public void newTab(int id, String url) {
            main.post(() -> {
                WebView w = createPage(id);
                if (url != null && !url.isEmpty()) w.loadUrl(url);
            });
        }
        @JavascriptInterface public void newGhostTab(int id, String url) {
            main.post(() -> {
                WebView w = createPage(id, true);
                if (url != null && !url.isEmpty()) w.loadUrl(url);
            });
        }
        /** true if ghost tabs get their own private cookie jar on this phone's WebView */
        @JavascriptInterface public boolean ghostIsolated() { return WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE); }
        /** last ghost tab closed: wipe everything ghost tabs stored */
        @JavascriptInterface public void wipeGhost() { main.post(MainActivity.this::wipeGhostData); }
        /** blocks screenshots / recents preview while a ghost tab is on screen */
        @JavascriptInterface public void setSecure(boolean on) {
            main.post(() -> {
                if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }
        @JavascriptInterface public void haptic(String kind) {
            main.post(() -> {
                int c;
                if ("soft".equals(kind)) c = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK
                        : Build.VERSION.SDK_INT >= 27 ? HapticFeedbackConstants.TEXT_HANDLE_MOVE : HapticFeedbackConstants.CLOCK_TICK;
                else if ("tick".equals(kind)) c = HapticFeedbackConstants.CLOCK_TICK;
                else if ("on".equals(kind)) c = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.TOGGLE_ON : HapticFeedbackConstants.VIRTUAL_KEY;
                else if ("off".equals(kind)) c = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.TOGGLE_OFF : HapticFeedbackConstants.CLOCK_TICK;
                else if ("segment".equals(kind)) c = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
                else if ("edge".equals(kind)) c = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.GESTURE_THRESHOLD_ACTIVATE : HapticFeedbackConstants.CLOCK_TICK;
                else if ("reject".equals(kind)) c = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
                else if ("confirm".equals(kind) && Build.VERSION.SDK_INT >= 30) c = HapticFeedbackConstants.CONFIRM;
                else if ("long".equals(kind)) c = HapticFeedbackConstants.LONG_PRESS;
                else c = HapticFeedbackConstants.VIRTUAL_KEY;
                ui.performHapticFeedback(c);
            });
        }
        /** a soft rolling "wave" of haptics that swells and fades over ms (translate wave) */
        @JavascriptInterface public void hapticWave(int ms) {
            main.post(() -> {
                try {
                    android.os.Vibrator v = Build.VERSION.SDK_INT >= 31
                            ? ((android.os.VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator()
                            : (android.os.Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                    if (v == null || !v.hasVibrator()) return;
                    int n = Math.max(6, ms / 70);
                    if (Build.VERSION.SDK_INT >= 30 && v.areAllPrimitivesSupported(android.os.VibrationEffect.Composition.PRIMITIVE_LOW_TICK)) {
                        android.os.VibrationEffect.Composition c = android.os.VibrationEffect.startComposition();
                        for (int i = 0; i < n; i++) {
                            float s = (float) Math.sin(Math.PI * (i + .5) / n); // swell up then fade away
                            c.addPrimitive(android.os.VibrationEffect.Composition.PRIMITIVE_LOW_TICK, .15f + .7f * s * s, i == 0 ? 0 : ms / n - 8);
                        }
                        v.vibrate(c.compose());
                    } else if (Build.VERSION.SDK_INT >= 26 && v.hasAmplitudeControl()) {
                        long[] t = new long[n]; int[] a = new int[n];
                        for (int i = 0; i < n; i++) { t[i] = ms / n; double s = Math.sin(Math.PI * (i + .5) / n); a[i] = (int) (10 + 70 * s * s); }
                        v.vibrate(android.os.VibrationEffect.createWaveform(t, a, -1));
                    }
                } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void bootDone() { main.post(() -> pageHost.setVisibility(View.VISIBLE)); }
        @JavascriptInterface public void setProfile(int n) { pageProfile = n > 1 ? "binkx-p" + n : null; }
        @JavascriptInterface public void showTab(int id) { main.post(() -> showPage(id)); }
        @JavascriptInterface public void showPair(int a, int b, float ratio, int focus) { main.post(() -> showPair(a, b, ratio, focus)); }
        @JavascriptInterface public void setPairRatio(float r) { main.post(() -> { pairRatio = r; layoutPair(); }); }
        @JavascriptInterface public void setPairFocus(int id) { main.post(() -> { pairFocus = id; shownTab = id; }); }
        @JavascriptInterface public void closeTab(int id) {
            main.post(() -> {
                WebView w = tabs.remove(id);
                pageDownloads.remove(id);
                ghostTabs.remove(id);
                if (w != null) { pageHost.removeView(w); w.destroy(); }
                if (shownTab == id) shownTab = -1;
            });
        }
        @JavascriptInterface public void load(int id, String url) {
            main.post(() -> { WebView w = tabs.get(id); if (w != null) w.loadUrl(url); });
        }
        @JavascriptInterface public void evalTab(int id, String js, String cb) {
            main.post(() -> { WebView w = tabs.get(id);
                if (w == null) { send("evalDone", obj("cb", cb, "result", "null")); return; }
                w.evaluateJavascript(js, r -> send("evalDone", obj("cb", cb, "result", r == null ? "null" : r))); });
        }
        @JavascriptInterface public void httpPost(String url, String body, String cb) {
            final String ua = android.webkit.WebSettings.getDefaultUserAgent(MainActivity.this);
            new Thread(() -> { String out = ""; boolean ok = false; int code = 0;
                if (url != null && url.startsWith("https://translate.googleapis.com/")) {
                    try { HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
                        c.setRequestMethod("POST"); c.setDoOutput(true); c.setConnectTimeout(8000); c.setReadTimeout(15000);
                        c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded;charset=UTF-8");
                        c.setRequestProperty("User-Agent", ua);
                        try (OutputStream os = c.getOutputStream()) { os.write(body.getBytes("UTF-8")); }
                        code = c.getResponseCode(); ok = code < 300;
                        try (InputStream in = ok ? c.getInputStream() : c.getErrorStream()) { if (in != null) { ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); out = bo.toString("UTF-8"); } }
                    } catch (Exception e) { ok = false; out = String.valueOf(e.getClass().getSimpleName()); }
                }
                send("httpDone", obj("cb", cb, "ok", ok, "code", code, "body", out));
            }).start();
        }
        @JavascriptInterface public void goBack(int id) { main.post(() -> { WebView w = tabs.get(id); if (w != null && w.canGoBack()) w.goBack(); }); }
        @JavascriptInterface public void goForward(int id) { main.post(() -> { WebView w = tabs.get(id); if (w != null && w.canGoForward()) w.goForward(); }); }
        @JavascriptInterface public void reload(int id) { main.post(() -> { WebView w = tabs.get(id); if (w != null) w.reload(); }); }
        @JavascriptInterface public void stop(int id) { main.post(() -> { WebView w = tabs.get(id); if (w != null) w.stopLoading(); }); }

        /** full = UI covers the screen. Otherwise it's a strip uiHeight tall; the page keeps pageTop/pageBottom clear. */
        @JavascriptInterface public void setUi(boolean full, int uiHeight, int pageTop, int pageBottom) {
            main.post(() -> {
                uiFull = full;
                uiHeightDp = uiHeight;
                pageTopDp = pageTop;
                pageBottomDp = pageBottom;
                layoutViews();
            });
        }
        @JavascriptInterface public void setImmersive(boolean on) {
            main.post(() -> {
                if (immersive == on) return;
                immersive = on;
                layoutViews();
            });
        }
        @JavascriptInterface public void setSystemBars(boolean darkIcons, String bg) {
            main.post(() -> {
                WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
                c.setAppearanceLightStatusBars(darkIcons);
                c.setAppearanceLightNavigationBars(darkIcons);
                try { root.setBackgroundColor(Color.parseColor(bg)); } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void setBackEnabled(boolean on) {
            main.post(() -> { backEnabled = on; updateBackCallback(); });
        }
        @JavascriptInterface public void capture(int id) { main.post(() -> captureThumb(id)); }
        @JavascriptInterface public void suggest(String q, int token) { fetchSuggestions(q, token); }
        @JavascriptInterface public void share(String url, String title) {
            main.post(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, url);
                i.putExtra(Intent.EXTRA_SUBJECT, title);
                startActivity(Intent.createChooser(i, "Share"));
            });
        }
        @JavascriptInterface public void setPrefs(String json) {
            main.post(() -> {
                try {
                    JSONObject o = new JSONObject(json);
                    adblock = o.optBoolean("adblock", false);
                    adblockStrict = o.optBoolean("adblockStrict", false);
                    int tz = Math.max(50, Math.min(200, o.optInt("textZoom", 100)));
                    if (tz != textZoom) {
                        textZoom = tz;
                        for (WebView w : tabs.values()) w.getSettings().setTextZoom(tz);
                    }
                    boolean dark = o.optBoolean("pageDark", false);
                    if (dark != pageDark) { pageDark = dark; rethemePages(); }
                    boolean desk = o.optBoolean("desktop", false);
                    if (desk != desktopMode) {
                        desktopMode = desk;
                        for (WebView w : tabs.values()) {
                            w.getSettings().setUserAgentString(desktopMode ? desktopUA : mobileUA);
                            w.getSettings().setLoadWithOverviewMode(true);
                            w.reload();
                        }
                    }
                } catch (Exception ignored) { }
            });
        }
        /** factory reset: close every tab, wipe cookies, storage, cache and Binkx's own data, then start fresh at setup */
        @JavascriptInterface public void factoryReset() {
            main.post(() -> {
                for (WebView w : tabs.values()) { pageHost.removeView(w); w.destroy(); }
                tabs.clear(); ghostTabs.clear(); pageDownloads.clear();
                CookieManager.getInstance().removeAllCookies(null);
                CookieManager.getInstance().flush();
                WebStorage.getInstance().deleteAllData();
                ui.clearCache(true);
                if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                    for (String p : new String[]{ "binkx-p1", "binkx-p2", "binkx-p3", GHOST_PROFILE }) {
                        try { ProfileStore.getInstance().deleteProfile(p); } catch (Exception ignored) { }
                    }
                }
                getSharedPreferences("binkx", MODE_PRIVATE).edit().clear().commit();
                ui.evaluateJavascript("try{localStorage.clear();Storage.prototype.setItem=function(){}}catch(e){}", v -> main.postDelayed(() -> {
                    // fully restart so nothing in memory writes the old data back
                    Intent i = getPackageManager().getLaunchIntentForPackage(getPackageName());
                    if (i != null) { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK); startActivity(i); }
                    finishAffinity();
                    android.os.Process.killProcess(android.os.Process.myPid());
                }, 300));
            });
        }
        @JavascriptInterface public void clearData() {
            main.post(() -> {
                CookieManager.getInstance().removeAllCookies(null);
                WebStorage.getInstance().deleteAllData();
                for (WebView w : tabs.values()) { w.clearCache(true); w.clearHistory(); }
            });
        }
        @JavascriptInterface public void openDownload(String uri) {
            main.post(() -> {
                try {
                    Uri u = Uri.parse(uri);
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(u, getContentResolver().getType(u));
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception e) {
                    send("toast", obj("title", "No app can open that file"));
                }
            });
        }
        @JavascriptInterface public void openDownloadsFolder() {
            main.post(() -> {
                try { startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); }
                catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public void exitApp() { main.post(() -> moveTaskToBack(true)); }
        @JavascriptInterface public void signIn() { main.post(() -> { try { googleSignIn(); } catch (Throwable t) { send("account", obj("error", "Couldn’t open Google sign-in (" + t.getClass().getSimpleName() + ")")); } }); }
        @JavascriptInterface public String deviceName() {
            String n = Build.MODEL == null ? "Android" : Build.MODEL;
            return n.toLowerCase().startsWith(String.valueOf(Build.MANUFACTURER).toLowerCase()) ? n : (Build.MANUFACTURER + " " + n).replace("Google ", "");
        }
        /** page shown as a floating rounded card: corner radius, side margin, gap under the top */
        @JavascriptInterface public void setPageStyle(int radius, int side, int gap) {
            main.post(() -> { cardRadiusDp = radius; cardSideDp = side; cardGapDp = gap; layoutViews(); });
        }
        /** Binkx Share: save a received file into Downloads. Returns a content:// uri or "" */
        @JavascriptInterface public String saveFile(String name, String mime, String base64) {
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime == null || mime.isEmpty() ? "application/octet-stream" : mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) return "";
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) { if (os != null) os.write(bytes); }
                    return uri.toString();
                }
                File f = new File(getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS), name);
                try (FileOutputStream fo = new FileOutputStream(f)) { fo.write(bytes); }
                return Uri.fromFile(f).toString();
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public void showKeyboard() {
            main.postDelayed(() -> {
                ui.requestFocus();
                android.view.inputmethod.InputMethodManager imm = (android.view.inputmethod.InputMethodManager) getSystemService(Context.INPUT_METHOD_SERVICE);
                if (imm != null) imm.showSoftInput(ui, android.view.inputmethod.InputMethodManager.SHOW_IMPLICIT);
            }, 60);
        }
    }

    // ------------------------------------------------------------------ web pages (one WebView per tab)

    private WebView createPage(int id) { return createPage(id, false); }

    @android.annotation.SuppressLint("RequiresFeature")
    private JSONObject remixes = new JSONObject();
    private final java.util.WeakHashMap<WebView, java.util.List<androidx.webkit.ScriptHandler>> remixHooks = new java.util.WeakHashMap<>();
    private void hookRemix(WebView w) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return; // still applied once the page has loaded
        java.util.List<androidx.webkit.ScriptHandler> old = remixHooks.remove(w);
        if (old != null) for (androidx.webkit.ScriptHandler s : old) { try { s.remove(); } catch (Exception ignored) { } }
        java.util.List<androidx.webkit.ScriptHandler> now = new ArrayList<>();
        for (java.util.Iterator<String> it = remixes.keys(); it.hasNext(); ) {
            String h = it.next();
            java.util.Set<String> where = new java.util.HashSet<>(java.util.Arrays.asList("https://" + h, "https://www." + h, "http://" + h, "http://www." + h));
            try { now.add(androidx.webkit.WebViewCompat.addDocumentStartJavaScript(w, remixes.optString(h), where)); } catch (Exception ignored) { /* odd address */ }
        }
        remixHooks.put(w, now);
    }
    private WebView createPage(int id, boolean ghost) {
        WebView existing = tabs.get(id);
        if (existing != null) return existing;
        // the page's theme decides prefers-color-scheme + algorithmic darkening
        WebView w = new WebView(new ContextThemeWrapper(this, pageDark
                ? android.R.style.Theme_Material_NoActionBar
                : android.R.style.Theme_Material_Light_NoActionBar));
        if (ghost) {
            ghostTabs.add(id);
            // ghost tabs live in their own profile: separate cookies, storage and cache from normal tabs
            if (WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
                try {
                    ProfileStore.getInstance().getOrCreateProfile(GHOST_PROFILE);
                    WebViewCompat.setProfile(w, GHOST_PROFILE);
                } catch (Exception ignored) { }
            }
            w.getSettings().setCacheMode(WebSettings.LOAD_NO_CACHE);
            w.getSettings().setSaveFormData(false);
        } else if (pageProfile != null && WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) {
            try { ProfileStore.getInstance().getOrCreateProfile(pageProfile); WebViewCompat.setProfile(w, pageProfile); } catch (Exception ignored) { }
        }
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setSupportZoom(true);
        s.setBuiltInZoomControls(true);
        s.setDisplayZoomControls(false);
        s.setTextZoom(textZoom);
        if (WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            try { WebSettingsCompat.setAlgorithmicDarkeningAllowed(s, true); } catch (Exception ignored) { }
        }
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setSupportMultipleWindows(true);
        s.setJavaScriptCanOpenWindowsAutomatically(true);
        if (mobileUA == null) {
            // look like normal Chrome to websites (drops the "wv" WebView marker)
            mobileUA = s.getUserAgentString().replace("; wv", "").replaceAll(" Version/\\d+\\.\\d+", "");
            Matcher m = Pattern.compile("Chrome/[\\d.]+").matcher(mobileUA);
            String chrome = m.find() ? m.group() : "Chrome/131.0.0.0";
            desktopUA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " + chrome + " Safari/537.36";
        }
        s.setUserAgentString(desktopMode ? desktopUA : mobileUA);
        CookieManager.getInstance().setAcceptCookie(true);
        CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);

        w.setWebViewClient(new PageClient(id));
        w.setWebChromeClient(new PageChrome(id));
        PageDownloads pd = new PageDownloads(w);
        w.setDownloadListener(pd);
        pageDownloads.put(id, pd);
        // long-press an image or link: Binkx shows its own menu (download image, open in new tab, copy link…)
        w.setOnLongClickListener(v -> {
            WebView.HitTestResult r = w.getHitTestResult();
            String ex = r.getExtra();
            if (ex == null || ex.isEmpty()) return false;
            int t = r.getType();
            if (t == WebView.HitTestResult.IMAGE_TYPE || t == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE) {
                w.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                send("hold", obj("id", id, "kind", "image", "src", ex));
                return true;
            }
            if (t == WebView.HitTestResult.SRC_ANCHOR_TYPE) {
                w.performHapticFeedback(android.view.HapticFeedbackConstants.LONG_PRESS);
                send("hold", obj("id", id, "kind", "link", "url", ex));
                return true;
            }
            return false; // text etc. keeps Android's normal select / copy / paste
        });
        w.addJavascriptInterface(new BlobBridge(), "BinkxBlob");
        // tell the UI which way the page scrolls, so the bar can tuck away (throttled)
        final long[] lastSent = {0};
        final int[] lastY = {0};
        w.setOnScrollChangeListener((v, x, y, ox, oy) -> {
            long now = System.currentTimeMillis();
            if (now - lastSent[0] < 70 && Math.abs(y - lastY[0]) < px(40)) return;
            int dy = y - lastY[0];
            lastSent[0] = now;
            lastY[0] = y;
            send("scroll", obj("id", id, "y", Math.round(y / density), "dy", Math.round(dy / density)));
        });
        w.setVisibility(View.GONE);
        pageHost.addView(w, new FrameLayout.LayoutParams(MATCH, MATCH));
        tabs.put(id, w);
        hookRemix(w);
        return w;
    }

    /** theme is fixed when a WebView is made, so swap each tab for a fresh one (history kept) */
    private void rethemePages() {
        for (Integer id : new ArrayList<>(tabs.keySet())) {
            WebView old = tabs.remove(id);
            boolean ghost = ghostTabs.contains(id);
            Bundle state = new Bundle();
            String url = old.getUrl();
            try { old.saveState(state); } catch (Exception ignored) { }
            pageHost.removeView(old);
            old.destroy();
            WebView n = createPage(id, ghost);
            boolean restored = false;
            try { restored = n.restoreState(state) != null; } catch (Exception ignored) { }
            if (!restored && url != null) n.loadUrl(url);
            if (id == shownTab) { n.onResume(); n.setVisibility(View.VISIBLE); }
            else n.onPause();
        }
    }

    // ------------------------------------------------------------------ Tab Pairs (tablets): two pages side by side
    private volatile String pageProfile = null; // Binkx profiles 2 and 3 keep their own cookies & storage
    private int pairA = -1, pairB = -1, pairFocus = -1;
    private float pairRatio = 0.5f;
    private static final int PAIR_GAP_DP = 12;
    private int pairSplitPx() { int w = pageHost.getWidth(); return Math.round((w - px(PAIR_GAP_DP)) * pairRatio); }
    private boolean onDivider(float x, float y) {
        if (pairA < 0) return false;
        float sx = pageHost.getLeft() + pairSplitPx();
        return x > sx - px(10) && x < sx + px(PAIR_GAP_DP) + px(10) && y > pageHost.getTop() && y < pageHost.getBottom();
    }
    private void layoutPair() {
        if (pairA < 0) return;
        int w = pageHost.getWidth(), gap = px(PAIR_GAP_DP), lw = pairSplitPx();
        WebView a = tabs.get(pairA), b = tabs.get(pairB);
        if (a != null) { FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) a.getLayoutParams(); p.width = lw; p.leftMargin = 0; p.gravity = Gravity.START; a.setLayoutParams(p); }
        if (b != null) { FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) b.getLayoutParams(); p.width = Math.max(1, w - lw - gap); p.leftMargin = lw + gap; p.gravity = Gravity.START; b.setLayoutParams(p); }
    }
    private void resetPaneLayout(WebView v) {
        if (v == null) return;
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) v.getLayoutParams();
        if (p.width != MATCH || p.leftMargin != 0) { p.width = MATCH; p.leftMargin = 0; v.setLayoutParams(p); }
    }
    private void showPair(int a, int b, float ratio, int focus) {
        for (int k : new java.util.ArrayList<>(tabs.keySet())) {
            WebView v = tabs.get(k);
            if (v == null) continue;
            if (k == a || k == b) { v.onResume(); v.setVisibility(View.VISIBLE); }
            else if (v.getVisibility() == View.VISIBLE) { v.setVisibility(View.GONE); v.onPause(); resetPaneLayout(v); }
        }
        pairA = a; pairB = b; pairRatio = ratio; pairFocus = focus; shownTab = focus;
        pageHost.post(this::layoutPair);
        layoutPair();
    }
    private void endPair() {
        if (pairA < 0) return;
        int a = pairA, b = pairB;
        pairA = pairB = pairFocus = -1;
        resetPaneLayout(tabs.get(a)); resetPaneLayout(tabs.get(b));
        WebView vb = tabs.get(b); if (vb != null && b != shownTab) { vb.setVisibility(View.GONE); vb.onPause(); }
        WebView va = tabs.get(a); if (va != null && a != shownTab) { va.setVisibility(View.GONE); va.onPause(); }
    }

    private void showPage(int id) {
        endPair();
        if (shownTab >= 0 && shownTab != id) {
            WebView old = tabs.get(shownTab);
            if (old != null) { captureThumb(shownTab); old.setVisibility(View.GONE); old.onPause(); }
        }
        shownTab = id;
        WebView w = tabs.get(id);
        if (w != null) { w.onResume(); w.setVisibility(View.VISIBLE); }
    }

    private int idOf(WebView w) {
        for (Map.Entry<Integer, WebView> e : tabs.entrySet()) if (e.getValue() == w) return e.getKey();
        return -1;
    }

    private void sendNav(int id, WebView w, String url) {
        send("nav", obj("id", id, "url", url, "canBack", w.canGoBack(), "canFwd", w.canGoForward()));
    }

    private class PageClient extends WebViewClient {
        private final int id;
        PageClient(int id) { this.id = id; }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri u = request.getUrl();
            String scheme = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
            if (scheme.equals("http") || scheme.equals("https") || scheme.equals("about") || scheme.equals("data")
                    || scheme.equals("blob") || scheme.equals("javascript") || scheme.equals("file")) return false;
            // mailto:, tel:, intent:, market: … hand off to the right app
            try {
                Intent i = scheme.equals("intent") ? Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME) : new Intent(Intent.ACTION_VIEW, u);
                i.addCategory(Intent.CATEGORY_BROWSABLE);
                i.setComponent(null);
                startActivity(i);
            } catch (Exception e) {
                if (scheme.equals("intent")) {
                    try {
                        Intent i = Intent.parseUri(u.toString(), Intent.URI_INTENT_SCHEME);
                        String fallback = i.getStringExtra("browser_fallback_url");
                        if (fallback != null) view.loadUrl(fallback);
                    } catch (Exception ignored) { }
                }
            }
            return true;
        }
        @Override public void onPageStarted(WebView view, String url, Bitmap favicon) {
            send("loading", obj("id", id, "on", true, "url", url));
        }
        @Override public void onPageFinished(WebView view, String url) {
            if (adblock && adblockStrict) view.evaluateJavascript(AdBlock.COSMETIC_JS, null);
            send("loading", obj("id", id, "on", false, "url", url));
            main.postDelayed(() -> { if (shownTab == id) captureThumb(id); }, 1200);
            sendNav(id, view, url);
        }
        @Override public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            sendNav(id, view, url);
        }
        @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                send("error", obj("id", id, "desc", String.valueOf(error.getDescription()), "code", error.getErrorCode(), "url", request.getUrl().toString()));
            }
        }
        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            if (adblock && !request.isForMainFrame() && AdBlock.blocks(request.getUrl().getHost())) {
                return new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            }
            return null;
        }
    }

    private class PageChrome extends WebChromeClient {
        private final int id;
        PageChrome(int id) { this.id = id; }

        @Override public void onProgressChanged(WebView view, int p) { send("progress", obj("id", id, "p", p)); }
        @Override public void onReceivedTitle(WebView view, String title) { send("title", obj("id", id, "title", title)); }

        @Override
        public boolean onCreateWindow(WebView view, boolean isDialog, boolean isUserGesture, Message resultMsg) {
            // window.open / target=_blank → a new Binkx tab that keeps its link to the opener (so sign-in pop-ups work)
            int nid = nextNativeId++;
            boolean ghost = ghostTabs.contains(id);
            WebView nw = createPage(nid, ghost);
            WebView.WebViewTransport t = (WebView.WebViewTransport) resultMsg.obj;
            t.setWebView(nw);
            resultMsg.sendToTarget();
            send("adopt", obj("id", nid, "opener", id, "ghost", ghost));
            return true;
        }
        @Override public void onCloseWindow(WebView window) {
            int wid = idOf(window);
            if (wid >= 0) send("closed", obj("id", wid));
        }
        @Override public void onShowCustomView(View view, CustomViewCallback callback) {
            // full-screen video
            if (customView != null) { callback.onCustomViewHidden(); return; }
            customView = view;
            customViewCallback = callback;
            root.addView(view, new FrameLayout.LayoutParams(MATCH, MATCH));
            WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
            c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            c.hide(WindowInsetsCompat.Type.systemBars());
            updateBackCallback();
        }
        @Override public void onHideCustomView() { hideCustomView(); }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            try {
                startActivityForResult(params.createIntent(), FILE_CHOOSER);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
            return true;
        }
    }

    @android.annotation.SuppressLint("RequiresFeature")
    private void wipeGhostData() {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.MULTI_PROFILE)) return;
        try {
            ProfileStore store = ProfileStore.getInstance();
            Profile p = store.getProfile(GHOST_PROFILE);
            if (p == null) return;
            p.getCookieManager().removeAllCookies(null);
            p.getWebStorage().deleteAllData();
            if (ghostTabs.isEmpty()) {
                try { store.deleteProfile(GHOST_PROFILE); } catch (Exception ignored) { /* still in use; data already cleared */ }
            }
        } catch (Exception ignored) { }
    }

    private void hideCustomView() {
        if (customView == null) return;
        root.removeView(customView);
        customView = null;
        if (customViewCallback != null) customViewCallback.onCustomViewHidden();
        customViewCallback = null;
        WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).show(WindowInsetsCompat.Type.systemBars());
        updateBackCallback();
    }

    private void captureThumb(int id) {
        WebView w = tabs.get(id);
        if (w == null || w.getVisibility() != View.VISIBLE || w.getWidth() == 0 || w.getHeight() == 0) return;
        try {
            float scale = Math.min(0.35f, 280f / w.getWidth()); // small, low-res preview
            Bitmap b = Bitmap.createBitmap(Math.max(1, (int) (w.getWidth() * scale)), Math.max(1, (int) (w.getHeight() * scale)), Bitmap.Config.ARGB_8888);
            Canvas c = new Canvas(b);
            c.scale(scale, scale);
            c.translate(-w.getScrollX(), -w.getScrollY());
            w.draw(c);
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 55, out);
            b.recycle();
            send("thumb", obj("id", id, "data", "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)));
        } catch (Throwable ignored) { }
    }

    private void fetchSuggestions(String q, int token) {
        new Thread(() -> {
            JSONArray list = new JSONArray();
            HttpURLConnection c = null;
            try {
                URL url = new URL("https://suggestqueries.google.com/complete/search?client=chrome&hl=en-GB&q=" + URLEncoder.encode(q, "UTF-8"));
                c = (HttpURLConnection) url.openConnection();
                c.setConnectTimeout(3000);
                c.setReadTimeout(3000);
                InputStream in = c.getInputStream();
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                JSONArray arr = new JSONArray(bo.toString("UTF-8"));
                list = arr.getJSONArray(1);
            } catch (Exception ignored) {
            } finally {
                if (c != null) c.disconnect();
            }
            send("suggest", obj("token", token, "list", list));
        }).start();
    }

    // ------------------------------------------------------------------ downloads

    private class PageDownloads implements DownloadListener {
        private final WebView w;
        PageDownloads(WebView w) { this.w = w; }

        @Override
        public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimeType, long contentLength) {
            String name = URLUtil.guessFileName(url, contentDisposition, mimeType);
            String mime = mimeType == null || mimeType.isEmpty() ? "application/octet-stream" : mimeType;

            if (url.startsWith("blob:") || url.startsWith("data:")) {
                // files made inside the page (e.g. a zip from Claude): read them in the page, then save
                String token = UUID.randomUUID().toString();
                synchronized (blobTokens) { blobTokens.put(token, new String[]{name, mime}); }
                String t = JSONObject.quote(token);
                String js = "(async()=>{try{const r=await fetch(" + JSONObject.quote(url) + ");const b=await r.blob();"
                        + "const f=new FileReader();f.onload=()=>BinkxBlob.save(" + t + ",String(f.result).split(',')[1]||'');"
                        + "f.readAsDataURL(b);}catch(e){BinkxBlob.save(" + t + ",'')}})()";
                w.evaluateJavascript(js, null);
                send("dl", obj("key", token, "name", name, "state", "progressing", "total", contentLength));
                return;
            }
            try {
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                r.setMimeType(mime);
                String cookie = CookieManager.getInstance().getCookie(url);
                if (cookie != null) r.addRequestHeader("Cookie", cookie);
                if (userAgent != null) r.addRequestHeader("User-Agent", userAgent);
                r.setTitle(name);
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_HIDDEN); // Binkx shows its own live notification
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                long did = dm.enqueue(r);
                dlNames.put(did, name);
                DlNotify.track(MainActivity.this, did, name);
                send("dl", obj("key", "dm" + did, "name", name, "state", "progressing", "total", contentLength));
            } catch (Exception e) {
                send("dl", obj("key", "x" + System.currentTimeMillis(), "name", name, "state", "failed"));
            }
        }
    }

    /** Only accepts files for downloads Binkx itself started (one-time token). */
    private class BlobBridge {
        @JavascriptInterface
        public void save(String token, String base64) {
            String[] meta;
            synchronized (blobTokens) { meta = blobTokens.remove(token); }
            if (meta == null) return;
            String name = meta[0], mime = meta[1];
            if (base64 == null || base64.isEmpty()) {
                send("dl", obj("key", token, "name", name, "state", "failed"));
                return;
            }
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                Uri uri;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                    cv.put(MediaStore.MediaColumns.MIME_TYPE, mime);
                    cv.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                    uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) throw new Exception("no uri");
                    try (OutputStream os = getContentResolver().openOutputStream(uri)) {
                        if (os == null) throw new Exception("no stream");
                        os.write(bytes);
                    }
                } else {
                    File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                    File f = new File(dir, name);
                    try (FileOutputStream fo = new FileOutputStream(f)) { fo.write(bytes); }
                    uri = Uri.fromFile(f);
                }
                send("dl", obj("key", token, "name", name, "state", "completed", "total", bytes.length, "uri", uri.toString()));
            } catch (Exception e) {
                send("dl", obj("key", token, "name", name, "state", "failed"));
            }
        }
    }

    private void registerDownloadReceiver() {
        downloadReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent i) {
                long did = i.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1);
                String name = dlNames.remove(did);
                if (name == null) return;
                DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
                boolean ok = false;
                long size = 0;
                Cursor cur = dm.query(new DownloadManager.Query().setFilterById(did));
                if (cur != null) {
                    if (cur.moveToFirst()) {
                        ok = cur.getInt(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS)) == DownloadManager.STATUS_SUCCESSFUL;
                        size = cur.getLong(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                    }
                    cur.close();
                }
                Uri u = ok ? dm.getUriForDownloadedFile(did) : null;
                send("dl", obj("key", "dm" + did, "name", name, "state", ok ? "completed" : "failed", "total", size, "uri", u == null ? "" : u.toString()));
            }
        };
        ContextCompat.registerReceiver(this, downloadReceiver,
                new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE), ContextCompat.RECEIVER_EXPORTED);
    }
}
