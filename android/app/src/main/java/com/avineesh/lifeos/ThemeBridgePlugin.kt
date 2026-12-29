package com.avineesh.lifeos

import android.graphics.Color
import android.os.Build
import android.util.Log
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "ThemeBridge")
class ThemeBridgePlugin : Plugin() {

    @PluginMethod
    fun setSystemBarsTheme(call: PluginCall) {
        val isDark = call.getBoolean("isDark", false) ?: false
        val sceneBg = call.getString("sceneBg", "") ?: ""

        val act = activity ?: run {
            call.reject("Activity unavailable")
            return
        }

        act.runOnUiThread {
            try {
                val window = act.window
                val controller = WindowCompat.getInsetsController(window, window.decorView)

                // Enforce dark OLED system bars with white icons regardless of OS Light Mode
                val forceLightIcons = true
                controller.isAppearanceLightStatusBars = !forceLightIcons && !isDark
                controller.isAppearanceLightNavigationBars = !forceLightIcons && !isDark

                // Disable automatic translucent contrast scrim behind 3-button / transparent system bars
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    window.isNavigationBarContrastEnforced = false
                    window.isStatusBarContrastEnforced = false
                }
                if (Build.VERSION.SDK_INT < 35) {
                    window.statusBarColor = Color.TRANSPARENT
                    window.navigationBarColor = Color.parseColor("#040706")
                }

                call.resolve()
            } catch (e: Exception) {
                Log.e("ThemeBridgePlugin", "Failed to update system bars theme", e)
                call.reject(e.message)
            }
        }
    }
}
