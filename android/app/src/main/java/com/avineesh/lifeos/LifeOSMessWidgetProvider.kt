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
 * LifeOS Adaptive Nutrition & Mess Widget (4x2 Compact & 4x3+ Enlarged).
 * Displays ONLY the active meal window matching current wall-clock time at crisp fixed DPI scale.
 */
class LifeOSMessWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateMessWidget(context, appWidgetManager, appWidgetId)
            } catch (e: Exception) {
                Log.e(TAG, "Failed updating mess widget $appWidgetId", e)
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
            updateMessWidget(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed resizing mess widget $appWidgetId", e)
        }
    }

    companion object {
        private const val TAG = "LifeOSMessWidget"

        fun updateMessWidget(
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
                    if (useExpanded) R.layout.widget_mess_layout_expanded else R.layout.widget_mess_layout
                )
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)
                val mint = colors["nutrition"] ?: 0xFF4ADE80.toInt()
                val sky = colors["spending"] ?: 0xFF38BDF8.toInt()
                val gold = colors["study"] ?: 0xFFFACC15.toInt()

                val slotsJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_mess_today_slots_json", "")
                val messPref = WidgetCanvasRenderer.readStringPref(prefs, "widget_mess_preference", "nonveg")
                val fuelJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_nutrition_fuel_json", "")

                // 1. Resolve ONLY active window matching phone clock
                val activeMeal = WidgetCanvasRenderer.resolveActiveMessWindow(slotsJson)
                views.setInt(R.id.mess_live_dot, "setColorFilter", mint)
                views.setImageViewBitmap(
                    R.id.mess_slot_header_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, activeMeal.headerTitle, 11.4f, mint, "bold", 195f * widthScale, 0.05f)
                )
                views.setInt(R.id.mess_clock_icon, "setColorFilter", mint)
                views.setImageViewBitmap(
                    R.id.mess_time_pill_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, activeMeal.timeRange, 10.6f, mint, "bold", 118f)
                )

                val prefTag = when (messPref.lowercase()) {
                    "veg" -> "VEG"
                    "special" -> "SPECIAL"
                    else -> "NON-VEG"
                }
                views.setImageViewBitmap(
                    R.id.mess_serving_tag_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "SERVING · $prefTag", 10.4f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "bold", 118f * widthScale, 0.04f)
                )
                views.setImageViewBitmap(
                    R.id.mess_log_cta_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "+ Log Meal", 10.8f, mint, "bold", 68f)
                )

                val rowIds = mutableListOf(
                    Triple(R.id.mess_row_1, R.id.mess_dot_1, Pair(R.id.mess_name_1, R.id.mess_meta_1)),
                    Triple(R.id.mess_row_2, R.id.mess_dot_2, Pair(R.id.mess_name_2, R.id.mess_meta_2)),
                    Triple(R.id.mess_row_3, R.id.mess_dot_3, Pair(R.id.mess_name_3, R.id.mess_meta_3))
                )
                if (useExpanded) {
                    rowIds.add(Triple(R.id.mess_row_4, R.id.mess_dot_4, Pair(R.id.mess_name_4, R.id.mess_meta_4)))
                    rowIds.add(Triple(R.id.mess_row_5, R.id.mess_dot_5, Pair(R.id.mess_name_5, R.id.mess_meta_5)))
                }

                for (i in rowIds.indices) {
                    val (rowId, dotId, textPair) = rowIds[i]
                    val dish = activeMeal.dishes.getOrNull(i)
                    if (dish == null) {
                        views.setViewVisibility(rowId, View.GONE)
                    } else {
                        views.setViewVisibility(rowId, View.VISIBLE)
                        views.setInt(dotId, "setColorFilter", if (dish.isSpecial) gold else mint)
                        views.setImageViewBitmap(
                            textPair.first,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(
                                context,
                                dish.name,
                                11.8f,
                                WidgetCanvasRenderer.COLOR_TEXT_PRIMARY,
                                "semibold",
                                120f * widthScale
                            )
                        )
                        val meta = if (dish.calories > 0) "${dish.calories}c" else ""
                        views.setImageViewBitmap(
                            textPair.second,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(
                                context,
                                meta,
                                10.4f,
                                WidgetCanvasRenderer.COLOR_TEXT_SUBTLE,
                                "semibold",
                                42f
                            )
                        )
                    }
                }

                // 2. Right Pillar: Daily Fuel & Protein (Crisp 18.5sp Hero + 11sp Meta)
                var kcalEaten = 0
                var kcalTarget = 2200
                var proteinEaten = 0
                var proteinTarget = 140
                var boostTag = ""
                if (fuelJson.isNotBlank()) {
                    try {
                        val obj = JSONObject(fuelJson)
                        kcalEaten = obj.optInt("kcalEaten", 0)
                        kcalTarget = obj.optInt("kcalTarget", 2200).coerceAtLeast(1200)
                        proteinEaten = obj.optInt("proteinEaten", 0)
                        proteinTarget = obj.optInt("proteinTarget", 140).coerceAtLeast(40)
                        boostTag = obj.optString("boost", "")
                    } catch (_: Exception) {
                    }
                }

                val fuelColW = 108f * widthScale
                views.setInt(R.id.mess_fuel_icon, "setColorFilter", mint)
                views.setImageViewBitmap(
                    R.id.mess_fuel_title_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "FUEL", 10.6f, mint, "bold", 82f, 0.05f)
                )
                views.setImageViewBitmap(
                    R.id.mess_kcal_val_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$kcalEaten", 19.0f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", fuelColW)
                )
                val subLine = if (boostTag.isNotBlank()) boostTag else "of $kcalTarget kcal"
                views.setImageViewBitmap(
                    R.id.mess_kcal_sub_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, subLine, 10.8f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", fuelColW)
                )
                views.setImageViewBitmap(
                    R.id.mess_kcal_bar_img,
                    WidgetCanvasRenderer.renderPaceBarBitmap(context, kcalEaten.toFloat() / kcalTarget.toFloat(), mint, fuelColW, 7f)
                )

                views.setImageViewBitmap(
                    R.id.mess_protein_lbl_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Protein", 10.8f, sky, "bold", 54f)
                )
                views.setImageViewBitmap(
                    R.id.mess_protein_val_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "${proteinEaten}g", 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 52f)
                )
                views.setImageViewBitmap(
                    R.id.mess_protein_bar_img,
                    WidgetCanvasRenderer.renderPaceBarBitmap(context, proteinEaten.toFloat() / proteinTarget.toFloat(), sky, fuelColW, 7f)
                )

                val intent = WidgetCanvasRenderer.createDeepLinkIntent(context, "nutrition", 401)
                if (useExpanded) {
                    val kcalLeft = max(0, kcalTarget - kcalEaten)
                    val pLeft = max(0, proteinTarget - proteinEaten)
                    views.setImageViewBitmap(
                        R.id.mess_footer_hint_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(
                            context,
                            "$kcalLeft kcal & ${pLeft}g protein remaining today",
                            11.2f,
                            WidgetCanvasRenderer.COLOR_TEXT_MUTED,
                            "medium",
                            215f * widthScale
                        )
                    )
                    views.setImageViewBitmap(
                        R.id.mess_footer_btn_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Open Mess", 11.0f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 82f)
                    )
                    views.setOnClickPendingIntent(R.id.mess_expanded_footer, intent)
                }

                views.setOnClickPendingIntent(R.id.mess_widget_root, intent)
                views.setOnClickPendingIntent(R.id.mess_menu_card, intent)
                views.setOnClickPendingIntent(R.id.mess_fuel_card, intent)

                appWidgetManager.updateAppWidget(appWidgetId, views)
            } catch (e: Exception) {
                Log.e(TAG, "Exception inside updateMessWidget for $appWidgetId", e)
            }
        }
    }
}
