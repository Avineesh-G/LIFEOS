package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
import kotlin.math.max

/**
 * LifeOS Adaptive Time-Window Laundry Cycle Widget (4x2 Compact & 4x3+ Enlarged).
 * Uses pure geometric stepper tracks + crisp unstretched Google Sans Flex labels.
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

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        try {
            updateLaundryWidget(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed resizing laundry widget $appWidgetId", e)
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
                val bounds = WidgetCanvasRenderer.resolveWidgetBoundsDp(appWidgetManager, appWidgetId, 336f, 150f)
                val useExpanded = bounds.heightDp >= 185f
                val widthScale = max(0.88f, bounds.widthDp / 336f)

                val views = RemoteViews(
                    context.packageName,
                    if (useExpanded) R.layout.widget_laundry_layout_expanded else R.layout.widget_laundry_layout
                )
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)
                val ice = colors["laundry"] ?: 0xFF7DD3FC.toInt()

                val rawJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_laundry_state_json", "")
                var status = "clean"
                var activeCount = 0
                var activeBatches = 0
                var totalBatches = 0
                var submitShort = ""
                var returnShort = "Est Soon"
                var returnTag = "No bags at dhobi"
                var itemsCsv = ""
                var notes = ""

                if (rawJson.isNotBlank()) {
                    try {
                        val obj = JSONObject(rawJson)
                        status = obj.optString("status", "clean")
                        activeCount = obj.optInt("activeCount", 0)
                        activeBatches = obj.optInt("activeBatches", 0)
                        totalBatches = obj.optInt("totalBatches", 0)
                        submitShort = obj.optString("submitShort", "")
                        returnShort = obj.optString("returnShort", "").ifBlank { "Est Return" }
                        returnTag = obj.optString("returnTag", "No bags at dhobi")
                        itemsCsv = obj.optString("itemsCsv", "")
                        notes = obj.optString("notes", "")
                    } catch (_: Exception) {
                    }
                }

                val window = WidgetCanvasRenderer.resolveLaundryTimeWindow(status)
                views.setInt(R.id.laundry_header_icon, "setColorFilter", ice)
                views.setImageViewBitmap(
                    R.id.laundry_window_header_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, window.headerTitle, 11.4f, ice, "bold", 195f * widthScale, 0.05f)
                )
                views.setInt(R.id.laundry_clock_icon, "setColorFilter", ice)
                views.setImageViewBitmap(
                    R.id.laundry_window_pill_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, window.windowBadge, 10.6f, ice, "bold", 112f)
                )

                val stepIdx: Int
                val sentLbl: String
                val midLbl: String
                val endLbl: String

                if (status == "clean" || activeCount <= 0) {
                    views.setImageViewBitmap(
                        R.id.laundry_count_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "All Clean", 19.5f, ice, "bold", 108f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, returnTag, 11.5f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 130f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_action_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "+ Drop Bag", 11.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 84f)
                    )
                    stepIdx = 2
                    sentLbl = "Dropped"
                    midLbl = "Washed"
                    endLbl = "Returned"
                    views.setViewVisibility(R.id.laundry_chips_row, View.GONE)
                    if (useExpanded) {
                        views.setViewVisibility(R.id.laundry_chips_row_2, View.GONE)
                    }
                } else {
                    views.setImageViewBitmap(
                        R.id.laundry_count_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$activeCount", 23.0f, ice, "bold", 54f)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Clothes Out · $returnTag", 11.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 160f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_action_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Mark Back", 11.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 84f)
                    )

                    stepIdx = if (status == "pending") 0 else 1
                    sentLbl = if (submitShort.isNotBlank()) "Sent $submitShort" else "Sent"
                    midLbl = if (status == "pending") "Queued" else "Washing"
                    endLbl = if (returnShort != "Pending" && returnShort.isNotBlank()) "Est $returnShort" else "Collect"

                    val chips = itemsCsv.split(",").map { it.trim() }.filter { it.isNotEmpty() }
                    if (chips.isEmpty()) {
                        views.setViewVisibility(R.id.laundry_chips_row, View.GONE)
                        if (useExpanded) views.setViewVisibility(R.id.laundry_chips_row_2, View.GONE)
                    } else {
                        views.setViewVisibility(R.id.laundry_chips_row, View.VISIBLE)
                        val row1Views = listOf(
                            R.id.laundry_chip_wrap_1 to R.id.laundry_chip_1,
                            R.id.laundry_chip_wrap_2 to R.id.laundry_chip_2,
                            R.id.laundry_chip_wrap_3 to R.id.laundry_chip_3
                        )
                        if (!useExpanded) {
                            val compactViews = row1Views + (R.id.laundry_chip_wrap_4 to R.id.laundry_chip_4)
                            for (i in compactViews.indices) {
                                val (wrapId, imgId) = compactViews[i]
                                val label = chips.getOrNull(i)
                                if (label == null) {
                                    views.setViewVisibility(wrapId, View.GONE)
                                } else {
                                    views.setViewVisibility(wrapId, View.VISIBLE)
                                    views.setImageViewBitmap(
                                        imgId,
                                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, label, 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 78f)
                                    )
                                }
                            }
                        } else {
                            for (i in row1Views.indices) {
                                val (wrapId, imgId) = row1Views[i]
                                val label = chips.getOrNull(i)
                                if (label == null) {
                                    views.setViewVisibility(wrapId, View.GONE)
                                } else {
                                    views.setViewVisibility(wrapId, View.VISIBLE)
                                    views.setImageViewBitmap(
                                        imgId,
                                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, label, 11.0f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 88f)
                                    )
                                }
                            }
                            val row2Views = listOf(
                                R.id.laundry_chip_wrap_4 to R.id.laundry_chip_4,
                                R.id.laundry_chip_wrap_5 to R.id.laundry_chip_5,
                                R.id.laundry_chip_wrap_6 to R.id.laundry_chip_6
                            )
                            val hasRow2 = chips.size > 3
                            views.setViewVisibility(R.id.laundry_chips_row_2, if (hasRow2) View.VISIBLE else View.GONE)
                            for (i in row2Views.indices) {
                                val (wrapId, imgId) = row2Views[i]
                                val label = chips.getOrNull(i + 3)
                                if (label == null) {
                                    views.setViewVisibility(wrapId, View.GONE)
                                } else {
                                    views.setViewVisibility(wrapId, View.VISIBLE)
                                    views.setImageViewBitmap(
                                        imgId,
                                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, label, 11.0f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 88f)
                                    )
                                }
                            }
                        }
                    }
                }

                // Pure-Geometry Track + Unstretched Separate Google Sans Flex Stage Labels
                views.setImageViewBitmap(
                    R.id.laundry_stepper_img,
                    WidgetCanvasRenderer.renderLaundryStepperTrackBitmap(context, stepIdx, ice, 280f * widthScale, 14f)
                )
                views.setImageViewBitmap(
                    R.id.laundry_stage_left_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, sentLbl, 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 86f)
                )
                views.setImageViewBitmap(
                    R.id.laundry_stage_mid_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, midLbl, 10.8f, if (stepIdx == 1) ice else WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 86f)
                )
                views.setImageViewBitmap(
                    R.id.laundry_stage_right_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, endLbl, 10.8f, if (stepIdx == 2) ice else WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 86f)
                )

                val intent = WidgetCanvasRenderer.createDeepLinkIntent(context, "laundry", 402)
                if (useExpanded) {
                    val footerMeta = when {
                        notes.isNotBlank() -> notes
                        activeBatches > 0 -> "$activeBatches active bag${if (activeBatches == 1) "" else "s"} · $totalBatches total logged"
                        else -> "$totalBatches lifetime batches tracked"
                    }
                    views.setImageViewBitmap(
                        R.id.laundry_footer_meta_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, footerMeta, 11.2f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 200f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.laundry_footer_cta_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Open Laundry", 11.2f, ice, "bold", 90f)
                    )
                    views.setOnClickPendingIntent(R.id.laundry_footer_card, intent)
                }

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
