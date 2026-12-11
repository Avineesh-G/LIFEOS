package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import kotlin.math.max

/**
 * LifeOS Adaptive 4x1 / 5x1 System-Grade Quick Strip Widget.
 * Renders exact-DPI 13sp/11sp typography & 19dp icons without stretch distortion.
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

    override fun onAppWidgetOptionsChanged(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetId: Int,
        newOptions: Bundle
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions)
        try {
            updateStripWidget(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed resizing strip widget $appWidgetId", e)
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
                val bounds = WidgetCanvasRenderer.resolveWidgetBoundsDp(appWidgetManager, appWidgetId, 336f, 68f)
                val showTaskPill = bounds.widthDp >= 375f
                val reservedButtonsW = if (showTaskPill) 240f else 184f
                val textBudgetDp = max(110f, bounds.widthDp - reservedButtonsW)

                val views = RemoteViews(context.packageName, R.layout.widget_strip_layout)
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)
                val gold = colors["study"] ?: 0xFFFACC15.toInt()
                val teal = colors["projects"] ?: 0xFF2DD4BF.toInt()
                val sky = colors["spending"] ?: 0xFF38BDF8.toInt()
                val taskBlue = colors["tasks"] ?: 0xFF60A5FA.toInt()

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
                val summaryLine = "$tasksDone/$tasksTotal tasks · ${WidgetCanvasRenderer.formatDurationCompact(studyMinutes)} · $spentToday"

                views.setInt(R.id.strip_icon, "setColorFilter", gold)
                views.setImageViewBitmap(
                    R.id.strip_title_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        topHeadline,
                        13.0f,
                        if (pinnedExam.isNotBlank()) teal else WidgetCanvasRenderer.COLOR_TEXT_PRIMARY,
                        "bold",
                        textBudgetDp
                    )
                )
                views.setImageViewBitmap(
                    R.id.strip_sub_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        summaryLine,
                        11.0f,
                        WidgetCanvasRenderer.COLOR_TEXT_MUTED,
                        "semibold",
                        textBudgetDp
                    )
                )

                if (showTaskPill) {
                    views.setViewVisibility(R.id.strip_btn_task, View.VISIBLE)
                    views.setInt(R.id.strip_btn_task_icon, "setColorFilter", taskBlue)
                    views.setImageViewBitmap(
                        R.id.strip_btn_task_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Task", 11.4f, taskBlue, "bold", 48f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.strip_btn_task,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks?action=new", 414)
                    )
                } else {
                    views.setViewVisibility(R.id.strip_btn_task, View.GONE)
                }

                views.setInt(R.id.strip_btn_focus_icon, "setColorFilter", gold)
                views.setImageViewBitmap(
                    R.id.strip_btn_focus_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "25m", 11.4f, gold, "bold", 44f)
                )
                views.setInt(R.id.strip_btn_spend_icon, "setColorFilter", sky)
                views.setImageViewBitmap(
                    R.id.strip_btn_spend_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Spend", 11.4f, sky, "bold", 54f)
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
