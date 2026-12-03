package com.avineesh.lifeos

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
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

/**
 * Phase 2: Kotlin Coroutines + SQLite WAL Persistence Engine
 * Offloads heavy JSON cache reads, writes, and cleanup off the WebView UI thread onto Dispatchers.IO.
 */
@CapacitorPlugin(name = "LocalDatabase")
class LocalDatabasePlugin : Plugin() {

    private val ioScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun handleOnDestroy() {
        super.handleOnDestroy()
        ioScope.cancel()
    }

    @PluginMethod
    fun setItem(call: PluginCall) {
        val key = call.getString("key")
        val value = call.getString("value")
        val ctx = context
        if (key.isNullOrBlank() || value == null || ctx == null) {
            call.reject("Invalid key, value, or context")
            return
        }

        ioScope.launch {
            try {
                LifeOsSqliteHelper.getInstance(ctx).put(key, value)
                call.resolve()
            } catch (e: Exception) {
                Log.e(TAG, "Failed SQLite setItem for key=$key", e)
                call.reject(e.message ?: "SQLite write error")
            }
        }
    }

    @PluginMethod
    fun getItem(call: PluginCall) {
        val key = call.getString("key")
        val ctx = context
        if (key.isNullOrBlank() || ctx == null) {
            call.reject("Invalid key or context")
            return
        }

        ioScope.launch {
            try {
                val value = LifeOsSqliteHelper.getInstance(ctx).get(key)
                val res = JSObject()
                if (value != null) {
                    res.put("value", value)
                } else {
                    res.put("value", JSObject.NULL)
                }
                call.resolve(res)
            } catch (e: Exception) {
                Log.e(TAG, "Failed SQLite getItem for key=$key", e)
                call.reject(e.message ?: "SQLite read error")
            }
        }
    }

    @PluginMethod
    fun removeItem(call: PluginCall) {
        val key = call.getString("key")
        val ctx = context
        if (key.isNullOrBlank() || ctx == null) {
            call.reject("Invalid key or context")
            return
        }

        ioScope.launch {
            try {
                LifeOsSqliteHelper.getInstance(ctx).delete(key)
                call.resolve()
            } catch (e: Exception) {
                Log.e(TAG, "Failed SQLite removeItem for key=$key", e)
                call.reject(e.message ?: "SQLite delete error")
            }
        }
    }

    @PluginMethod
    fun clearPrefix(call: PluginCall) {
        val prefix = call.getString("prefix")
        val ctx = context
        if (prefix.isNullOrBlank() || ctx == null) {
            call.reject("Invalid prefix or context")
            return
        }

        ioScope.launch {
            try {
                LifeOsSqliteHelper.getInstance(ctx).deletePrefix(prefix)
                call.resolve()
            } catch (e: Exception) {
                Log.e(TAG, "Failed SQLite clearPrefix for prefix=$prefix", e)
                call.reject(e.message ?: "SQLite prefix delete error")
            }
        }
    }

    companion object {
        private const val TAG = "LocalDatabasePlugin"
    }
}

internal class LifeOsSqliteHelper private constructor(context: Context) :
    SQLiteOpenHelper(context.applicationContext, DB_NAME, null, DB_VERSION) {

    override fun onConfigure(db: SQLiteDatabase) {
        super.onConfigure(db)
        db.enableWriteAheadLogging()
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS $TABLE_KV (
                $COL_KEY TEXT PRIMARY KEY NOT NULL,
                $COL_VALUE TEXT NOT NULL,
                $COL_UPDATED_AT INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        onCreate(db)
    }

    @Synchronized
    fun put(key: String, value: String) {
        val cv = ContentValues(3).apply {
            put(COL_KEY, key)
            put(COL_VALUE, value)
            put(COL_UPDATED_AT, System.currentTimeMillis())
        }
        writableDatabase.insertWithOnConflict(TABLE_KV, null, cv, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun get(key: String): String? {
        readableDatabase.query(
            TABLE_KV,
            arrayOf(COL_VALUE),
            "$COL_KEY = ?",
            arrayOf(key),
            null,
            null,
            null
        ).use { cursor ->
            if (cursor.moveToFirst()) {
                return cursor.getString(0)
            }
        }
        return null
    }

    @Synchronized
    fun delete(key: String) {
        writableDatabase.delete(TABLE_KV, "$COL_KEY = ?", arrayOf(key))
    }

    @Synchronized
    fun deletePrefix(prefix: String) {
        writableDatabase.delete(TABLE_KV, "$COL_KEY LIKE ?", arrayOf("$prefix%"))
    }

    companion object {
        private const val DB_NAME = "lifeos_local_store.db"
        private const val DB_VERSION = 1
        private const val TABLE_KV = "lifeos_kv"
        private const val COL_KEY = "k"
        private const val COL_VALUE = "v"
        private const val COL_UPDATED_AT = "updated_at"

        @Volatile
        private var INSTANCE: LifeOsSqliteHelper? = null

        @JvmStatic
        fun getInstance(context: Context): LifeOsSqliteHelper {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: LifeOsSqliteHelper(context).also { INSTANCE = it }
            }
        }
    }
}

