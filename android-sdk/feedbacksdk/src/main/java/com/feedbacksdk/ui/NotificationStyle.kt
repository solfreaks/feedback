package com.feedbacksdk.ui

import android.content.Context
import android.content.res.ColorStateList
import android.view.View
import android.widget.ImageView
import android.widget.TextView
import androidx.annotation.ColorRes
import androidx.annotation.DrawableRes
import androidx.annotation.StringRes
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import com.feedbacksdk.R
import com.feedbacksdk.internal.isDarkSurface
import com.feedbacksdk.internal.resolveThemeColor
import com.feedbacksdk.internal.tonalPair
import com.feedbacksdk.models.Notification
import com.google.android.material.card.MaterialCardView

/** Visual identity of one notification kind: accent color, icon, and the label in its type pill. */
internal data class NotificationStyle(
    @ColorRes val color: Int,
    @DrawableRes val icon: Int,
    @StringRes val label: Int,
) {
    companion object {
        val ANNOUNCEMENT = NotificationStyle(R.color.sdk_notif_rose, R.drawable.sdk_ic_megaphone, R.string.sdk_notif_type_announcement)

        /** Maps the server's NotificationType (plus title/link hints) to a style. */
        fun of(n: Notification): NotificationStyle {
            val text = "${n.title} ${n.message}".lowercase()
            val link = n.link.orEmpty()
            val closedOut = "resolved" in text || "closed" in text
            return when {
                n.type == "mention" ->
                    NotificationStyle(R.color.sdk_notif_orange, R.drawable.sdk_ic_at, R.string.sdk_notif_type_mention)
                n.type == "feedback_reply" ->
                    NotificationStyle(R.color.sdk_notif_violet, R.drawable.sdk_ic_chat, R.string.sdk_notif_type_feedback)
                n.type == "new_feedback" ->
                    NotificationStyle(R.color.sdk_notif_pink, R.drawable.sdk_ic_star_filled, R.string.sdk_notif_type_feedback)
                n.type == "new_ticket" ->
                    NotificationStyle(R.color.sdk_notif_teal, R.drawable.sdk_ic_ticket, R.string.sdk_notif_type_ticket)
                n.type == "new_comment" || n.type == "ticket_comment" ->
                    NotificationStyle(R.color.sdk_notif_blue, R.drawable.sdk_ic_chat, R.string.sdk_notif_type_reply)
                closedOut && (n.type == "ticket_update" || "/tickets/" in link) ->
                    NotificationStyle(R.color.sdk_notif_green, R.drawable.sdk_ic_check_circle, R.string.sdk_status_resolved)
                n.type == "ticket_update" || "/tickets/" in link ->
                    NotificationStyle(R.color.sdk_notif_amber, R.drawable.sdk_ic_refresh, R.string.sdk_notif_type_update)
                "/feedback" in link ->
                    NotificationStyle(R.color.sdk_notif_violet, R.drawable.sdk_ic_megaphone, R.string.sdk_notif_type_feedback)
                else ->
                    NotificationStyle(R.color.sdk_notif_slate, R.drawable.sdk_ic_bell, R.string.sdk_notif_type_update)
            }
        }
    }

    /**
     * Paints a `sdk_item_notification` row: tonal icon circle and type pill in
     * the accent color; unread rows also get a start-edge stripe, a colored dot
     * and a faint accent wash on the card.
     */
    fun apply(row: View, unread: Boolean) {
        val ctx: Context = row.context
        val accent = ContextCompat.getColor(ctx, color)
        val (tonalBg, tonalFg) = ctx.tonalPair(accent)

        row.findViewById<View>(R.id.iconContainer).backgroundTintList = ColorStateList.valueOf(tonalBg)
        row.findViewById<ImageView>(R.id.ivIcon).apply {
            setImageResource(icon)
            imageTintList = ColorStateList.valueOf(accent)
        }
        row.findViewById<TextView>(R.id.tvType).apply {
            setText(label)
            backgroundTintList = ColorStateList.valueOf(tonalBg)
            setTextColor(tonalFg)
        }
        row.findViewById<View>(R.id.accentStripe).apply {
            setBackgroundColor(accent)
            visibility = if (unread) View.VISIBLE else View.INVISIBLE
        }
        row.findViewById<View>(R.id.unreadDot).apply {
            backgroundTintList = ColorStateList.valueOf(accent)
            visibility = if (unread) View.VISIBLE else View.GONE
        }
        row.findViewById<TextView>(R.id.tvTitle).setTypeface(
            null, if (unread) android.graphics.Typeface.BOLD else android.graphics.Typeface.NORMAL
        )

        val surface = ctx.resolveThemeColor(com.google.android.material.R.attr.colorSurface)
        val outline = ctx.resolveThemeColor(com.google.android.material.R.attr.colorOutline)
        val wash = if (ctx.isDarkSurface()) 0.10f else 0.05f
        (row as MaterialCardView).apply {
            setCardBackgroundColor(if (unread) ColorUtils.blendARGB(surface, accent, wash) else surface)
            strokeColor = if (unread) ColorUtils.blendARGB(outline, accent, 0.35f) else outline
        }
    }
}
