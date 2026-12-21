package uts.sdk.modules.hzWidget

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews

class ScheduleWidgetProvider : AppWidgetProvider() {

    override fun onReceive(context: Context, intent: Intent) {
        super.onReceive(context, intent)
        if (intent.action == "com.hangzhi.campus.ACTION_UPDATE_WIDGET") {
            val mgr = AppWidgetManager.getInstance(context)
            val ids = mgr.getAppWidgetIds(ComponentName(context, ScheduleWidgetProvider::class.java))
            if (ids != null && ids.isNotEmpty()) {
                onUpdate(context, mgr, ids)
            }
        }
    }

    override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
        updateWidgetViews(context, appWidgetManager, appWidgetIds, "hz_schedule_widget")
    }

    companion object {
        fun updateWidgetViews(
            context: Context,
            appWidgetManager: AppWidgetManager,
            appWidgetIds: IntArray,
            layoutName: String
        ) {
            val prefs = context.getSharedPreferences("hz_widget_prefs", Context.MODE_PRIVATE)
            val badge = prefs.getString("badge", "● 航职课表") ?: "● 航职课表"
            val weekText = prefs.getString("weekText", prefs.getString("title", "航职校园 · 今日课表")) ?: "航职校园 · 今日课表"
            val bigTime = prefs.getString("bigTime", "--:--") ?: "--:--"
            val statusTag = prefs.getString("statusTag", "打开航职校园同步课表") ?: "打开航职校园同步课表"
            val courseMain = prefs.getString("courseMain", prefs.getString("line1", "点击进入查看完整周课表")) ?: "点击进入查看完整周课表"
            val footerLeft = prefs.getString("footerLeft", prefs.getString("line2", "实时同步教务课表")) ?: "实时同步教务课表"
            val footerTag = prefs.getString("footerTag", "已开课前闹钟") ?: "已开课前闹钟"

            val pkg = context.packageName
            val layoutId = context.resources.getIdentifier(layoutName, "layout", pkg)
            if (layoutId == 0) return

            val rootId = context.resources.getIdentifier("hz_widget_root", "id", pkg)
            val badgeId = context.resources.getIdentifier("hz_w_badge", "id", pkg)
            val weekId = context.resources.getIdentifier("hz_w_week", "id", pkg)
            val timeId = context.resources.getIdentifier("hz_w_time", "id", pkg)
            val statusId = context.resources.getIdentifier("hz_w_status", "id", pkg)
            val courseId = context.resources.getIdentifier("hz_w_course", "id", pkg)
            val footerLeftId = context.resources.getIdentifier("hz_w_footer_left", "id", pkg)
            val footerTagId = context.resources.getIdentifier("hz_w_footer_tag", "id", pkg)

            val launchIntent = context.packageManager.getLaunchIntentForPackage(pkg)
            val pi = if (launchIntent != null) {
                PendingIntent.getActivity(
                    context,
                    0,
                    launchIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
                )
            } else null

            for (widgetId in appWidgetIds) {
                val views = RemoteViews(pkg, layoutId)
                if (badgeId != 0) views.setTextViewText(badgeId, badge)
                if (weekId != 0) views.setTextViewText(weekId, weekText)
                if (timeId != 0) views.setTextViewText(timeId, bigTime)
                if (statusId != 0) views.setTextViewText(statusId, statusTag)
                if (courseId != 0) views.setTextViewText(courseId, courseMain)
                if (footerLeftId != 0) views.setTextViewText(footerLeftId, footerLeft)
                if (footerTagId != 0) views.setTextViewText(footerTagId, footerTag)
                if (pi != null && rootId != 0) {
                    views.setOnClickPendingIntent(rootId, pi)
                }
                appWidgetManager.updateAppWidget(widgetId, views)
            }
        }
    }
}
