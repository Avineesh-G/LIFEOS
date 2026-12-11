package com.avineesh.lifeos

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.os.Build
import android.text.TextPaint
import android.text.TextUtils
import android.util.Log
import android.util.TypedValue
import org.json.JSONObject
import java.util.Calendar
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min

/**
 * Shared borderless Obsidian Liquid Glass graphics, Google Sans Flex Canvas renderer,
 * Interface Color resolver, and time-window Mess/Laundry evaluator across all LifeOS widgets.
 */
object WidgetCanvasRenderer {

    private const val TAG = "WidgetCanvasRenderer"
    const val PREFS_NAME = "CapacitorStorage"

    const val COLOR_TEXT_PRIMARY = 0xFFFFFFFF.toInt()
    const val COLOR_TEXT_MUTED = 0x9CEBEBF5.toInt()
    const val COLOR_TEXT_SUBTLE = 0x78EBEBF5.toInt()
    const val COLOR_TRACK_DARK = 0xFF232633.toInt()

    @Volatile
    private var cachedBoldTypeface: Typeface? = null
    @Volatile
    private var cachedSemiBoldTypeface: Typeface? = null
    @Volatile
    private var cachedMediumTypeface: Typeface? = null

    data class MessDish(val name: String, val calories: Int, val protein: Int, val isSpecial: Boolean)

    data class ActiveMessWindow(
        val slotKey: String,
        val headerTitle: String,
        val timeRange: String,
        val dishes: List<MessDish>
    )

    data class LaundryTimeWindow(
        val headerTitle: String,
        val windowBadge: String
    )

    fun getFont(context: Context, weight: String): Typeface {
        return try {
            when (weight) {
                "bold" -> cachedBoldTypeface ?: Typeface.createFromAsset(
                    context.assets,
                    "fonts/GoogleSansFlex-Bold.ttf"
                ).also { cachedBoldTypeface = it }
                "semibold" -> cachedSemiBoldTypeface ?: Typeface.createFromAsset(
                    context.assets,
                    "fonts/GoogleSansFlex-SemiBold.ttf"
                ).also { cachedSemiBoldTypeface = it }
                else -> cachedMediumTypeface ?: Typeface.createFromAsset(
                    context.assets,
                    "fonts/GoogleSansFlex-Medium.ttf"
                ).also { cachedMediumTypeface = it }
            }
        } catch (e: Exception) {
            Log.w(TAG, "Fallback font used for $weight", e)
            Typeface.SANS_SERIF
        }
    }

    fun dp(context: Context, value: Float): Float =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value, context.resources.displayMetrics)

    fun sp(context: Context, value: Float): Float =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, context.resources.displayMetrics)

    private fun parseHexColor(raw: String?, fallback: Int): Int {
        if (raw.isNullOrBlank()) return fallback
        return try {
            Color.parseColor(raw.trim())
        } catch (_: Exception) {
            fallback
        }
    }

    fun resolveInterfaceColors(prefs: SharedPreferences): Map<String, Int> {
        val defaults = mapOf(
            "streak" to 0xFFFFA94D.toInt(),
            "tasks" to 0xFF60A5FA.toInt(),
            "study" to 0xFFFACC15.toInt(),
            "schedule" to 0xFFA78BFA.toInt(),
            "spending" to 0xFF38BDF8.toInt(),
            "nutrition" to 0xFF4ADE80.toInt(),
            "laundry" to 0xFF7DD3FC.toInt(),
            "projects" to 0xFF2DD4BF.toInt(),
            "luna" to 0xFFC084FC.toInt()
        )
        val jsonStr = readStringPref(prefs, "widget_interface_colors", "")
        if (jsonStr.isBlank()) return defaults
        return try {
            val obj = JSONObject(jsonStr)
            defaults.mapValues { (k, def) -> parseHexColor(obj.optString(k), def) }
        } catch (_: Exception) {
            defaults
        }
    }

    fun formatDurationCompact(minutes: Int): String {
        return if (minutes >= 60) {
            val h = minutes / 60
            val m = minutes % 60
            if (m > 0) "${h}h ${m}m" else "${h}h"
        } else {
            "${max(0, minutes)}m"
        }
    }

    /**
     * Resolves ONLY the currently relevant mess meal window from device wall-clock time.
     */
    fun resolveActiveMessWindow(slotsJson: String, calendar: Calendar = Calendar.getInstance()): ActiveMessWindow {
        val minuteOfDay = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
        val (slotKey, headerTitle, fallbackTime) = when {
            minuteOfDay in (5 * 60) until (10 * 60 + 30) ->
                Triple("breakfast", "MORNING MESS · BREAKFAST", "7:30–9:45 AM")
            minuteOfDay in (10 * 60 + 30) until (15 * 60 + 15) ->
                Triple("lunch", "AFTERNOON MESS · LUNCH", "12:15–2:45 PM")
            minuteOfDay in (15 * 60 + 15) until (18 * 60 + 30) ->
                Triple("snacks", "EVENING MESS · SNACKS", "4:15–6:15 PM")
            minuteOfDay in (18 * 60 + 30) until (22 * 60) ->
                Triple("dinner", "NIGHT MESS · DINNER", "7:15–9:30 PM")
            else ->
                Triple("nightCanteen", "LATE NIGHT CANTEEN", "10:30 PM–12:30 AM")
        }

        val parsedDishes = mutableListOf<MessDish>()
        var timeRange = fallbackTime
        if (slotsJson.isNotBlank()) {
            try {
                val root = JSONObject(slotsJson)
                val slotObj = root.optJSONObject(slotKey)
                if (slotObj != null) {
                    val tStr = slotObj.optString("t")
                    if (tStr.isNotBlank()) timeRange = tStr
                    val arr = slotObj.optJSONArray("items")
                    if (arr != null) {
                        for (i in 0 until min(3, arr.length())) {
                            val item = arr.optJSONObject(i) ?: continue
                            parsedDishes.add(
                                MessDish(
                                    name = item.optString("n", "Mess Special"),
                                    calories = item.optInt("c", 0),
                                    protein = item.optInt("p", 0),
                                    isSpecial = item.optBoolean("s", false)
                                )
                            )
                        }
                    }
                }
            } catch (_: Exception) {
                // Use fallback below
            }
        }

        if (parsedDishes.isEmpty()) {
            parsedDishes.add(MessDish("Open Nutrition for Mess Menu", 0, 0, true))
        }

        return ActiveMessWindow(slotKey, headerTitle, timeRange, parsedDishes)
    }

    /**
     * Resolves active time-window header for Laundry checks matching 11:30 AM and 5:30 PM reminders.
     */
    fun resolveLaundryTimeWindow(
        status: String,
        calendar: Calendar = Calendar.getInstance()
    ): LaundryTimeWindow {
        val minuteOfDay = calendar.get(Calendar.HOUR_OF_DAY) * 60 + calendar.get(Calendar.MINUTE)
        if (status == "clean") {
            return when {
                minuteOfDay < 12 * 60 + 30 -> LaundryTimeWindow("MORNING DROP WINDOW", "DROP BEFORE 12 PM")
                minuteOfDay < 18 * 60 + 30 -> LaundryTimeWindow("EVENING LAUNDRY DESK", "5:30 PM WINDOW")
                else -> LaundryTimeWindow("WARDROBE READY", "NEXT DROP 8:00 AM")
            }
        }
        return when {
            minuteOfDay < 12 * 60 + 30 -> LaundryTimeWindow("MORNING PICKUP CHECK", "11:30 AM WINDOW")
            minuteOfDay < 18 * 60 + 30 -> LaundryTimeWindow("EVENING PICKUP CHECK", "5:30 PM WINDOW")
            else -> LaundryTimeWindow("AT DHOBI · OVERNIGHT", "NEXT CHECK 11:30 AM")
        }
    }

    fun renderGoogleSansBitmap(
        context: Context,
        text: String,
        textSizeSp: Float,
        color: Int,
        weight: String,
        maxWidthDp: Float,
        letterSpacingEm: Float = 0f
    ): Bitmap {
        val textPx = sp(context, textSizeSp)
        val maxWidthPx = dp(context, maxWidthDp).toInt().coerceIn(24, 540)

        val paint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
            typeface = getFont(context, weight)
            textSize = textPx
            this.color = color
            if (letterSpacingEm != 0f) {
                letterSpacing = letterSpacingEm
            }
        }

        val ellipsized = TextUtils.ellipsize(text, paint, maxWidthPx.toFloat(), TextUtils.TruncateAt.END).toString()
        val measuredW = ceil(paint.measureText(ellipsized).toDouble()).toInt().coerceIn(2, maxWidthPx)
        val fm = paint.fontMetrics
        val heightPx = ceil((fm.descent - fm.ascent).toDouble()).toInt().coerceIn(4, 130)

        val bitmap = Bitmap.createBitmap(measuredW, heightPx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        canvas.drawText(ellipsized, 0f, -fm.ascent, paint)
        return bitmap
    }

    fun renderRingBitmap(
        context: Context,
        ratio: Float,
        accentColor: Int,
        centerPrimary: String,
        centerSub: String
    ): Bitmap {
        val sizePx = dp(context, 52f).toInt().coerceIn(104, 180)
        val bitmap = Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val strokePx = sizePx * 0.082f
        val inset = strokePx * 0.65f
        val rect = RectF(inset, inset, sizePx - inset, sizePx - inset)

        val trackPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            style = Paint.Style.STROKE
            strokeWidth = strokePx
            color = COLOR_TRACK_DARK
            strokeCap = Paint.Cap.ROUND
        }
        canvas.drawOval(rect, trackPaint)

        val clampedRatio = ratio.coerceIn(0f, 1f)
        if (clampedRatio > 0f) {
            val arcPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                style = Paint.Style.STROKE
                strokeWidth = strokePx
                color = accentColor
                strokeCap = Paint.Cap.ROUND
            }
            canvas.drawArc(rect, -90f, clampedRatio * 360f, false, arcPaint)
        }

        // Strict inner chord clear-width fit so text never touches or clashes with the ring stroke
        val safeInnerChord = (sizePx - 2f * inset - strokePx) * 0.78f
        val primarySizeSp = if (centerPrimary.length >= 5) 9.5f else if (centerPrimary.length >= 4) 11.2f else 12.6f
        val primaryPaint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
            typeface = getFont(context, "bold")
            textSize = sp(context, primarySizeSp)
            color = COLOR_TEXT_PRIMARY
            textAlign = Paint.Align.CENTER
        }
        while (primaryPaint.measureText(centerPrimary) > safeInnerChord && primaryPaint.textSize > sp(context, 7.5f)) {
            primaryPaint.textSize -= 1f
        }

        val subPaint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
            typeface = getFont(context, "semibold")
            textSize = sp(context, 6.8f)
            color = accentColor
            textAlign = Paint.Align.CENTER
        }
        while (subPaint.measureText(centerSub) > safeInnerChord * 0.85f && subPaint.textSize > sp(context, 5.5f)) {
            subPaint.textSize -= 0.75f
        }

        val cx = sizePx / 2f
        val centerY = sizePx / 2f
        canvas.drawText(centerPrimary, cx, centerY + primaryPaint.textSize * 0.12f, primaryPaint)
        canvas.drawText(centerSub, cx, centerY + primaryPaint.textSize * 0.12f + subPaint.textSize * 1.15f, subPaint)

        return bitmap
    }

    fun renderSevenDayRhythmBitmap(
        context: Context,
        historyBits: String,
        dayLabelsCsv: String,
        accentColor: Int
    ): Bitmap {
        val wPx = dp(context, 168f).toInt().coerceIn(220, 460)
        val hPx = dp(context, 18f).toInt().coerceIn(28, 64)
        val bitmap = Bitmap.createBitmap(wPx, hPx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val labels = dayLabelsCsv.split(",").map { it.trim().ifEmpty { "·" } }
        val cols = 7
        val gap = wPx * 0.025f
        val cellW = (wPx - gap * (cols - 1)) / cols
        val pillH = hPx * 0.28f
        val radius = pillH / 2f

        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
            typeface = getFont(context, "semibold")
            textSize = sp(context, 7.2f)
            color = COLOR_TEXT_SUBTLE
            textAlign = Paint.Align.CENTER
        }

        for (i in 0 until cols) {
            val left = i * (cellW + gap)
            val right = left + cellW
            val active = i < historyBits.length && historyBits[i] == '1'
            paint.color = if (active) accentColor else COLOR_TRACK_DARK
            canvas.drawRoundRect(RectF(left, 0f, right, pillH), radius, radius, paint)

            val ch = labels.getOrElse(i) { listOf("M", "T", "W", "T", "F", "S", "S")[i] }
            canvas.drawText(ch, left + cellW / 2f, hPx * 0.90f, textPaint)
        }

        return bitmap
    }

    fun renderPaceBarBitmap(
        context: Context,
        ratio: Float,
        accentColor: Int,
        widthDp: Float = 168f,
        heightDp: Float = 6f
    ): Bitmap {
        val wPx = dp(context, widthDp).toInt().coerceIn(140, 440)
        val hPx = dp(context, heightDp).toInt().coerceIn(8, 22)
        val bitmap = Bitmap.createBitmap(wPx, hPx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val radius = hPx / 2f
        val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        paint.color = COLOR_TRACK_DARK
        canvas.drawRoundRect(RectF(0f, 0f, wPx.toFloat(), hPx.toFloat()), radius, radius, paint)

        val fillRatio = ratio.coerceIn(0f, 1f)
        if (fillRatio > 0f) {
            val fillW = max(hPx.toFloat(), wPx * fillRatio)
            paint.color = accentColor
            canvas.drawRoundRect(RectF(0f, 0f, min(wPx.toFloat(), fillW), hPx.toFloat()), radius, radius, paint)
        }

        return bitmap
    }

    /**
     * Renders 3-stage dhobi process timeline (Sent -> Washing/Pickup -> Returned) with Interface Color nodes.
     */
    fun renderLaundryStepperBitmap(
        context: Context,
        activeStage: Int, // 0 = queued, 1 = washing, 2 = clean
        sentLabel: String,
        midLabel: String,
        endLabel: String,
        accentColor: Int
    ): Bitmap {
        val wPx = dp(context, 310f).toInt().coerceIn(300, 560)
        val hPx = dp(context, 28f).toInt().coerceIn(48, 96)
        val bitmap = Bitmap.createBitmap(wPx, hPx, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val cy = hPx * 0.28f
        val rNode = hPx * 0.14f
        val x0 = rNode + dp(context, 6f)
        val x2 = wPx - rNode - dp(context, 6f)
        val x1 = (x0 + x2) / 2f
        val trackStroke = dp(context, 2.5f)

        val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            strokeWidth = trackStroke
            strokeCap = Paint.Cap.ROUND
        }
        val dotPaint = Paint(Paint.ANTI_ALIAS_FLAG)

        // Segment 0 -> 1
        linePaint.color = if (activeStage >= 1) accentColor else COLOR_TRACK_DARK
        canvas.drawLine(x0, cy, x1, cy, linePaint)

        // Segment 1 -> 2
        linePaint.color = if (activeStage >= 2) accentColor else COLOR_TRACK_DARK
        canvas.drawLine(x1, cy, x2, cy, linePaint)

        // Draw 3 stage nodes
        val xs = listOf(x0, x1, x2)
        for (i in xs.indices) {
            val reached = i <= activeStage
            if (i == activeStage && activeStage == 1) {
                dotPaint.color = Color.argb(72, Color.red(accentColor), Color.green(accentColor), Color.blue(accentColor))
                canvas.drawCircle(xs[i], cy, rNode * 1.65f, dotPaint)
            }
            dotPaint.color = if (reached) accentColor else COLOR_TRACK_DARK
            canvas.drawCircle(xs[i], cy, rNode, dotPaint)
        }

        // Labels below dots
        val textPaint = TextPaint(Paint.ANTI_ALIAS_FLAG or Paint.SUBPIXEL_TEXT_FLAG).apply {
            typeface = getFont(context, "semibold")
            textSize = sp(context, 8.2f)
        }

        textPaint.textAlign = Paint.Align.LEFT
        textPaint.color = if (activeStage >= 0) COLOR_TEXT_PRIMARY else COLOR_TEXT_SUBTLE
        canvas.drawText(sentLabel, x0 - rNode, hPx * 0.88f, textPaint)

        textPaint.textAlign = Paint.Align.CENTER
        textPaint.color = if (activeStage == 1) accentColor else if (activeStage >= 2) COLOR_TEXT_PRIMARY else COLOR_TEXT_SUBTLE
        canvas.drawText(midLabel, x1, hPx * 0.88f, textPaint)

        textPaint.textAlign = Paint.Align.RIGHT
        textPaint.color = if (activeStage >= 2) accentColor else COLOR_TEXT_SUBTLE
        canvas.drawText(endLabel, x2 + rNode, hPx * 0.88f, textPaint)

        return bitmap
    }

    fun readIntPref(prefs: SharedPreferences, key: String, defaultVal: Int): Int {
        return try {
            val v = prefs.all[key] ?: return defaultVal
            when (v) {
                is Number -> v.toInt()
                is String -> v.toIntOrNull() ?: defaultVal
                else -> defaultVal
            }
        } catch (_: Exception) {
            defaultVal
        }
    }

    fun readStringPref(prefs: SharedPreferences, key: String, defaultVal: String): String {
        return try {
            val v = prefs.all[key] ?: return defaultVal
            v as? String ?: v.toString()
        } catch (_: Exception) {
            defaultVal
        }
    }

    fun createDeepLinkIntent(context: Context, route: String, requestCode: Int): PendingIntent {
        val deepLinkUri = if (route.isNotEmpty()) "lifeos://$route" else "lifeos://home"
        val intent = Intent(Intent.ACTION_VIEW, Uri.parse(deepLinkUri)).apply {
            setClass(context, MainActivity::class.java)
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            putExtra("route", route)
        }

        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
            PendingIntent.FLAG_UPDATE_CURRENT
        }

        return PendingIntent.getActivity(context, requestCode, intent, flags)
    }
}

