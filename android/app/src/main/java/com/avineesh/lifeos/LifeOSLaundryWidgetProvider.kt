package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject

/**
 * LifeOS 4x2 Time-Window Laundry Cycle Widget.
 * Tracks 11:30 AM / 5:30 PM dhobi pickup windows, active 3-stage bag timeline, and itemized garment chips.
 */
class LifeOSLaundryWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateLaundryWidget(context, appWidgetManager, appWidgetId)
            } catch (e: Exception) {
                Log.e(TAG, "Failed updating laundry widget $appWidgetId", e)
            }
        }
    }

    companion object {
        private const val TAG = "LifeOSLaundryWidget"

        fun updateLaundryWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            try {
                val views = RemoteViews(context.packageName, R.layout.widget_laundry_layout)
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)
                val ice = colors["laundry"] ?: 0xFF7DD3FC.toInt()

                val rawJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_laundry_state_json", "")
                var status = "clean"
                var activeCount = 0
                var totalBatches = 0
                var submitShort = ""
                var returnShort = "Est Soon"
                var returnTag = "No bags at dhobi"
                var itemsCsv = ""

                if (rawJson.isNotBlank()) {
                    try {
                        val obj = JSONObject(rawJson)
                        status = obj.optString("status", "clean")
                        activeCount = obj.optInt("activeCount", 0)
                        totalBatches = obj.optInt("totalBatches", 0)
                        submitShort = obj.optString("submitShort", "")
                        returnShort = obj.optString("returnShort", "").ifBlank { "Est Return" }
                        returnTag = obj.optString("returnTag", "No bags at dhobi")
                        itemsCsv = obj.optString("itemsCsv", "")
                    } catch (_: Exception) {
                    }
                }

                // 1. Time-window check header matching 11:30 AM / 5:30 PM reminders
                val window = WidgetCanvasRenderer.resolveLaundryTimeWindow(status)
                views.setInt(R.id.laundry_header_icon, "setColorFilter", ice)
                views.setImageViewBitmap(
                    R.id.laundry_window_header_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, window.headerTitle, 9.2f, ice, "bold", 190f, 0.06f)
                )
                views.setInt(R.id.laundry_clock_icon, "setColorFilter", ice)
                views.setImageViewBitmap(
                    R.id.laundry_window_pill_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, window.windowBadge, 8.4f, ice, "bold", 112f)
                )

                if (status == "clean" || activeCount <= 0) {
                    views.setImageViewBitmap(
                        R.id.laundry_count_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "All Clean", 16.5f, ice, "bold", 100f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$returnTag · $totalBatches logged", 9.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 145f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_action_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "+ Drop Bag", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 78f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_stepper_img,
                        WidgetCanvasRenderer.renderLaundryStepperBitmap(context, 2, "Dropped", "Washed", "Returned", ice)
                    )
                    views.setViewVisibility(R.id.laundry_chips_row, View.GONE)
                } else {
                    views.setImageViewBitmap(
                        R.id.laundry_count_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$activeCount", 19.5f, ice, "bold", 48f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Clothes Out · $returnTag", 9.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 165f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_action_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Mark Back", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 78f)
                    )

                    val stepIdx = if (status == "pending") 0 else 1
                    val sentLbl = if (submitShort.isNotBlank()) "Sent $submitShort" else "Sent"
                    val midLbl = if (status == "pending") "Queued" else "Washing"
                    val endLbl = if (returnShort != "Pending" && returnShort.isNotBlank()) "Est $returnShort" else "Collect"
                    views.setImageViewBitmap(
                        R.id.laundry_stepper_img,
                        WidgetCanvasRenderer.renderLaundryStepperBitmap(context, stepIdx, sentLbl, midLbl, endLbl, ice)
                    )

                    val chips = itemsCsv.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                    if (chips.isEmpty()) {
                        views.setViewVisibility(R.id.laundry_chips_row, View.GONE)
                    } else {
                        views.setViewVisibility(R.id.laundry_chips_row, View.VISIBLE)
                        val chipViews = listOf(
                            R.id.laundry_chip_wrap_1 to R.id.laundry_chip_1,
                            R.id.laundry_chip_wrap_2 to R.id.laundry_chip_2,
                            R.id.laundry_chip_wrap_3 to R.id.laundry_chip_3,
                            R.id.laundry_chip_wrap_4 to R.id.laundry_chip_4
                        )
                        for (i in chipViews.indices) {
                            val (wrapId, imgId) = chipViews[i]
                            val label = chips.getOrNull(i)
                            if (label == null) {
                                views.setViewVisibility(wrapId, View.GONE)
                            } else {
                                views.setViewVisibility(wrapId, View.VISIBLE)
                                views.setImageViewBitmap(
                                    imgId,
                                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                                        context,
                                        label,
                                        8.6f,
                                        WidgetCanvasRenderer.COLOR_TEXT_PRIMARY,
                                        "semibold",
                                        76f
                                    )
                                )
                            }
                        }
                    }
                }

                val intent = WidgetCanvasRenderer.createDeepLinkIntent(context, "laundry", 402)
                views.setOnClickPendingIntent(R.id.laundry_widget_root, intent)
                views.setOnClickPendingIntent(R.id.laundry_main_card, intent)
                views.setOnClickPendingIntent(R.id.laundry_action_btn, intent)

                appWidgetManager.updateAppWidget(appWidgetId, views)
            } catch (e: Exception) {
                Log.e(TAG, "Exception inside updateLaundryWidget for $appWidgetId", e)
            }
        }
    }
}

