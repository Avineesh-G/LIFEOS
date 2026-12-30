package com.avineesh.lifeos;

import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.content.res.Resources;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import java.util.concurrent.Executors;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatDelegate;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import com.codetrixstudio.capacitor.GoogleAuth.GoogleAuth;
import ee.forgr.biometric.NativeBiometric;
import com.capacitorjs.plugins.localnotifications.LocalNotificationsPlugin;

public class MainActivity extends BridgeActivity {
    private String lastAppliedInsetsJsKey = "";
    private String lastAppliedInsetsJsPayload = "";

    private String resolveNavMode(int navBottomDp, int tappableBottomDp) {
        try {
            Resources res = getResources();
            int resourceId = res.getIdentifier("config_navBarInteractionMode", "integer", "android");
            if (resourceId > 0) {
                int mode = res.getInteger(resourceId);
                if (mode == 0) return "three-button";
                if (mode == 1) return "two-button";
                if (mode == 2) return "gesture";
            }
        } catch (Exception ignored) {}

        if (navBottomDp >= 36 && tappableBottomDp >= 36) return "three-button";
        if (navBottomDp >= 36) return "two-button";
        return "gesture";
    }

    private void injectCachedInsetsIntoWebView() {
        if (lastAppliedInsetsJsPayload.isEmpty() || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        if (webView == null) return;
        final String js = lastAppliedInsetsJsPayload;
        webView.post(() -> webView.evaluateJavascript(js, null));
    }

    /**
     * Enforces OLED dark system bars with crisp white icons regardless of the device's OS Light/Dark mode.
     * Prevents OEM skins (Vivo/Oppo/Realme/Xiaomi/Samsung) from reverting 3-button bars to white on resume/focus.
     */
    @SuppressWarnings("deprecation")
    private void enforceDarkSystemBars() {
        try {
            android.view.Window window = getWindow();
            if (window == null) return;
            View decorView = window.getDecorView();

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.setNavigationBarContrastEnforced(false);
                window.setStatusBarContrastEnforced(false);
            }

            if (Build.VERSION.SDK_INT < 35) {
                window.setStatusBarColor(Color.TRANSPARENT);
                window.setNavigationBarColor(Color.parseColor("#040706"));
            }

            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(window, decorView);
            if (controller != null) {
                controller.setAppearanceLightStatusBars(false);
                controller.setAppearanceLightNavigationBars(false);
            }
        } catch (Exception ignored) {}
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // 0. Lock pure dark night mode before super.onCreate so OS Light Mode never styles native bars white
        AppCompatDelegate.setDefaultNightMode(AppCompatDelegate.MODE_NIGHT_YES);
        // 1. Permanently wipe any legacy CapWebViewSettings so no remote base path or server URL persists
        try {
            SharedPreferences prefs = getSharedPreferences("CapWebViewSettings", MODE_PRIVATE);
            prefs.edit().clear().apply();
        } catch (Exception ignored) {}

        // 2. Strip saved WebView instance state so Android never re-opens a stale remote Vercel session
        if (savedInstanceState != null) {
            savedInstanceState.remove("WEBVIEW_STATE");
        }

        registerPlugin(GoogleAuth.class);
        registerPlugin(NativeBiometric.class);
        registerPlugin(LocalNotificationsPlugin.class);
        registerPlugin(ApkInstallerPlugin.class);
        registerPlugin(TimerNotificationPlugin.class);
        registerPlugin(WidgetUpdaterPlugin.class);
        registerPlugin(ThemeBridgePlugin.class);
        registerPlugin(SyncManagerPlugin.class);
        registerPlugin(DeviceHardwarePlugin.class);
        registerPlugin(LocalDatabasePlugin.class);
        registerPlugin(NativeComputePlugin.class);
        super.onCreate(savedInstanceState);

        // Warm up SQLite WAL database off the UI thread during splash/bootstrap
        Executors.newSingleThreadExecutor().execute(() -> {
            try {
                LifeOsSqliteHelper.getInstance(getApplicationContext()).getReadableDatabase();
            } catch (Exception ignored) {}
        });

        // Schedule background update checks so users get update alerts without opening the app
        UpdateCheckWorker.schedulePeriodicCheck(this);

        // Ensure microphone recording permission is requested for Voice Transcription & Luna AI voice features
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{android.Manifest.permission.RECORD_AUDIO}, 1001);
            }
        }

        // 3. Native auto-healing: intercept any network or loading error and immediately fall back to local assets
        if (getBridge() != null) {
            getBridge().addWebViewListener(new WebViewListener() {
                @Override
                public void onReceivedError(WebView view) {
                    view.post(() -> {
                        String currentUrl = view.getUrl();
                        if (currentUrl == null || currentUrl.contains("vercel.app") || !currentUrl.contains("localhost")) {
                            view.stopLoading();
                            view.clearHistory();
                            view.loadUrl("https://localhost/");
                        }
                    });
                }

                @Override
                public void onPageStarted(WebView view) {
                    String currentUrl = view.getUrl();
                    if (currentUrl != null && currentUrl.contains("vercel.app")) {
                        view.stopLoading();
                        view.loadUrl("https://localhost/");
                    }
                }

                @Override
                public void onPageLoaded(WebView view) {
                    injectCachedInsetsIntoWebView();
                }
            });

            // If webView was already initialized with a stale remote URL, redirect immediately
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
                webView.setVerticalScrollBarEnabled(false);
                webView.setHorizontalScrollBarEnabled(false);
                webView.setScrollbarFadingEnabled(false);
                webView.setBackgroundColor(Color.parseColor("#000000"));
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    webView.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);
                }
                String currentUrl = webView.getUrl();
                if (currentUrl != null && currentUrl.contains("vercel.app")) {
                    webView.stopLoading();
                    webView.clearHistory();
                    webView.loadUrl("https://localhost/");
                }
            }
        }

        // Enable edge-to-edge layout across all supported Android versions (API 24+)
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);

        // Enforce pure dark OLED system bars with crisp white icons even on Light Mode phones
        enforceDarkSystemBars();

        // Match decor window background to theme canvas to avoid white/dark flashes
        // Permanently set native window canvas to pure OLED black to eliminate any white flashes on app launch and wake
        getWindow().setBackgroundDrawable(new android.graphics.drawable.ColorDrawable(Color.parseColor("#000000")));

        // Maximize display refresh rate (60Hz / 90Hz / 120Hz) for silky smooth 60/120 FPS
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                Display display = getDisplay();
                if (display != null) {
                    Display.Mode[] modes = display.getSupportedModes();
                    Display.Mode maxMode = null;
                    float maxRate = 60.0f;
                    for (Display.Mode mode : modes) {
                        if (mode.getRefreshRate() > maxRate) {
                            maxRate = mode.getRefreshRate();
                            maxMode = mode;
                        }
                    }
                    if (maxMode != null) {
                        WindowManager.LayoutParams params = getWindow().getAttributes();
                        params.preferredDisplayModeId = maxMode.getModeId();
                        getWindow().setAttributes(params);
                    }
                }
            } catch (Exception ignored) {
            }
        }

        // Apply edge-to-edge window insets listener and forward canonical CSS variables into WebView
        View decorView = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, windowInsets) -> {
            Insets statusCutoutInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets navInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.navigationBars()
            );
            Insets tappableInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.tappableElement()
            );
            boolean imeVisible = windowInsets.isVisible(WindowInsetsCompat.Type.ime());
            Insets imeInsets = imeVisible
                ? windowInsets.getInsets(WindowInsetsCompat.Type.ime())
                : Insets.NONE;

            float density = getResources().getDisplayMetrics().density;
            int topDp = Math.round(statusCutoutInsets.top / density);
            int bottomDp = Math.round(navInsets.bottom / density);
            int leftDp = Math.round(Math.max(statusCutoutInsets.left, navInsets.left) / density);
            int rightDp = Math.round(Math.max(statusCutoutInsets.right, navInsets.right) / density);
            int tappableBottomDp = Math.round(tappableInsets.bottom / density);
            int imeDp = Math.round(imeInsets.bottom / density);
            String navMode = resolveNavMode(bottomDp, tappableBottomDp);

            String insetsKey = topDp + "|" + bottomDp + "|" + leftDp + "|" + rightDp + "|" + imeDp + "|" + navMode;
            if (!insetsKey.equals(lastAppliedInsetsJsKey)) {
                lastAppliedInsetsJsKey = insetsKey;
                lastAppliedInsetsJsPayload = String.format(
                    java.util.Locale.US,
                    "(function(){" +
                    "var r=document.documentElement;" +
                    "r.style.setProperty('--native-sat','%dpx');" +
                    "r.style.setProperty('--native-sab','%dpx');" +
                    "r.style.setProperty('--native-sal','%dpx');" +
                    "r.style.setProperty('--native-sar','%dpx');" +
                    "r.style.setProperty('--native-ime','%dpx');" +
                    "r.dataset.navMode='%s';" +
                    "window.dispatchEvent(new CustomEvent('lifeos-insets-change',{detail:{top:%d,bottom:%d,left:%d,right:%d,ime:%d,navMode:'%s'}}));" +
                    "})();",
                    topDp, bottomDp, leftDp, rightDp, imeDp, navMode,
                    topDp, bottomDp, leftDp, rightDp, imeDp, navMode
                );
                injectCachedInsetsIntoWebView();
            }
            return windowInsets;
        });
    }

    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        enforceDarkSystemBars();
        View decorView = getWindow().getDecorView();
        if (decorView != null) {
            ViewCompat.requestApplyInsets(decorView);
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            enforceDarkSystemBars();
        }
    }

    @Override
    public void onResume() {
        super.onResume();
        enforceDarkSystemBars();
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();

            // Lightweight compositor invalidation without forcing an expensive WebView layout pass
            webView.post(webView::invalidate);

            String url = webView.getUrl();
            if (url != null && url.contains("vercel.app")) {
                webView.stopLoading();
                webView.clearHistory();
                webView.loadUrl("https://localhost/");
            }
        }
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            final boolean isLow = level >= android.content.ComponentCallbacks2.TRIM_MEMORY_RUNNING_LOW;
            final String js = "window.dispatchEvent(new CustomEvent('lifeos-memory-pressure',{detail:{level:"
                + level + ",low:" + isLow + "}}));";
            webView.post(() -> webView.evaluateJavascript(js, null));
        }
    }
}

