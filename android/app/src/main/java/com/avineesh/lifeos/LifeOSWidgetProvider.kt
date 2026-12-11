package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Bundle
import android.util.Log
import android.view.View
import android.widget.RemoteViews
import org.json.JSONObject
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
                val bounds = WidgetCanvasRenderer.resolveWidgetBoundsDp(
                    appWidgetManager,
                    appWidgetId,
                    defaultWidthDp = 336f,
                    defaultHeightDp = if (isLargeProvider) 225f else 150f
                )
                val useTall = bounds.heightDp >= 275f
                val useExpanded = useTall || isLargeProvider || bounds.heightDp >= 185f
                val widthScale = max(0.88f, bounds.widthDp / 336f)

                val layoutId = when {
                    useTall -> R.layout.widget_layout_tall
                    useExpanded -> R.layout.widget_layout_expanded
                    else -> R.layout.widget_layout
                }
                val views = RemoteViews(context.packageName, layoutId)

                val streak = WidgetCanvasRenderer.readIntPref(prefs, "widget_streak_count", 0)
                val streakHistory = WidgetCanvasRenderer.readStringPref(prefs, "widget_streak_history", "0000000")
                val dayLabelsCsv = WidgetCanvasRenderer.readStringPref(prefs, "widget_day_labels_csv", "M,T,W,T,F,S,S")
                val tasksDone = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_done", 0)
                val tasksTotal = WidgetCanvasRenderer.readIntPref(prefs, "widget_tasks_total", 0)
                val nextTaskTitle = WidgetCanvasRenderer.readStringPref(prefs, "widget_next_task_title", "Add a focus task")
                val secondTaskTitle = WidgetCanvasRenderer.readStringPref(prefs, "widget_second_task_title", "")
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
                val laundryJson = WidgetCanvasRenderer.readStringPref(prefs, "widget_laundry_state_json", "")
                val colors = WidgetCanvasRenderer.resolveInterfaceColors(prefs)

                val taskColor = colors["tasks"] ?: 0xFF60A5FA.toInt()
                val studyColor = colors["study"] ?: 0xFFFACC15.toInt()
                val streakColor = colors["streak"] ?: 0xFFFFA94D.toInt()
                val spendColor = colors["spending"] ?: 0xFF38BDF8.toInt()
                val scheduleColor = colors["schedule"] ?: 0xFFA78BFA.toInt()
                val nutritionColor = colors["nutrition"] ?: 0xFF4ADE80.toInt()
                val laundryColor = colors["laundry"] ?: 0xFF7DD3FC.toInt()
                val lunaColor = colors["luna"] ?: 0xFFC084FC.toInt()

                val configuredMode = WidgetCanvasRenderer.readStringPref(prefs, "widget_hero_mode_$appWidgetId", "")
                val legacyStats = WidgetCanvasRenderer.readStringPref(prefs, "widget_config_$appWidgetId", "")
                val heroMode = when {
                    configuredMode in listOf("tasks", "study", "spending") -> configuredMode
                    legacyStats.startsWith("study") -> "study"
                    legacyStats.startsWith("spending") -> "spending"
                    else -> "tasks"
                }

                // 1. Header Bar (Crisp 11sp–11.5sp Google Sans Flex)
                val dateFmt = SimpleDateFormat("EEE dd MMM", Locale.US).format(Date()).uppercase(Locale.US)
                val headerDateText = if (useExpanded) "LIFEOS · $dateFmt" else dateFmt
                views.setImageViewBitmap(
                    R.id.widget_top_date_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, headerDateText, 11.2f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "bold", 132f * widthScale, 0.05f)
                )

                if (pinnedExamLabel.isNotBlank()) {
                    views.setViewVisibility(R.id.widget_exam_chip, View.VISIBLE)
                    views.setViewVisibility(R.id.widget_top_spacer, View.GONE)
                    views.setInt(R.id.widget_exam_icon, "setColorFilter", studyColor)
                    val examDisplay = if (!useExpanded && pinnedExamLabel.length > 14) {
                        pinnedExamLabel.substringBeforeLast(" · ").take(14)
                    } else {
                        pinnedExamLabel
                    }
                    views.setImageViewBitmap(
                        R.id.widget_exam_text_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, examDisplay, 10.6f, studyColor, "bold", 125f * widthScale, 0.02f)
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
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus", 11.0f, studyColor, "bold", 56f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_btn_quick_focus,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "focus?duration=25", 302)
                    )

                    views.setInt(R.id.widget_btn_quick_spend_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_btn_quick_spend_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Spend", 11.0f, spendColor, "bold", 56f)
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
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, weeklyStatusLabel, 10.6f, statusColor, "bold", 90f, 0.06f)
                    )
                }

                // 2. Left Hero Bento Card (58–60dp Ring + 14.5sp Headline + 11.5sp Pills)
                val ringDp = if (useTall) 60f else 58f
                val heroHeadlineW = 84f * widthScale
                val taskPillW = 122f * widthScale
                val formattedFocus = WidgetCanvasRenderer.formatDurationCompact(studyMinutes)
                val activeDotColor: Int
                when (heroMode) {
                    "study" -> {
                        activeDotColor = studyColor
                        val ratio = studyMinutes.toFloat() / focusGoalMinutes.toFloat()
                        val pct = min(100, (ratio * 100f).toInt())
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "FOCUS", 11.0f, studyColor, "bold", 82f, 0.06f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "${WidgetCanvasRenderer.formatDurationCompact(focusGoalMinutes)} cap", 10.6f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 64f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, studyColor, "$pct%", "GOAL", ringDp)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, formattedFocus, 14.5f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", heroHeadlineW)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (pct >= 100) "Goal Hit" else "Tasks: $tasksDone/$tasksTotal", 11.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", heroHeadlineW)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", studyColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextTaskTitle, 11.4f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", taskPillW)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "focus", 304))
                    }
                    "spending" -> {
                        activeDotColor = spendColor
                        val ratio = spentTodayNum.toFloat() / dailyBudgetTarget.toFloat()
                        val pct = min(999, (ratio * 100f).toInt())
                        val ringCenterPct = if (pct > 99) "100%+" else "$pct%"
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "BUDGET", 11.0f, spendColor, "bold", 82f, 0.06f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "of $currencySymbol$dailyBudgetTarget", 10.6f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 64f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, spendColor, ringCenterPct, "PACE", ringDp)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, spentToday, 14.5f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", heroHeadlineW)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, dailyBudgetRemaining, 11.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", heroHeadlineW)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", spendColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus $formattedFocus · $nextTaskTitle", 11.4f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", taskPillW)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "spending", 304))
                    }
                    else -> {
                        activeDotColor = taskColor
                        val ratio = if (tasksTotal > 0) tasksDone.toFloat() / tasksTotal.toFloat() else 0f
                        val pct = if (tasksTotal > 0) min(100, (ratio * 100f).toInt()) else 0
                        val remaining = max(0, tasksTotal - tasksDone)
                        views.setImageViewBitmap(
                            R.id.widget_hero_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "TASKS", 11.0f, taskColor, "bold", 82f, 0.06f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_right_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (tasksTotal == 0) "clear" else "$remaining left", 10.6f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 58f)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_ring_img,
                            WidgetCanvasRenderer.renderRingBitmap(context, ratio, taskColor, "$tasksDone/$tasksTotal", "$pct%", ringDp)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_headline_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (tasksTotal > 0 && remaining == 0) "All Done" else if (useExpanded && remaining > 0) "$remaining Left" else "On Track", 14.5f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", heroHeadlineW)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_hero_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$formattedFocus focus", 11.0f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", heroHeadlineW)
                        )
                        views.setInt(R.id.widget_hero_task_dot, "setColorFilter", taskColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextTaskTitle, 11.4f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "semibold", taskPillW)
                        )
                        views.setOnClickPendingIntent(R.id.widget_hero_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks", 304))
                    }
                }

                // Tall Mode Only: 2nd Upcoming Task Pill inside Hero Card
                if (useTall) {
                    if (secondTaskTitle.isNotBlank()) {
                        views.setViewVisibility(R.id.widget_hero_second_task_pill, View.VISIBLE)
                        views.setInt(R.id.widget_hero_second_task_dot, "setColorFilter", activeDotColor)
                        views.setImageViewBitmap(
                            R.id.widget_hero_second_task_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, secondTaskTitle, 11.4f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", taskPillW)
                        )
                    } else {
                        views.setViewVisibility(R.id.widget_hero_second_task_pill, View.GONE)
                    }
                }

                // 3. Top-Right Card: 7-Day Rhythm Streak (Pure Track + Crisp Unstretched Letters)
                views.setInt(R.id.widget_rhythm_icon, "setColorFilter", streakColor)
                views.setImageViewBitmap(
                    R.id.widget_rhythm_val_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(
                        context,
                        "$streak ${if (streak == 1) "day" else "d"} Streak",
                        14.5f,
                        streakColor,
                        "bold",
                        108f * widthScale
                    )
                )
                views.setImageViewBitmap(
                    R.id.widget_rhythm_tag_img,
                    WidgetCanvasRenderer.renderGoogleSansBitmap(context, "7D", 10.0f, streakColor, "bold", 34f, 0.05f)
                )
                views.setImageViewBitmap(
                    R.id.widget_rhythm_bars_img,
                    WidgetCanvasRenderer.renderSevenDayRhythmBarsBitmap(context, streakHistory, streakColor, 150f * widthScale, 6f)
                )
                val dayLetters = dayLabelsCsv.split(",").map { it.trim().ifEmpty { "·" } }
                val dayViewIds = listOf(
                    R.id.widget_rhythm_day_0,
                    R.id.widget_rhythm_day_1,
                    R.id.widget_rhythm_day_2,
                    R.id.widget_rhythm_day_3,
                    R.id.widget_rhythm_day_4,
                    R.id.widget_rhythm_day_5,
                    R.id.widget_rhythm_day_6
                )
                for (i in dayViewIds.indices) {
                    val ch = dayLetters.getOrElse(i) { listOf("M", "T", "W", "T", "F", "S", "S")[i] }
                    views.setImageViewBitmap(
                        dayViewIds[i],
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, ch, 9.5f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 20f)
                    )
                }
                views.setOnClickPendingIntent(R.id.widget_rhythm_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "home", 305))

                // 4. Bottom-Right Card: Daily Spend Pacing
                if (heroMode == "spending") {
                    val ratio = if (tasksTotal > 0) tasksDone.toFloat() / tasksTotal.toFloat() else 0f
                    views.setImageViewResource(R.id.widget_pace_icon, R.drawable.ic_widget_check)
                    views.setInt(R.id.widget_pace_icon, "setColorFilter", taskColor)
                    views.setImageViewBitmap(
                        R.id.widget_pace_val_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$tasksDone/$tasksTotal", 15.0f, taskColor, "bold", 78f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_tag_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "tasks today", 10.6f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 78f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_bar_img,
                        WidgetCanvasRenderer.renderPaceBarBitmap(context, ratio, taskColor, 150f * widthScale, 7f)
                    )
                    views.setOnClickPendingIntent(R.id.widget_pace_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks", 306))
                } else {
                    val paceRatio = spentTodayNum.toFloat() / dailyBudgetTarget.toFloat()
                    views.setImageViewResource(R.id.widget_pace_icon, R.drawable.ic_widget_wallet)
                    views.setInt(R.id.widget_pace_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_pace_val_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, spentToday, 15.0f, spendColor, "bold", 76f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_tag_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, dailyBudgetRemaining, 10.6f, WidgetCanvasRenderer.COLOR_TEXT_SUBTLE, "semibold", 78f * widthScale)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_pace_bar_img,
                        WidgetCanvasRenderer.renderPaceBarBitmap(context, paceRatio, spendColor, 150f * widthScale, 7f)
                    )
                    views.setOnClickPendingIntent(R.id.widget_pace_card, WidgetCanvasRenderer.createDeepLinkIntent(context, "spending", 306))
                }

                // 5. Expanded & Tall Modes (4x3 & 4x4+): Dual Context Row + 4-Button Dock
                if (useExpanded) {
                    val ctxTextW = 110f * widthScale
                    views.setInt(R.id.widget_schedule_icon, "setColorFilter", scheduleColor)
                    views.setImageViewBitmap(
                        R.id.widget_schedule_title_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "$nextScheduleTime · $nextScheduleTitle", 12.2f, scheduleColor, "bold", ctxTextW)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_schedule_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, nextScheduleMeta, 10.6f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", ctxTextW)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_schedule_row_card,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "timetable", 307)
                    )

                    val activeMess = WidgetCanvasRenderer.resolveActiveMessWindow(messSlotsJson)
                    val mealShortTitle = when (activeMess.slotKey) {
                        "breakfast" -> "Breakfast · 7:30+"
                        "lunch" -> "Lunch · 12:15+"
                        "snacks" -> "Snacks · 4:15+"
                        "dinner" -> "Dinner · 7:15+"
                        else -> "Night Canteen"
                    }
                    val mealDishPreview = activeMess.dishes.take(2).joinToString(", ") { it.name }
                    views.setInt(R.id.widget_mess_mini_icon, "setColorFilter", nutritionColor)
                    views.setImageViewBitmap(
                        R.id.widget_mess_mini_title_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, mealShortTitle, 12.2f, nutritionColor, "bold", ctxTextW)
                    )
                    views.setImageViewBitmap(
                        R.id.widget_mess_mini_sub_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, mealDishPreview, 10.6f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", ctxTextW)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_mess_mini_card,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "nutrition", 312)
                    )

                    if (useTall) {
                        var lStatus = "clean"
                        var lCount = 0
                        var lTag = "All clean"
                        if (laundryJson.isNotBlank()) {
                            try {
                                val obj = JSONObject(laundryJson)
                                lStatus = obj.optString("status", "clean")
                                lCount = obj.optInt("activeCount", 0)
                                lTag = obj.optString("returnTag", "All clean")
                            } catch (_: Exception) {
                            }
                        }
                        views.setInt(R.id.widget_tall_laundry_icon, "setColorFilter", laundryColor)
                        val lTitle = if (lStatus == "clean" || lCount <= 0) "Laundry · All Clean" else "Laundry · $lCount Clothes Out"
                        views.setImageViewBitmap(
                            R.id.widget_tall_laundry_title_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, lTitle, 12.4f, laundryColor, "bold", 190f * widthScale)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_tall_laundry_sub_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, lTag, 10.8f, WidgetCanvasRenderer.COLOR_TEXT_MUTED, "medium", 190f * widthScale)
                        )
                        views.setImageViewBitmap(
                            R.id.widget_tall_laundry_tag_img,
                            WidgetCanvasRenderer.renderGoogleSansBitmap(context, if (lCount > 0) "DHOBI" else "READY", 10.4f, laundryColor, "bold", 54f, 0.06f)
                        )
                        views.setOnClickPendingIntent(
                            R.id.widget_tall_laundry_card,
                            WidgetCanvasRenderer.createDeepLinkIntent(context, "laundry", 313)
                        )
                    }

                    // 4-Button Interactive Action Dock
                    views.setInt(R.id.widget_dock_task_icon, "setColorFilter", taskColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_task_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Add Task", 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 68f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_task,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "tasks?action=new", 308)
                    )

                    views.setInt(R.id.widget_dock_focus_icon, "setColorFilter", studyColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_focus_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Focus 25m", 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 70f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_focus,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "focus?duration=25", 309)
                    )

                    views.setInt(R.id.widget_dock_spend_icon, "setColorFilter", spendColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_spend_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Log $currencySymbol", 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 68f)
                    )
                    views.setOnClickPendingIntent(
                        R.id.widget_dock_spend,
                        WidgetCanvasRenderer.createDeepLinkIntent(context, "spending?action=new", 310)
                    )

                    views.setInt(R.id.widget_dock_luna_icon, "setColorFilter", lunaColor)
                    views.setImageViewBitmap(
                        R.id.widget_dock_luna_img,
                        WidgetCanvasRenderer.renderGoogleSansBitmap(context, "Ask Luna", 10.8f, WidgetCanvasRenderer.COLOR_TEXT_PRIMARY, "bold", 68f)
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
