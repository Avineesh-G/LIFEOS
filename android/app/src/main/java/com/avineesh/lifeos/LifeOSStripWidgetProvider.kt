package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.util.Log
import android.widget.RemoteViews

/**
 * LifeOS 4x1 Ultra-Minimal Quick Strip Widget.
 * Pairs next class + pinned exam + daily telemetry summary with instant 25m Focus & Spend capture pills.
 */
class LifeOSStripWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateStripWidget(context, appWidgetManager, appWidgetId)
            } catch (e: Exception) {
                Log.e(TAG, "Failed updating strip widget $appWidgetId", e)
            }
        }
    }

    companion object {
        private const val TAG = "LifeOSStripWidget"

        fun updateStripWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            try {
                val views = RemoteViews(context.packageName, R.layout.widget_strip_layout)
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)
                val gold = colors["study"] ?: 0xFFFACC15.toInt()
                val teal = colors["projects"] ?: 0xFF2DD4BF.toInt()
                val sky = colors["spending"] ?: 0xFF38BDF8.toInt()

                val tasksDone = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_done", 0)
                val tasksTotal = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_total", 0)
                val studyMinutes = WidgetCanvasRenderer.readIntPref(prefs, "widget_study_minutes_today", 0)
                val spentToday = WidgetCanvasRenderer.readStringPref(prefs, "widget_spent_today", "₹0")
                val nextScheduleTime = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_schedule_time", "Free")
                val nextScheduleTitle = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_schedule_title", "No classes left")
                val pinnedExam = WidgetCanvasRenderer.readStringPref(prefs, "widget_pinned_exam_label", "")

                val topHeadline = if (pinnedExam.isNotBlank()) {
                    val shortDay = pinnedExam.substringBefore(" · ")
                    "$nextScheduleTime · $nextScheduleTitle · $shortDay"
                } else {
                    "$nextScheduleTime · $nextScheduleTitle"
                }
                val summaryLine = "$tasksDone/$tasksTotal tasks · ${WidgetCanvasRenderer.formatDurationCompact(studyMinutes)} focus · $spentToday"

                views.setInt(R.id.strip_icon, "setColorFilter", gold)
                views.setImageViewBitmap(
                    R.id.strip_title_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        topHeadline,
                        11.2f,
                        if (pinnedExam.isNotBlank()) teal else WidgetCanvasRenderer.COLOR_TEXT_PRIMARY,
                        "bold",
                        190f
                    )
                )
                views.setImageViewBitmap(
                    R.id.strip_sub_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        summaryLine,
                        8.8f,
                        WidgetCanvasRenderer.COLOR_TEXT_MUTED,
                        "semibold",
                        195f
                    )
                )

                views.setInt(R.id.strip_btn_focus_icon, "setColorFilter", gold)
                views.setImageViewBitmap(
                    R.id.strip_btn_focus_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "25m", 9.2f, gold, "bold", 42f)
                )
                views.setInt(R.id.strip_btn_spend_icon, "setColorFilter", sky)
                views.setImageViewBitmap(
                    R.id.strip_btn_spend_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Spend", 9.2f, sky, "bold", 48f)
                )

                views.setOnClickPendingIntent(
                    R.id.strip_widget_root,
                    WidgetCanvasRenderer.createDeepLinkIntent(context, "home", 410)
                )
                views.setOnClickPendingIntent(
                    R.id.strip_summary_col,
                    WidgetCanvasRenderer.createDeepLinkIntent(context, "timetable", 411)
                )
                views.setOnClickPendingIntent(
                    R.id.strip_btn_focus,
                    WidgetCanvasRenderer.createDeepLinkIntent(context, "focus?duration=25", 412)
                )
                views.setOnClickPendingIntent(
                    R.id.strip_btn_spend,
                    WidgetCanvasRenderer.createDeepLinkIntent(context, "spending?action=new", 413)
                )

                appWidgetManager.updateAppWidget(appWidgetId, views)
            } catch (e: Exception) {
                Log.e(TAG, "Exception inside updateStripWidget for $appWidgetId", e)
            }
        }
    }
}

