package com.avineesh.lifeos

import android.app.Activity
import android.appwidget.AppWidgetManager
import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.util.Log
import android.widget.Button
import android.widget.LinearLayout
import android.widget.RadioButton
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

class WidgetConfigActivity : AppCompatActivity() {

    private var appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID
    private var selectedMode = "tasks"

    private lateinit var radioTasks: RadioButton
    private lateinit var radioStudy: RadioButton
    private lateinit var radioSpending: RadioButton

    private lateinit var cardTasks: LinearLayout
    private lateinit var cardStudy: LinearLayout
    private lateinit var cardSpending: LinearLayout

    private lateinit var tvCounter: TextView
    private lateinit var btnSave: Button
    private lateinit var btnCancel: Button

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setResult(Activity.RESULT_CANCELED)

        appWidgetId = intent?.extras?.getInt(
            AppWidgetManager.EXTRA_APPWIDGET_ID,
            AppWidgetManager.INVALID_APPWIDGET_ID
        ) ?: AppWidgetManager.INVALID_APPWIDGET_ID

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            Log.e(TAG, "Invalid appWidgetId received, finishing activity")
            finish()
            return
        }

        setContentView(R.layout.activity_widget_config)

        radioTasks = findViewById(R.id.config_radio_tasks)
        radioStudy = findViewById(R.id.config_radio_study)
        radioSpending = findViewById(R.id.config_radio_spending)

        cardTasks = findViewById(R.id.preset_tasks)
        cardStudy = findViewById(R.id.preset_study)
        cardSpending = findViewById(R.id.preset_spending)

        tvCounter = findViewById(R.id.config_counter)
        btnSave = findViewById(R.id.config_btn_save)
        btnCancel = findViewById(R.id.config_btn_cancel)

        loadExistingConfig()
        applySelectionUi()

        cardTasks.setOnClickListener {
            selectedMode = "tasks"
            applySelectionUi()
        }
        cardStudy.setOnClickListener {
            selectedMode = "study"
            applySelectionUi()
        }
        cardSpending.setOnClickListener {
            selectedMode = "spending"
            applySelectionUi()
        }

        btnCancel.setOnClickListener { finish() }
        btnSave.setOnClickListener { saveConfigAndFinish() }
    }

    private fun loadExistingConfig() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString("widget_hero_mode_$appWidgetId", null)
        selectedMode = when (saved) {
            "study", "spending", "tasks" -> saved
            else -> "tasks"
        }
    }

    private fun applySelectionUi() {
        radioTasks.isChecked = selectedMode == "tasks"
        radioStudy.isChecked = selectedMode == "study"
        radioSpending.isChecked = selectedMode == "spending"

        when (selectedMode) {
            "study" -> {
                tvCounter.text = "Hero Ring: Focus & Exam Prep"
                tvCounter.setTextColor(0xFFFACC15.toInt())
            }
            "spending" -> {
                tvCounter.text = "Hero Ring: Daily Spend & Budget Pace"
                tvCounter.setTextColor(0xFF38BDF8.toInt())
            }
            else -> {
                tvCounter.text = "Hero Ring: Tasks Completion (Default)"
                tvCounter.setTextColor(0xFF60A5FA.toInt())
            }
        }
    }

    private fun saveConfigAndFinish() {
        val prefs = getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val legacyCsv = when (selectedMode) {
            "study" -> "study,streak,spending"
            "spending" -> "spending,streak,tasks"
            else -> "tasks,streak,spending"
        }
        prefs.edit()
            .putString("widget_hero_mode_$appWidgetId", selectedMode)
            .putString("widget_config_$appWidgetId", legacyCsv)
            .apply()

        Log.d(TAG, "Saved hero ring mode for widget $appWidgetId: $selectedMode")

        val appWidgetManager = AppWidgetManager.getInstance(this)
        LifeOSWidgetProvider.updateAppWidget(this, appWidgetManager, appWidgetId)

        val resultValue = Intent().apply {
            putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId)
        }
        setResult(Activity.RESULT_OK, resultValue)
        finish()
    }

    companion object {
        private const val TAG = "WidgetConfigActivity"
        private const val PREFS_NAME = "CapacitorStorage"
    }
}
