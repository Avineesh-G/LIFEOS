package com.avineesh.lifeos

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.media.ExifInterface
import android.util.Base64
import android.util.Log
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.io.ByteArrayInputStream
import java.io.ByteArrayOutputStream
import java.security.MessageDigest
import kotlin.math.roundToInt

/**
 * UI-preserving Kotlin background compute engine on Dispatchers.Default.
 * Handles heavy bitmap decoding/EXIF rotation/JPEG compression and SHA-256 hashing
 * off the WebView main thread while producing byte-compatible outputs.
 */
@CapacitorPlugin(name = "NativeCompute")
class NativeComputePlugin : Plugin() {

    private val computeScope = CoroutineScope(SupervisorJob() + Dispatchers.Default)

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        computeScope.cancel()
    }

    @PluginMethod
    fun compressImage(call: PluginCall) {
        val dataUrl = call.getString("dataUrl")
        if (dataUrl.isNullOrBlank()) {
            call.reject("Missing dataUrl")
            return
        }

        val maxDimension = (call.getInt("maxDimension") ?: 1280).coerceAtLeast(64)
        val quality = (call.getDouble("quality") ?: 0.72).coerceIn(0.05, 1.0)

        computeScope.launch {
            var sampledBitmap: Bitmap? = null
            var orientedBitmap: Bitmap? = null
            var scaledBitmap: Bitmap? = null
            var outputBitmap: Bitmap? = null

            try {
                val commaIndex = dataUrl.indexOf(',')
                val base64Payload = if (commaIndex >= 0) {
                    dataUrl.substring(commaIndex + 1)
                } else {
                    dataUrl
                }

                val rawBytes = Base64.decode(base64Payload, Base64.DEFAULT)
                if (rawBytes.isEmpty()) {
                    call.resolve(JSObject().put("dataUrl", dataUrl))
                    return@launch
                }

                val orientation = readExifOrientation(rawBytes)

                val boundsOpts = BitmapFactory.Options().apply {
                    inJustDecodeBounds = true
                }
                BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, boundsOpts)

                val rawWidth = boundsOpts.outWidth
                val rawHeight = boundsOpts.outHeight
                if (rawWidth <= 0 || rawHeight <= 0) {
                    call.resolve(JSObject().put("dataUrl", dataUrl))
                    return@launch
                }

                val decodeOpts = BitmapFactory.Options().apply {
                    inSampleSize = calculateInSampleSize(rawWidth, rawHeight, maxDimension)
                    inPreferredConfig = Bitmap.Config.ARGB_8888
                }
                sampledBitmap = BitmapFactory.decodeByteArray(rawBytes, 0, rawBytes.size, decodeOpts)
                if (sampledBitmap == null) {
                    call.resolve(JSObject().put("dataUrl", dataUrl))
                    return@launch
                }

                orientedBitmap = applyExifOrientation(sampledBitmap, orientation)
                if (orientedBitmap !== sampledBitmap) {
                    sampledBitmap.recycle()
                    sampledBitmap = null
                }

                val srcWidth = orientedBitmap.width
                val srcHeight = orientedBitmap.height
                if (srcWidth <= 0 || srcHeight <= 0) {
                    call.resolve(JSObject().put("dataUrl", dataUrl))
                    return@launch
                }

                var targetWidth = srcWidth
                var targetHeight = srcHeight
                if (srcWidth > maxDimension || srcHeight > maxDimension) {
                    if (srcWidth > srcHeight) {
                        targetHeight = ((srcHeight.toDouble() * maxDimension) / srcWidth).roundToInt().coerceAtLeast(1)
                        targetWidth = maxDimension
                    } else {
                        targetWidth = ((srcWidth.toDouble() * maxDimension) / srcHeight).roundToInt().coerceAtLeast(1)
                        targetHeight = maxDimension
                    }
                }

                scaledBitmap = if (targetWidth != srcWidth || targetHeight != srcHeight) {
                    Bitmap.createScaledBitmap(orientedBitmap, targetWidth, targetHeight, true)
                } else {
                    orientedBitmap
                }
                if (scaledBitmap !== orientedBitmap) {
                    orientedBitmap.recycle()
                    orientedBitmap = null
                }

                // Match HTML canvas white matte fill before JPEG encoding
                outputBitmap = Bitmap.createBitmap(targetWidth, targetHeight, Bitmap.Config.ARGB_8888)
                val canvas = Canvas(outputBitmap)
                canvas.drawColor(Color.WHITE)
                val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG or Paint.DITHER_FLAG)
                canvas.drawBitmap(scaledBitmap, 0f, 0f, paint)

                val outStream = ByteArrayOutputStream(rawBytes.size.coerceAtMost(256 * 1024))
                val qualityPercent = (quality * 100.0).roundToInt().coerceIn(5, 100)
                outputBitmap.compress(Bitmap.CompressFormat.JPEG, qualityPercent, outStream)
                val compressedBase64 = Base64.encodeToString(outStream.toByteArray(), Base64.NO_WRAP)

                call.resolve(
                    JSObject().put("dataUrl", "data:image/jpeg;base64,$compressedBase64")
                )
            } catch (e: Exception) {
                Log.w("NativeCompute", "compressImage failed, returning original", e)
                call.resolve(JSObject().put("dataUrl", dataUrl))
            } finally {
                outputBitmap?.recycle()
                if (scaledBitmap !== orientedBitmap) {
                    scaledBitmap?.recycle()
                }
                if (orientedBitmap !== sampledBitmap) {
                    orientedBitmap?.recycle()
                }
                sampledBitmap?.recycle()
            }
        }
    }

    @PluginMethod
    fun hashPin(call: PluginCall) {
        val pin = call.getString("pin")
        val saltBase64 = call.getString("saltBase64")
        if (pin == null || saltBase64.isNullOrBlank()) {
            call.reject("Missing pin or saltBase64")
            return
        }

        computeScope.launch {
            try {
                val saltBytes = Base64.decode(saltBase64, Base64.DEFAULT)
                val pinBytes = pin.toByteArray(Charsets.UTF_8)
                val combined = ByteArray(saltBytes.size + pinBytes.size)
                System.arraycopy(saltBytes, 0, combined, 0, saltBytes.size)
                System.arraycopy(pinBytes, 0, combined, saltBytes.size, pinBytes.size)

                val digest = MessageDigest.getInstance("SHA-256").digest(combined)
                val hashBase64 = Base64.encodeToString(digest, Base64.NO_WRAP)
                call.resolve(JSObject().put("hash", hashBase64))
            } catch (e: Exception) {
                Log.e("NativeCompute", "hashPin failed", e)
                call.reject("Native SHA-256 failed", e)
            }
        }
    }

    private fun readExifOrientation(bytes: ByteArray): Int {
        return try {
            ByteArrayInputStream(bytes).use { stream ->
                ExifInterface(stream).getAttributeInt(
                    ExifInterface.TAG_ORIENTATION,
                    ExifInterface.ORIENTATION_NORMAL
                )
            }
        } catch (_: Exception) {
            ExifInterface.ORIENTATION_NORMAL
        }
    }

    private fun applyExifOrientation(bitmap: Bitmap, orientation: Int): Bitmap {
        val matrix = Matrix()
        when (orientation) {
            ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.setScale(-1f, 1f)
            ExifInterface.ORIENTATION_ROTATE_180 -> matrix.setRotate(180f)
            ExifInterface.ORIENTATION_FLIP_VERTICAL -> {
                matrix.setRotate(180f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_TRANSPOSE -> {
                matrix.setRotate(90f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_ROTATE_90 -> matrix.setRotate(90f)
            ExifInterface.ORIENTATION_TRANSVERSE -> {
                matrix.setRotate(-90f)
                matrix.postScale(-1f, 1f)
            }
            ExifInterface.ORIENTATION_ROTATE_270 -> matrix.setRotate(-90f)
            else -> return bitmap
        }

        return try {
            Bitmap.createBitmap(bitmap, 0, 0, bitmap.width, bitmap.height, matrix, true)
        } catch (_: Exception) {
            bitmap
        }
    }

    private fun calculateInSampleSize(width: Int, height: Int, maxDimension: Int): Int {
        var inSampleSize = 1
        if (width > maxDimension * 2 || height > maxDimension * 2) {
            val halfWidth = width / 2
            val halfHeight = height / 2
            while ((halfWidth / inSampleSize) >= maxDimension && (halfHeight / inSampleSize) >= maxDimension) {
                inSampleSize *= 2
            }
        }
        return inSampleSize.coerceAtLeast(1)
    }
}

