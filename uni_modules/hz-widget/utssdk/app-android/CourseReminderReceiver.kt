package uts.sdk.modules.hzWidget

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Icon
import android.media.MediaMetadata
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject

class CourseReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val action = intent.action ?: return
        Log.i(TAG, "onReceive action=$action")
        if (action == Intent.ACTION_BOOT_COMPLETED ||
            action == Intent.ACTION_LOCKED_BOOT_COMPLETED ||
            action == Intent.ACTION_MY_PACKAGE_REPLACED
        ) {
            rescheduleFromPrefs(context)
            return
        }
        if (action == ACTION_STOP_COUNTDOWN) {
            cancelCountdown(context)
            return
        }
        if (action == ACTION_REMIND) {
            val kind = intent.getStringExtra("kind") ?: "remind"
            val title = intent.getStringExtra("title") ?: "上课提醒（30分钟后）"
            val content = intent.getStringExtra("content") ?: "即将上课，请提前前往教室"
            val notifyId = intent.getIntExtra("notifyId", 3100)
            val endAt = intent.getLongExtra("endAt", 0L)
            val shortPill = intent.getStringExtra("shortPill") ?: "下课倒计时"
            if (kind == "class_end" && endAt > System.currentTimeMillis() + 5000L) {
                showCountdownNotification(context, title, content, endAt, shortPill, NOTIFY_ID_COUNTDOWN)
            } else {
                showNotification(context, title, content, notifyId, endAt)
            }
        }
    }

    companion object {
        const val TAG = "CourseReminderReceiver"
        const val ACTION_REMIND = "com.hangzhi.campus.ACTION_COURSE_REMINDER"
        const val CHANNEL_ID = "course_remind"
        const val CHANNEL_COUNTDOWN = "course_countdown"
        const val NOTIFY_ID_COUNTDOWN = 3901
        const val PREFS_NAME = "hz_reminder_prefs"
        const val KEY_ALARMS_JSON = "alarms_json"
        const val KEY_COUNT = "alarms_count"
        const val ACTION_STOP_COUNTDOWN = "com.hangzhi.campus.ACTION_STOP_COUNTDOWN"

        @Volatile
        private var activeMediaSession: MediaSession? = null
        private val mainHandler = Handler(Looper.getMainLooper())
        private var autoStopRunnable: Runnable? = null

        private fun getAppIconBitmap(context: Context): Bitmap? {
            return try {
                val drawable = context.packageManager.getApplicationIcon(context.packageName)
                if (drawable is BitmapDrawable && drawable.bitmap != null) {
                    drawable.bitmap
                } else {
                    val w = if (drawable.intrinsicWidth > 0) drawable.intrinsicWidth else 192
                    val h = if (drawable.intrinsicHeight > 0) drawable.intrinsicHeight else 192
                    val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
                    val canvas = Canvas(bmp)
                    drawable.setBounds(0, 0, canvas.width, canvas.height)
                    drawable.draw(canvas)
                    bmp
                }
            } catch (e: Exception) {
                null
            }
        }

        fun canScheduleExact(context: Context): Boolean {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                am.canScheduleExactAlarms()
            } else {
                true
            }
        }

        fun canShowHyperFocus(context: Context): Boolean {
            return try {
                val uri = Uri.parse("content://miui.statusbar.notification.public")
                val extras = Bundle()
                extras.putString("package", context.packageName)
                val res = context.contentResolver.call(uri, "canShowFocus", null, extras)
                res != null && res.getBoolean("canShowFocus", false)
            } catch (e: Exception) {
                false
            }
        }

        fun ensureChannel(context: Context) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                val ch = NotificationChannel(CHANNEL_ID, "上课提醒", NotificationManager.IMPORTANCE_HIGH)
                ch.description = "课前 30 分钟本地准点提醒"
                ch.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                ch.enableVibration(true)
                nm.createNotificationChannel(ch)

                val chCd = NotificationChannel(CHANNEL_COUNTDOWN, "下课倒计时（实时）", NotificationManager.IMPORTANCE_HIGH)
                chCd.description = "上课中实时下课倒计时与焦点岛通知"
                chCd.lockscreenVisibility = Notification.VISIBILITY_PUBLIC
                chCd.enableVibration(false)
                chCd.setSound(null, null)
                nm.createNotificationChannel(chCd)
            }
        }

        private fun buildHyperFocusJson(
            title: String,
            content: String,
            endAtMs: Long,
            shortPill: String,
            isCountdown: Boolean
        ): String {
            val now = System.currentTimeMillis()
            val remainSec = ((endAtMs - now) / 1000L).coerceAtLeast(60L)
            val remainMin = ((remainSec + 59L) / 60L).coerceAtLeast(1L)
            val picKey = "miui.focus.pic_app"

            val root = JSONObject()
            val v2 = JSONObject()
            v2.put("protocol", 1)
            v2.put("business", "course_countdown")
            v2.put("ticker", if (shortPill.isNotEmpty()) shortPill else title)
            v2.put("tickerPic", picKey)
            v2.put("aodTitle", title)
            v2.put("aodPic", picKey)
            v2.put("timeout", remainMin)
            v2.put("islandTimeout", remainSec)
            v2.put("enableFloat", true)
            v2.put("updatable", true)
            v2.put("showSmallIcon", true)

            val baseInfo = JSONObject()
            baseInfo.put("type", 2)
            baseInfo.put("title", title)
            baseInfo.put("content", content)
            v2.put("baseInfo", baseInfo)

            if (isCountdown && endAtMs > now) {
                val timerInfo = JSONObject()
                timerInfo.put("timerType", -1)
                timerInfo.put("timerWhen", endAtMs)
                timerInfo.put("timerTotal", remainSec * 1000L)
                v2.put("timerInfo", timerInfo)
            }

            // HyperOS 超级岛标准结构：smallIslandArea.picInfo + bigIslandArea.imageTextInfoLeft + sameWidthDigitInfo
            val picInfo = JSONObject()
            picInfo.put("type", 1)
            picInfo.put("pic", picKey)

            val smallIsland = JSONObject()
            smallIsland.put("picInfo", picInfo)

            val leftText = JSONObject()
            leftText.put("title", shortPill)
            leftText.put("content", content)
            val imageTextLeft = JSONObject()
            imageTextLeft.put("type", 1)
            imageTextLeft.put("picInfo", picInfo)
            imageTextLeft.put("textInfo", leftText)

            val bigIsland = JSONObject()
            bigIsland.put("imageTextInfoLeft", imageTextLeft)
            if (isCountdown && endAtMs > now) {
                val digitTimer = JSONObject()
                digitTimer.put("timerType", -1)
                digitTimer.put("timerWhen", endAtMs)
                digitTimer.put("timerTotal", remainSec * 1000L)
                val digitInfo = JSONObject()
                digitInfo.put("timerInfo", digitTimer)
                digitInfo.put("content", "下课")
                digitInfo.put("showHighlightColor", true)
                bigIsland.put("sameWidthDigitInfo", digitInfo)
            }

            val island = JSONObject()
            island.put("islandProperty", 1)
            island.put("smallIslandArea", smallIsland)
            island.put("bigIslandArea", bigIsland)
            v2.put("param_island", island)

            root.put("param_v2", v2)
            return root.toString()
        }

        private fun attachHyperFocusPics(context: Context, extras: Bundle) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                try {
                    val icon = Icon.createWithResource(context, context.applicationInfo.icon)
                    val picsBundle = Bundle()
                    picsBundle.putParcelable("miui.focus.pic_app", icon)
                    extras.putBundle("miui.focus.pics", picsBundle)
                } catch (e: Exception) {
                    Log.w(TAG, "attachHyperFocusPics err: ${e.message}")
                }
            }
        }

        fun showNotification(
            context: Context,
            title: String,
            content: String,
            notifyId: Int,
            targetTs: Long = 0L
        ) {
            ensureChannel(context)
            val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(context, CHANNEL_ID)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(context)
            }
            builder.setSmallIcon(context.applicationInfo.icon)
                .setContentTitle(title)
                .setContentText(content)
                .setAutoCancel(true)
                .setDefaults(Notification.DEFAULT_ALL)

            if (targetTs > System.currentTimeMillis() + 5000L) {
                builder.setWhen(targetTs)
                builder.setShowWhen(true)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                    builder.setUsesChronometer(true)
                    builder.setChronometerCountDown(true)
                }
            }

            val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
            if (launch != null) {
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                val pi = PendingIntent.getActivity(context, notifyId, launch, flags)
                builder.setContentIntent(pi)
            }

            val notification = builder.build()
            if (targetTs > System.currentTimeMillis() + 5000L) {
                try {
                    notification.extras.putString(
                        "miui.focus.param",
                        buildHyperFocusJson(title, content, targetTs, "即将上课", true)
                    )
                    attachHyperFocusPics(context, notification.extras)
                    notification.extras.putBoolean("android.requestPromotedOngoing", true)
                    notification.extras.putString("android.shortCriticalText", "即将上课")
                } catch (e: Exception) {}
            }
            nm.notify(notifyId, notification)
            Log.i(TAG, "showNotification id=$notifyId title=$title")
        }

        fun showCountdownNotification(
            context: Context,
            title: String,
            content: String,
            endAtMs: Long,
            shortPill: String = "下课倒计时",
            notifyId: Int = NOTIFY_ID_COUNTDOWN
        ): Boolean {
            val now = System.currentTimeMillis()
            val remainMs = endAtMs - now
            if (remainMs <= 3000L) {
                cancelCountdown(context)
                return false
            }
            ensureChannel(context)
            val appCtx = context.applicationContext ?: context
            val nm = appCtx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val iconBmp = getAppIconBitmap(appCtx)

            // 使用标准 Android MediaSession + MediaStyle，让小米澎湃 OS「超级岛-媒体播放」原生自动上岛 + 锁屏置顶 + 实时进度条
            val totalDurationMs = if (remainMs > 45L * 60L * 1000L) remainMs else 45L * 60L * 1000L
            val elapsedMs = (totalDurationMs - remainMs).coerceAtLeast(0L)

            var sessionToken: MediaSession.Token? = null
            try {
                activeMediaSession?.let {
                    try { it.isActive = false; it.release() } catch (e: Exception) {}
                }
                val session = MediaSession(appCtx, "HangzhiCourseCountdown")
                val metaBuilder = MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, content)
                    .putString(MediaMetadata.METADATA_KEY_ALBUM, "航职校园")
                    .putLong(MediaMetadata.METADATA_KEY_DURATION, totalDurationMs)
                if (iconBmp != null) {
                    metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, iconBmp)
                    metaBuilder.putBitmap(MediaMetadata.METADATA_KEY_ART, iconBmp)
                }
                session.setMetadata(metaBuilder.build())

                val state = PlaybackState.Builder()
                    .setActions(PlaybackState.ACTION_STOP or PlaybackState.ACTION_PAUSE)
                    .setState(PlaybackState.STATE_PLAYING, elapsedMs, 1.0f)
                    .build()
                session.setPlaybackState(state)
                session.setCallback(object : MediaSession.Callback() {
                    override fun onPause() { cancelCountdown(appCtx) }
                    override fun onStop() { cancelCountdown(appCtx) }
                })
                session.isActive = true
                activeMediaSession = session
                sessionToken = session.sessionToken

                autoStopRunnable?.let { mainHandler.removeCallbacks(it) }
                val stopTask = Runnable { cancelCountdown(appCtx) }
                autoStopRunnable = stopTask
                mainHandler.postDelayed(stopTask, remainMs + 1500L)
            } catch (e: Exception) {
                Log.w(TAG, "MediaSession setup err: ${e.message}")
            }

            val builder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                Notification.Builder(appCtx, CHANNEL_COUNTDOWN)
            } else {
                @Suppress("DEPRECATION")
                Notification.Builder(appCtx)
            }
            builder.setSmallIcon(appCtx.applicationInfo.icon)
                .setContentTitle(title)
                .setContentText(content)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setShowWhen(true)
                .setWhen(endAtMs)
                .setCategory(Notification.CATEGORY_TRANSPORT)
                .setVisibility(Notification.VISIBILITY_PUBLIC)

            if (iconBmp != null) {
                builder.setLargeIcon(iconBmp)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
                builder.setUsesChronometer(true)
                builder.setChronometerCountDown(true)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                builder.setTimeoutAfter(remainMs)
            }

            // 停止倒计时按钮（点击直接收起超级岛）
            val stopIntent = Intent(appCtx, CourseReminderReceiver::class.java).apply {
                action = ACTION_STOP_COUNTDOWN
            }
            val stopPi = PendingIntent.getBroadcast(
                appCtx, 3902, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            @Suppress("DEPRECATION")
            builder.addAction(android.R.drawable.ic_menu_close_clear_cancel, "关闭倒计时", stopPi)

            if (sessionToken != null) {
                val mediaStyle = Notification.MediaStyle()
                    .setMediaSession(sessionToken)
                    .setShowActionsInCompactView(0)
                builder.setStyle(mediaStyle)
            }

            val launch = appCtx.packageManager.getLaunchIntentForPackage(appCtx.packageName)
            if (launch != null) {
                val flags = PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                val pi = PendingIntent.getActivity(appCtx, notifyId, launch, flags)
                builder.setContentIntent(pi)
            }

            val notification = builder.build()
            nm.notify(notifyId, notification)
            Log.i(TAG, "showCountdownNotification (MediaStyle) remainMs=$remainMs title=$title")
            return true
        }

        fun cancelCountdown(context: Context): Boolean {
            return try {
                autoStopRunnable?.let { mainHandler.removeCallbacks(it) }
                autoStopRunnable = null
                activeMediaSession?.let {
                    try {
                        it.setPlaybackState(
                            PlaybackState.Builder()
                                .setState(PlaybackState.STATE_STOPPED, 0L, 0f)
                                .build()
                        )
                        it.isActive = false
                        it.release()
                    } catch (e: Exception) {}
                }
                activeMediaSession = null
                val nm = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
                nm.cancel(NOTIFY_ID_COUNTDOWN)
                true
            } catch (e: Exception) {
                false
            }
        }

        fun cancelAll(context: Context) {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val prevCount = prefs.getInt(KEY_COUNT, 0)
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            for (i in 0 until prevCount) {
                val reqCode = 3200 + i
                val intent = Intent(context, CourseReminderReceiver::class.java).apply {
                    action = ACTION_REMIND
                }
                val pi = PendingIntent.getBroadcast(
                    context, reqCode, intent,
                    PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE
                )
                if (pi != null) {
                    am.cancel(pi)
                    pi.cancel()
                }
            }
        }

        fun saveAndSchedule(context: Context, alarmsJson: String): Int {
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            prefs.edit().putString(KEY_ALARMS_JSON, alarmsJson).apply()
            return rescheduleFromPrefs(context)
        }

        fun rescheduleFromPrefs(context: Context): Int {
            ensureChannel(context)
            cancelAll(context)
            val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val json = prefs.getString(KEY_ALARMS_JSON, "[]") ?: "[]"
            val arr = try { JSONArray(json) } catch (e: Exception) { JSONArray() }
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val now = System.currentTimeMillis()
            val canExact = canScheduleExact(context)
            var count = 0

            for (i in 0 until arr.length()) {
                val obj = arr.optJSONObject(i) ?: continue
                val triggerAt = obj.optLong("triggerAt", 0L)
                if (triggerAt <= now + 3000L) continue
                val kind = obj.optString("kind", "remind")
                val title = obj.optString("title", "上课提醒（30分钟后）")
                val content = obj.optString("content", "")
                val endAt = obj.optLong("endAt", 0L)
                val shortPill = obj.optString("shortPill", if (kind == "class_end") "下课倒计时" else "即将上课")
                val reqCode = 3200 + count
                val intent = Intent(context, CourseReminderReceiver::class.java).apply {
                    action = ACTION_REMIND
                    putExtra("kind", kind)
                    putExtra("title", title)
                    putExtra("content", content)
                    putExtra("endAt", endAt)
                    putExtra("shortPill", shortPill)
                    putExtra("notifyId", reqCode)
                }
                val pi = PendingIntent.getBroadcast(
                    context, reqCode, intent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
                try {
                    if (canExact && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    } else if (canExact) {
                        am.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    } else {
                        am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                    }
                    count++
                } catch (e: Exception) {
                    Log.e(TAG, "schedule alarm err: ${e.message}")
                }
            }
            prefs.edit().putInt(KEY_COUNT, count).apply()
            Log.i(TAG, "rescheduleFromPrefs scheduled=$count canExact=$canExact")
            return count
        }

        fun scheduleTestAlarm(context: Context, delaySec: Int): Boolean {
            ensureChannel(context)
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val triggerAt = System.currentTimeMillis() + (if (delaySec < 2) 2 else delaySec) * 1000L
            val targetStart = triggerAt + 30 * 60 * 1000L
            val intent = Intent(context, CourseReminderReceiver::class.java).apply {
                action = ACTION_REMIND
                putExtra("kind", "remind")
                putExtra("title", "上课提醒（30分钟后 · 测试）")
                putExtra("content", "09:00 上课 · Java面向对象编程（D1204）")
                putExtra("endAt", targetStart)
                putExtra("notifyId", 3999)
            }
            val pi = PendingIntent.getBroadcast(
                context, 3999, intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            return try {
                if (canScheduleExact(context) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                } else {
                    am.set(AlarmManager.RTC_WAKEUP, triggerAt, pi)
                }
                true
            } catch (e: Exception) {
                showNotification(context, "上课提醒（30分钟后 · 测试）", "09:00 上课 · Java面向对象编程（D1204）", 3999, targetStart)
                true
            }
        }
    }
}
