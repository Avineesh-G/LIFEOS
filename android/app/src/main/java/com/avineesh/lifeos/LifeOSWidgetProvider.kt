package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.max
import kotlin.math.min

open class LifeOSWidgetProvider : AppWidgetProvider() {

    override fun onUpdate(
        context: Context,
        appWidgetManager: AppWidgetManager,
        appWidgetIds: IntArray
    ) {
        for (appWidgetId in appWidgetIds) {
            try {
                updateAppWidget(context, appWidgetManager, appWidgetId)
            } catch (e: Exception) {
                Log.e(TAG, "Failed updating widget $appWidgetId", e)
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
            updateAppWidget(context, appWidgetManager, appWidgetId)
        } catch (e: Exception) {
            Log.e(TAG, "Failed resizing widget $appWidgetId", e)
        }
    }

    override fun onDeleted(context: Context, appWidgetIds: IntArray) {
        super.onDeleted(context, appWidgetIds)
        try {
            val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
            val editor = prefs.edit()
            for (appWidgetId in appWidgetIds) {
                editor.remove("widget_config_$appWidgetId")
                editor.remove("widget_hero_mode_$appWidgetId")
            }
            editor.apply()
        } catch (e: Exception) {
            Log.e(TAG, "Failed cleaning up deleted widgets config", e)
        }
    }

    companion object {
        private const val TAG = "LifeOSWidgetProvider"

        fun updateAppWidget(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetId: Int
        ) {
            try {
                val prefs = context.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)
                val providerInfo = appWidgetManager.getAppWidgetInfo(appWidgetId)
                val isLargeProvider = providerInfo?.provider?.className?.contains("LargeWidgetProvider") == true
                val options = appWidgetManager.getAppWidgetOptions(appWidgetId)
                val minHeightDp = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0)
                val useExpanded = isLargeProvider || minHeightDp >= 185

                val views = RemoteViews(
                    context.packageName,
                    if (useExpanded) R.layout.widget_layout_expanded else R.layout.widget_layout
                )

                val streak = WidgetCanvasRenderer.readIntPref(prefs, "widget_streak_count", 0)
                val streakHistory = WidgetCanvasRenderer.readStringPref(prefs, "widget_streak_history", "0000000")
                val dayLabelsCsv = WidgetCanvasRenderer.readStringPref(prefs, "widget_day_labels_csv", "M,T,W,T,F,S,S")
                val tasksDone = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_done", 0)
                val tasksTotal = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_total", 0)
                val nextTaskTitle = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_task_title", "Add a focus task")
                val studyMinutes = WidgetCanvasRenderer.readIntPref(prefs, "widget_study_minutes_today", 0)
                val focusGoalMinutes = WidgetCanvasRenderer.readIntPref(prefs, "widget_focus_goal_minutes", 120).coerceAtLeast(30)
                val nextScheduleTime = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_schedule_time", "Free")
                val nextScheduleTitle = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_schedule_title", "No classes left")
                val nextScheduleMeta = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_schedule_meta", "Open study window")
                val spentToday = WidgetCanvasRenderer.readStringPref(prefs, "widget_spent_today", "₹0")
                val spentTodayNum = WidgetCanvasRenderer.readIntPref(prefs, "widget_spent_today_num", 0)
                val dailyBudgetTarget = WidgetCanvasRenderer.readIntPref(prefs, "widget_daily_budget_target", 333).coerceAtLeast(1)
                val dailyBudgetRemaining = WidgetCanvasRenderer.readStringPref(prefs, "widget_daily_budget_remaining", "On pace")
                val currencySymbol = WidgetCanvasRenderer.readStringPref(prefs, "widget_currency_symbol", "₹")
                val pinnedExamLabel = WidgetCanvasRenderer.readStringPref(prefs, "widget_pinned_exam_label", "")
                val weeklyStatusLabel = WidgetCanvasRenderer.readStringPref(prefs, "widget_weekly_status_label", "BALANCED")
                val messSlotsJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_mess_today_slots_json", "")
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)

                val taskColor = colors["tasks"] ?: 0xFF60A5FA.toInt()
                val studyColor = colors["study"] ?: 0xFFFACC15.toInt()
                val streakColor = colors["streak"] ?: 0xFFFFA94D.toInt()
                val spendColor = colors["spending"] ?: 0xFF38BDF8.toInt()
                val scheduleColor = colors["schedule"] ?: 0xFFA78BFA.toInt()
                val nutritionColor = colors["nutrition"] ?: 0xFF4ADE80.toInt()
                val lunaColor = colors["luna"] ?: 0xFFC084FC.toInt()

                val configuredMode = WidgetCanvasRenderer.readStringPref(prefs, "widget_hero_mode_$appWidgetId", "")
                val legacyStats = WidgetCanvasRenderer.readStringPref(prefs, "widget_config_$appWidgetId", "")
                val heroMode = when {
                    configuredMode in listOf("tasks", "study", "spending") -> configuredMode
                    legacyStats.startsWith("study") -> "study"
                    legacyStats.startsWith("spending") -> "spending"
                    else -> "tasks"
                }

                // 1. Header Bar
                val dateFmt = SimpleDateFormat("EEE dd MMM", Locale.US).format(Date()).uppercase(Locale.US)
                val headerDateText = if (useExpanded) "LIFEOS · $dateFmt" else dateFmt
                views.setImageViewBitmap(
                    R.id.widget_top_date_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, headerDateText, 9.5f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "bold", 120f, 0.08f)
                )

                if (pinnedExamLabel.isNotBlank()) {
                    views.setViewVisibility(R.id.widget_exam_chip, View.VISIBLE)
                    views.setViewVisibility(R.id.widget_top_spacer, View.GONE)
                    views.setInt(R.id.widget_exam_icon, "setColorFilter", studyColor)
                    views.setImageViewBitmap(
                        R.id.widget_exam_text_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, pinnedExamLabel, 8.8f, studyColor, "bold", 130f, 0.03f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_exam_chip,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "projects", 301)
                    )
                } else {
                    views.setViewVisibility(R.id.widget_exam_chip, View.GONE)
                    views.setViewVisibility(R.id.widget_top_spacer, View.VISIBLE)
                }

                if (!useExpanded) {
                    views.setInt(R.id.widget_btn_quick_focus_icon, "setColorFilter", studyColor)
                    views.setImageViewBitmap(
                        R.id.widget_btn_quick_focus_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus", 9.0f, studyColor, "bold", 54f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_btn_quick_focus,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "focus?duration=25", 302)
                    )

                    views.setInt(R.id.widget_btn_quick_spend_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_btn_quick_spend_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Spend", 9.0f, spendColor, "bold", 54f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_btn_quick_spend,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "spending?action=new", 303)
                    )
                } else {
                    val statusColor = when (weeklyStatusLabel) {
                        "RECOVERY" -> streakColor
                        "ELEVATED" -> studyColor
                        else -> taskColor
                    }
                    views.setImageViewBitmap(
                        R.id.widget_status_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, weeklyStatusLabel, 8.8f, statusColor, "bold", 84f, 0.07f)
                    )
                }

                // 2. Left Hero Card
                val formattedFocus = WidgetCanvasRenderer.formatDurationCompact(studyMinutes)
                when (heroMode) {
                    "study" -> {
                        val ratio = studyMinutes.toFloat() / focusGoalMinutes.toFloat()
                        val pct = min(100, (ratio * 100f).toInt())
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "FOCUS GOAL", 9.0f, studyColor, "bold", 96f, 0.07f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "${WidgetCanvasRenderer.formatDurationCompact(focusGoalMinutes)} cap", 8.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 58f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, studyColor, "$pct%", "GOAL")
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, formattedFocus, 12.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 82f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (pct >= 100) "Goal Hit" else "Tasks: $tasksDone/$tasksTotal", 9.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 82f)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", studyColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextTaskTitle, 9.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 115f)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "focus", 304))
                    }
                    "spending" -> {
                        val ratio = spentTodayNum.toFloat() / dailyBudgetTarget.toFloat()
                        val pct = min(999, (ratio * 100f).toInt())
                        val ringCenterPct = if (pct > 99) "100%+" else "$pct%"
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "DAILY BUDGET", 9.0f, spendColor, "bold", 96f, 0.07f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "of $currencySymbol$dailyBudgetTarget", 8.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 58f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, spendColor, ringCenterPct, "PACE")
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, spentToday, 12.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 82f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, dailyBudgetRemaining, 9.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 82f)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", spendColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus $formattedFocus · $nextTaskTitle", 9.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 115f)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "spending", 304))
                    }
                    else -> {
                        val ratio = if (tasksTotal > 0) tasksDone.toFloat() / tasksTotal.toFloat() else 0f
                        val pct = if (tasksTotal > 0) min(100, (ratio * 100f).toInt()) else 0
                        val remaining = max(0, tasksTotal - tasksDone)
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (useExpanded) "TODAY'S TASKS" else "TASKS", 9.0f, taskColor, "bold", 96f, 0.07f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (tasksTotal == 0) "clear" else "$remaining left", 8.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 52f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, taskColor, "$tasksDone/$tasksTotal", "$pct%")
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (tasksTotal > 0 && remaining == 0) "All Done" else if (useExpanded && remaining > 0) "$remaining Remaining" else "On Track", 11.5f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 82f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$formattedFocus focused", 9.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 82f)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", taskColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextTaskTitle, 9.2f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", 115f)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks", 304))
                    }
                }

                // 3. Top-Right Card: 7-Day Rhythm
                views.setInt(R.id.widget_rhythm_icon, "setColorFilter", streakColor)
                views.setImageViewBitmap(
                    R.id.widget_rhythm_val_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        "$streak ${if (streak == 1) "day" else "days"} streak",
                        12.5f,
                        streakColor,
                        "bold",
                        105f
                    )
                )
                views.setImageViewBitmap(
                    R.id.widget_rhythm_tag_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "7D RHYTHM", 8.0f, streakColor, "bold", 62f, 0.06f)
                )
                views.setImageViewBitmap(
                    R.id.widget_rhythm_bars_img,
                    WidgetCanvasRenderer.renderSevenDayRhythmBitmap(context, streakHistory, dayLabelsCsv, streakColor)
                )
                views.setOnClickPendingIntent(R.id.widget_rhythm_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "home", 305))

                // 4. Bottom-Right Card: Remaining Allowance Spend Pace (or Tasks when Hero = spending)
                if (heroMode == "spending") {
                    val ratio = if (tasksTotal > 0) tasksDone.toFloat() / tasksTotal.toFloat() else 0f
                    views.setImageViewResource(R.id.widget_pace_icon, R.drawable.ic_widget_check)
                    views.setInt(R.id.widget_pace_icon, "setColorFilter", taskColor)
                    views.setImageViewBitmap(
                        R.id.widget_pace_val_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$tasksDone/$tasksTotal", 13.0f, taskColor, "bold", 82f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_tag_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "tasks today", 8.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 78f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_bar_img,
                        WidgetCanvasRenderer.renderPaceBarBitmap(context, ratio, taskColor)
                    )
                    views.setOnClickPendingIntent(R.id.widget_pace_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks", 306))
                } else {
                    val paceRatio = spentTodayNum.toFloat() / dailyBudgetTarget.toFloat()
                    views.setImageViewResource(R.id.widget_pace_icon, R.drawable.ic_widget_wallet)
                    views.setInt(R.id.widget_pace_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_pace_val_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, spentToday, 13.0f, spendColor, "bold", 78f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_tag_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, dailyBudgetRemaining, 8.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 88f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_bar_img,
                        WidgetCanvasRenderer.renderPaceBarBitmap(context, paceRatio, spendColor)
                    )
                    views.setOnClickPendingIntent(R.id.widget_pace_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "spending", 306))
                }

                // 5. Expanded Mode (4x3+): Dual Context Row (Timetable + Live Mess Slot) + 4-Button Action Dock
                if (useExpanded) {
                    views.setInt(R.id.widget_schedule_icon, "setColorFilter", scheduleColor)
                    views.setImageViewBitmap(
                        R.id.widget_schedule_title_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$nextScheduleTime · $nextScheduleTitle", 10.6f, scheduleColor, "bold", 125f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_schedule_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextScheduleMeta, 8.4f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 125f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_schedule_row_card,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "timetable", 307)
                    )

                    val activeMess = WidgetCanvasRenderer.resolveActiveMessWindow(messSlotsJson)
                    val mealShortTitle = when (activeMess.slotKey) {
                        "breakfast" -> "Breakfast · ${activeMess.timeRange}"
                        "lunch" -> "Lunch · ${activeMess.timeRange}"
                        "snacks" -> "Snacks · ${activeMess.timeRange}"
                        "dinner" -> "Dinner · ${activeMess.timeRange}"
                        else -> "Night · ${activeMess.timeRange}"
                    }
                    val mealDishPreview = activeMess.dishes.take(2).joinToString(", ") { it.name }
                    views.setInt(R.id.widget_mess_mini_icon, "setColorFilter", nutritionColor)
                    views.setImageViewBitmap(
                        R.id.widget_mess_mini_title_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, mealShortTitle, 10.2f, nutritionColor, "bold", 125f)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_mess_mini_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, mealDishPreview, 8.4f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 125f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_mess_mini_card,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "nutrition", 312)
                    )

                    // 4-Button Interactive Action Dock
                    views.setInt(R.id.widget_dock_task_icon, "setColorFilter", taskColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_task_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Add Task", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 64f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_task,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks?action=new", 308)
                    )

                    views.setInt(R.id.widget_dock_focus_icon, "setColorFilter", studyColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_focus_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus 25m", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 68f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_focus,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "focus?duration=25", 309)
                    )

                    views.setInt(R.id.widget_dock_spend_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_spend_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Log $currencySymbol Spend", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 72f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_spend,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "spending?action=new", 310)
                    )

                    views.setInt(R.id.widget_dock_luna_icon, "setColorFilter", lunaColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_luna_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Ask Luna", 8.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 64f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_luna,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "ai", 311)
                    )
                }

                views.setOnClickPendingIntent(
                    R.id.widget_root,
                    WidgetCanvasRenderer.createDeepLinkIntent(context, "home", 300)
                )

                appWidgetManager.updateAppWidget(appWidgetId, views)
            } catch (e: Exception) {
                Log.e(TAG, "Exception inside updateAppWidget for $appWidgetId", e)
            }
        }
    }
}
