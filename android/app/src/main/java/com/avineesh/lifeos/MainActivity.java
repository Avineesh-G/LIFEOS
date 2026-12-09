package com.avineesh.lifeos;

import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebView;
import java.util.concurrent.Executors;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import com.codetrixstudio.capacitor.GoogleAuth.GoogleAuth;
import ee.forgr.biometric.NativeBiometric;
import com.capacitorjs.plugins.localnotifications.LocalNotificationsPlugin;

public class MainActivity extends BridgeActivity {
    private String lastAppliedInsetsJsKey = "";

    @Override
    public void onCreate(Bundle savedInstanceState) {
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
            });

            // If webView was already initialized with a stale remote URL, redirect immediately
            WebView webView = getBridge().getWebView();
            if (webView != null) {
                webView.setOverScrollMode(View.OVER_SCROLL_NEVER);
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

        // Apply edge-to-edge window insets listener and forward CSS variables into WebView
        View decorView = getWindow().getDecorView();
        ViewCompat.setOnApplyWindowInsetsListener(decorView, (v, windowInsets) -> {
            Insets statusInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.statusBars() | WindowInsetsCompat.Type.displayCutout()
            );
            Insets navInsets = windowInsets.getInsets(
                WindowInsetsCompat.Type.navigationBars()
            );

            float density = getResources().getDisplayMetrics().density;
            int topDp = Math.round(statusInsets.top / density);
            int bottomDp = Math.round(navInsets.bottom / density);
            int leftDp = Math.round(statusInsets.left / density);
            int rightDp = Math.round(statusInsets.right / density);

            String insetsKey = topDp + "|" + bottomDp + "|" + leftDp + "|" + rightDp;
            if (!insetsKey.equals(lastAppliedInsetsJsKey) && getBridge() != null && getBridge().getWebView() != null) {
                lastAppliedInsetsJsKey = insetsKey;
                WebView webView = getBridge().getWebView();
                String js = String.format(
                    "document.documentElement.style.setProperty('--sat', '%dpx');" +
                    "document.documentElement.style.setProperty('--sab', '%dpx');" +
                    "document.documentElement.style.setProperty('--sal', '%dpx');" +
                    "document.documentElement.style.setProperty('--sar', '%dpx');",
                    topDp, bottomDp, leftDp, rightDp
                );
                webView.post(() -> webView.evaluateJavascript(js, null));
            }
            return windowInsets;
        });
    }

    @Override
    public void onResume() {
        super.onResume();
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

