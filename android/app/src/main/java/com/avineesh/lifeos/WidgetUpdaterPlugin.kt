package com.avineesh.lifeos

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.util.Log
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

@CapacitorPlugin(name = "WidgetUpdater")
class WidgetUpdaterPlugin : Plugin() {

    private val executor = Executors.newSingleThreadExecutor()

    private fun refreshAllWidgetProviders(ctx: Context) {
        val appWidgetManager = AppWidgetManager.getInstance(ctx)

        val bentoProviders = listOf(
            ComponentName(ctx, LifeOSWidgetProvider::class.java),
            ComponentName(ctx, LifeOSLargeWidgetProvider::class.java)
        )
        for (provider in bentoProviders) {
            val ids = appWidgetManager.getAppWidgetIds(provider)
            if (ids != null) {
                for (id in ids) {
                    LifeOSWidgetProvider.updateAppWidget(ctx, appWidgetManager, id)
                }
            }
        }

        val messIds = appWidgetManager.getAppWidgetIds(ComponentName(ctx, LifeOSMessWidgetProvider::class.java))
        if (messIds != null) {
            for (id in messIds) {
                LifeOSMessWidgetProvider.updateMessWidget(ctx, appWidgetManager, id)
            }
        }

        val laundryIds = appWidgetManager.getAppWidgetIds(ComponentName(ctx, LifeOSLaundryWidgetProvider::class.java))
        if (laundryIds != null) {
            for (id in laundryIds) {
                LifeOSLaundryWidgetProvider.updateLaundryWidget(ctx, appWidgetManager, id)
            }
        }

        val stripIds = appWidgetManager.getAppWidgetIds(ComponentName(ctx, LifeOSStripWidgetProvider::class.java))
        if (stripIds != null) {
            for (id in stripIds) {
                LifeOSStripWidgetProvider.updateStripWidget(ctx, appWidgetManager, id)
            }
        }
    }

    @PluginMethod
    fun requestRefresh(call: PluginCall) {
        call.resolve()

        executor.execute {
            try {
                val ctx = context ?: return@execute
                refreshAllWidgetProviders(ctx)
            } catch (e: Exception) {
                Log.e("WidgetUpdaterPlugin", "Background widget refresh error", e)
            }
        }
    }

    @PluginMethod
    fun updateSnapshot(call: PluginCall) {
        val streak = call.getInt("streak", 0) ?: 0
        val streakHistory = call.getString("streakHistory", "0000000") ?: "0000000"
        val dayLabelsCsv = call.getString("dayLabelsCsv", "M,T,W,T,F,S,S") ?: "M,T,W,T,F,S,S"
        val tasksDone = call.getInt("tasksDone", 0) ?: 0
        val tasksTotal = call.getInt("tasksTotal", 0) ?: 0
        val nextTaskTitle = call.getString("nextTaskTitle", "") ?: ""
        val secondTaskTitle = call.getString("secondTaskTitle", "") ?: ""
        val studyMinutes = call.getInt("studyMinutes", 0) ?: 0
        val focusGoalMinutes = call.getInt("focusGoalMinutes", 120) ?: 120
        val nextScheduleTime = call.getString("nextScheduleTime", "") ?: ""
        val nextScheduleTitle = call.getString("nextScheduleTitle", "") ?: ""
        val nextScheduleMeta = call.getString("nextScheduleMeta", "") ?: ""
        val spentToday = call.getString("spentToday", "") ?: ""
        val spentTodayNum = call.getInt("spentTodayNum", 0) ?: 0
        val dailyBudgetTarget = call.getInt("dailyBudgetTarget", 333) ?: 333
        val dailyBudgetRemaining = call.getString("dailyBudgetRemaining", "On pace") ?: "On pace"
        val currencySymbol = call.getString("currencySymbol", "₹") ?: "₹"
        val pinnedExamLabel = call.getString("pinnedExamLabel", "") ?: ""
        val weeklyStatusLabel = call.getString("weeklyStatusLabel", "BALANCED") ?: "BALANCED"
        val messPreference = call.getString("messPreference", "nonveg") ?: "nonveg"
        val messTodaySlotsJson = call.getString("messTodaySlotsJson", "") ?: ""
        val nutritionFuelJson = call.getString("nutritionFuelJson", "") ?: ""
        val laundryStateJson = call.getString("laundryStateJson", "") ?: ""
        val interfaceColors = call.getString("interfaceColors", "") ?: ""

        call.resolve()

        executor.execute {
            try {
                val ctx = context ?: return@execute
                val prefs = ctx.getSharedPreferences(WidgetCanvasRenderer.PREFS_NAME, Context.MODE_PRIVATE)

                val isoDate = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US).apply {
                    timeZone = TimeZone.getTimeZone("UTC")
                }.format(Date())

                prefs.edit()
                    .putString("widget_streak_count", streak.toString())
                    .putString("widget_streak_history", streakHistory)
                    .putString("widget_day_labels_csv", dayLabelsCsv)
                    .putString("widget_tasks_done", tasksDone.toString())
                    .putString("widget_tasks_total", tasksTotal.toString())
                    .putString("widget_next_task_title", nextTaskTitle)
                    .putString("widget_second_task_title", secondTaskTitle)
                    .putString("widget_study_minutes_today", studyMinutes.toString())
                    .putString("widget_focus_goal_minutes", focusGoalMinutes.toString())
                    .putString("widget_next_schedule_time", nextScheduleTime)
                    .putString("widget_next_schedule_title", nextScheduleTitle)
                    .putString("widget_next_schedule_meta", nextScheduleMeta)
                    .putString("widget_spent_today", spentToday)
                    .putString("widget_spent_today_num", spentTodayNum.toString())
                    .putString("widget_daily_budget_target", dailyBudgetTarget.toString())
                    .putString("widget_daily_budget_remaining", dailyBudgetRemaining)
                    .putString("widget_currency_symbol", currencySymbol)
                    .putString("widget_pinned_exam_label", pinnedExamLabel)
                    .putString("widget_weekly_status_label", weeklyStatusLabel)
                    .putString("widget_mess_preference", messPreference)
                    .putString("widget_mess_today_slots_json", messTodaySlotsJson)
                    .putString("widget_nutrition_fuel_json", nutritionFuelJson)
                    .putString("widget_laundry_state_json", laundryStateJson)
                    .putString("widget_interface_colors", interfaceColors)
                    .putString("widget_last_updated", isoDate)
                    .apply()

                refreshAllWidgetProviders(ctx)
            } catch (e: Exception) {
                Log.e("WidgetUpdaterPlugin", "Background snapshot update error", e)
            }
        }
    }

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        try {
            executor.shutdown()
        } catch (e: Exception) {
            Log.w("WidgetUpdaterPlugin", "Executor shutdown error", e)
        }
    }
}
