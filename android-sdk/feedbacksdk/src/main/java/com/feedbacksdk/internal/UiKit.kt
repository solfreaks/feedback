package com.feedbacksdk.internal

import android.content.Context
import android.content.res.ColorStateList
import android.text.format.Formatter
import android.util.TypedValue
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.annotation.ColorInt
import androidx.core.content.ContextCompat
import androidx.core.graphics.ColorUtils
import androidx.core.widget.TextViewCompat
import coil.load
import com.feedbacksdk.R
import com.feedbacksdk.models.Attachment
import com.feedbacksdk.models.User
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/*
 * Shared presentation helpers for the pre-built screens: date parsing,
 * localized labels for server enums, status / priority pills, message
 * bubbles and attachment galleries. Keeping these in one place is what keeps
 * the ticket and feedback screens visually consistent.
 */

// ── Dates ────────────────────────────────────────────────────────────────────

/** Parses the server's ISO-8601 UTC timestamps ("2026-12-13T10:00:00.000Z"). */
internal fun parseServerDate(iso: String?): Long? {
    if (iso.isNullOrBlank()) return null
    return try {
        val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
        fmt.timeZone = TimeZone.getTimeZone("UTC")
        fmt.parse(iso.substringBefore('.').removeSuffix("Z"))?.time
    } catch (_: Exception) {
        null
    }
}

/** "just now", "5m ago", "3h ago", "2d ago", then a short date ("Nov 4" / "Nov 4, 2025"). */
internal fun Context.relativeTime(iso: String?): String {
    val ms = parseServerDate(iso) ?: return iso?.substringBefore('T').orEmpty()
    val diff = (System.currentTimeMillis() - ms).coerceAtLeast(0)
    return when {
        diff < 60_000 -> getString(R.string.sdk_time_just_now)
        diff < 3_600_000 -> getString(R.string.sdk_time_minutes_ago, (diff / 60_000).toInt())
        diff < 86_400_000 -> getString(R.string.sdk_time_hours_ago, (diff / 3_600_000).toInt())
        diff < 7L * 86_400_000 -> getString(R.string.sdk_time_days_ago, (diff / 86_400_000).toInt())
        else -> {
            val sameYear = SimpleDateFormat("yyyy", Locale.getDefault()).let {
                it.format(Date(ms)) == it.format(Date())
            }
            val pattern = android.text.format.DateFormat.getBestDateTimePattern(
                Locale.getDefault(), if (sameYear) "MMMd" else "yMMMd"
            )
            SimpleDateFormat(pattern, Locale.getDefault()).format(Date(ms))
        }
    }
}

// ── Labels ───────────────────────────────────────────────────────────────────

private fun String.humanize() = replace('_', ' ').replaceFirstChar { it.uppercase() }

internal fun Context.statusLabel(status: String): String = when (status) {
    "open" -> getString(R.string.sdk_status_open)
    "in_progress" -> getString(R.string.sdk_status_in_progress)
    "resolved" -> getString(R.string.sdk_status_resolved)
    "closed" -> getString(R.string.sdk_status_closed)
    "new" -> getString(R.string.sdk_status_new)
    "acknowledged" -> getString(R.string.sdk_status_acknowledged)
    else -> status.humanize()
}

internal fun Context.priorityLabel(priority: String): String = when (priority) {
    "low" -> getString(R.string.sdk_priority_low)
    "medium" -> getString(R.string.sdk_priority_medium)
    "high" -> getString(R.string.sdk_priority_high)
    "critical" -> getString(R.string.sdk_priority_critical)
    else -> priority.humanize()
}

internal fun Context.categoryLabel(category: String): String = when (category) {
    "general" -> getString(R.string.sdk_category_general)
    "bug_report" -> getString(R.string.sdk_category_bug_report)
    "feature_request" -> getString(R.string.sdk_category_feature_request)
    "suggestion" -> getString(R.string.sdk_category_suggestion)
    "complaint" -> getString(R.string.sdk_category_complaint)
    else -> category.humanize()
}

internal fun Context.ratingLabel(rating: Int): String = getString(
    when (rating) {
        1 -> R.string.sdk_rating_1
        2 -> R.string.sdk_rating_2
        3 -> R.string.sdk_rating_3
        4 -> R.string.sdk_rating_4
        else -> R.string.sdk_rating_5
    }
)

// ── Pills ────────────────────────────────────────────────────────────────────

internal fun Context.dp(value: Int): Int = TypedValue.applyDimension(
    TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics
).toInt()

internal fun Context.isDarkSurface(): Boolean =
    ColorUtils.calculateLuminance(resolveThemeColor(com.google.android.material.R.attr.colorSurface)) < 0.4

/**
 * Tonal pill colors derived from one accent: a ~16% wash for the background
 * and a text color that keeps ≥4.5:1 contrast on it. On light surfaces the
 * accent is darkened toward onSurface; dark-theme accents are already light.
 */
internal fun Context.tonalPair(@ColorInt accent: Int): Pair<Int, Int> {
    val dark = isDarkSurface()
    val bg = ColorUtils.setAlphaComponent(accent, if (dark) 0x38 else 0x24)
    val fg = if (dark) accent else ColorUtils.blendARGB(
        accent, resolveThemeColor(com.google.android.material.R.attr.colorOnSurface), 0.45f
    )
    return bg to fg
}

/** Status pill: localized label on a tonal background in the status color. */
internal fun TextView.bindStatusPill(status: String) {
    val (bg, fg) = context.tonalPair(context.statusColor(status))
    val label = context.statusLabel(status)
    text = label
    setBackgroundResource(R.drawable.sdk_bg_badge)
    backgroundTintList = ColorStateList.valueOf(bg)
    setTextColor(fg)
    contentDescription = context.getString(R.string.sdk_status_label, label)
}

/**
 * Priority pill: neutral surface with a colored dot, so status stays the
 * loudest signal on the card. Critical gets a tonal red wash on top.
 */
internal fun TextView.bindPriorityPill(priority: String) {
    val accent = context.priorityColor(priority)
    val label = context.priorityLabel(priority)
    text = label
    setBackgroundResource(R.drawable.sdk_bg_badge)
    if (priority == "critical") {
        val (bg, fg) = context.tonalPair(accent)
        backgroundTintList = ColorStateList.valueOf(bg)
        setTextColor(fg)
    } else {
        backgroundTintList = ColorStateList.valueOf(
            context.resolveThemeColor(com.google.android.material.R.attr.colorSurfaceVariant)
        )
        setTextColor(context.resolveThemeColor(com.google.android.material.R.attr.colorOnSurfaceVariant))
    }
    val dot = ContextCompat.getDrawable(context, R.drawable.sdk_dot)
    setCompoundDrawablesRelativeWithIntrinsicBounds(dot, null, null, null)
    compoundDrawablePadding = context.dp(6)
    TextViewCompat.setCompoundDrawableTintList(this, ColorStateList.valueOf(accent))
    contentDescription = context.getString(R.string.sdk_priority_label, label)
}

/** Neutral pill (category etc.). */
internal fun TextView.bindNeutralPill(label: String) {
    text = label
    setBackgroundResource(R.drawable.sdk_bg_badge)
    backgroundTintList = ColorStateList.valueOf(
        context.resolveThemeColor(com.google.android.material.R.attr.colorSurfaceVariant)
    )
    setTextColor(context.resolveThemeColor(com.google.android.material.R.attr.colorOnSurfaceVariant))
}

/** Fills the 5 star ImageViews and gives the row one TalkBack label. */
internal fun bindStars(row: View, stars: List<ImageView>, rating: Int) {
    stars.forEachIndexed { i, star ->
        star.setImageResource(if (i < rating) R.drawable.sdk_ic_star_filled else R.drawable.sdk_ic_star_outline)
        star.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    row.contentDescription = row.context.getString(R.string.sdk_star_rating_selected, rating)
    row.importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_YES
}

// ── Messages ─────────────────────────────────────────────────────────────────

internal fun User?.isStaff(): Boolean = this?.role == "admin" || this?.role == "super_admin"

/**
 * Binds one conversation row (layout `sdk_item_comment`). The signed-in user's
 * own messages sit on the end side in the brand container color with no
 * avatar; everyone else gets an avatar, their name and — for staff — a
 * "Support" tag, on the start side.
 */
internal object MessageBinder {
    fun bind(
        view: View,
        author: User?,
        body: String,
        createdAt: String?,
        isMine: Boolean,
        attachments: List<Attachment> = emptyList(),
        onOpenAttachment: ((Attachment) -> Unit)? = null,
    ) {
        val ctx = view.context
        val row = view as LinearLayout
        val avatarFrame = view.findViewById<View>(R.id.avatarFrame)
        val column = view.findViewById<LinearLayout>(R.id.bubbleColumn)
        val bubble = view.findViewById<LinearLayout>(R.id.bubble)
        val header = view.findViewById<View>(R.id.bubbleHeader)
        val tvAuthor = view.findViewById<TextView>(R.id.tvAuthor)
        val tvRole = view.findViewById<TextView>(R.id.tvRole)
        val tvBody = view.findViewById<TextView>(R.id.tvBody)
        val tvTime = view.findViewById<TextView>(R.id.tvTime)
        val attachmentContainer = view.findViewById<LinearLayout>(R.id.messageAttachments)

        val onContainer = ctx.resolveThemeColor(com.google.android.material.R.attr.colorOnPrimaryContainer)
        val onSurface = ctx.resolveThemeColor(com.google.android.material.R.attr.colorOnSurface)

        if (isMine) {
            row.gravity = android.view.Gravity.END
            row.setPaddingRelative(ctx.dp(48), row.paddingTop, 0, row.paddingBottom)
            avatarFrame.visibility = View.GONE
            column.gravity = android.view.Gravity.END
            bubble.setBackgroundResource(R.drawable.sdk_bg_comment_mine)
            header.visibility = View.GONE
            tvBody.setTextColor(onContainer)
        } else {
            row.gravity = android.view.Gravity.START
            row.setPaddingRelative(0, row.paddingTop, ctx.dp(32), row.paddingBottom)
            avatarFrame.visibility = View.VISIBLE
            column.gravity = android.view.Gravity.START
            bubble.setBackgroundResource(R.drawable.sdk_bg_comment)
            header.visibility = View.VISIBLE
            val staff = author == null || author.isStaff()
            tvAuthor.text = author?.name ?: ctx.getString(R.string.sdk_support_fallback)
            tvRole.visibility = if (staff && author != null) View.VISIBLE else View.GONE
            tvBody.setTextColor(onSurface)
            AvatarBinder.bind(view, author)
        }
        tvBody.text = body
        tvBody.visibility = if (body.isBlank()) View.GONE else View.VISIBLE
        tvTime.text = createdAt?.let { ctx.relativeTime(it) }.orEmpty()
        tvTime.setTextColor(ctx.resolveThemeColor(com.google.android.material.R.attr.colorOnSurfaceVariant))

        if (attachments.isEmpty() || onOpenAttachment == null) {
            attachmentContainer.visibility = View.GONE
        } else {
            attachmentContainer.visibility = View.VISIBLE
            AttachmentGallery.render(attachmentContainer, attachments, columns = 2, onOpen = onOpenAttachment)
        }

        val who = if (isMine) ctx.getString(R.string.sdk_you) else tvAuthor.text
        view.contentDescription = "$who. $body. ${tvTime.text}"
    }
}

// ── Attachments ──────────────────────────────────────────────────────────────

/**
 * Renders saved attachments into [container]: images as a grid of square
 * thumbnails (tap → full-screen viewer), every other file as a download row
 * with its name and size.
 */
internal object AttachmentGallery {
    fun render(
        container: LinearLayout,
        attachments: List<Attachment>,
        columns: Int = 3,
        onOpen: (Attachment) -> Unit,
    ) {
        val ctx = container.context
        container.removeAllViews()
        container.orientation = LinearLayout.VERTICAL
        val inflater = LayoutInflater.from(ctx)
        val gap = ctx.dp(6)

        val (images, files) = attachments.partition {
            it.fileName.isImageFileName() || it.fileUrl.isImageFileName()
        }

        images.chunked(columns).forEachIndexed { rowIndex, chunk ->
            val row = LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT
                ).apply { if (rowIndex > 0) topMargin = gap }
            }
            for (i in 0 until columns) {
                val lp = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
                    .apply { if (i > 0) marginStart = gap }
                val item = chunk.getOrNull(i)
                if (item == null) {
                    row.addView(View(ctx), lp)
                    continue
                }
                val tile = inflater.inflate(R.layout.sdk_item_attachment, row, false)
                val thumb = tile.findViewById<ImageView>(R.id.ivThumb)
                thumb.load(absoluteAttachmentUrl(item.fileUrl)) {
                    crossfade(true)
                    error(R.drawable.sdk_ic_file)
                }
                tile.contentDescription = item.fileName
                tile.setOnClickListener { onOpen(item) }
                row.addView(tile, lp)
            }
            container.addView(row)
        }

        files.forEachIndexed { index, item ->
            val fileRow = inflater.inflate(R.layout.sdk_item_attachment_file, container, false)
            fileRow.findViewById<TextView>(R.id.tvFileName).text = item.fileName
            val meta = buildList {
                item.fileName.substringAfterLast('.', "").takeIf { it.isNotEmpty() && it.length <= 5 }
                    ?.let { add(it.uppercase()) }
                if (item.fileSize > 0) add(Formatter.formatShortFileSize(ctx, item.fileSize.toLong()))
            }.joinToString(" · ")
            fileRow.findViewById<TextView>(R.id.tvFileMeta).apply {
                text = meta
                visibility = if (meta.isEmpty()) View.GONE else View.VISIBLE
            }
            fileRow.contentDescription = listOf(item.fileName, meta).filter { it.isNotEmpty() }.joinToString(", ")
            fileRow.setOnClickListener { onOpen(item) }
            (fileRow.layoutParams as ViewGroup.MarginLayoutParams).topMargin =
                if (index == 0 && images.isEmpty()) 0 else gap
            container.addView(fileRow)
        }
    }
}

// ── Layout helpers ───────────────────────────────────────────────────────────

/** Max width of reading content on tablets / landscape; the rest becomes side margin. */
internal const val SDK_MAX_CONTENT_WIDTH_DP = 640

/**
 * Adds symmetric horizontal padding so this view's content never grows wider
 * than [maxDp] — keeps lists, forms and conversations readable on tablets
 * and foldables. Uses the window width, so it is right after any
 * configuration change (the activity is recreated).
 */
internal fun View.constrainContentWidth(maxDp: Int = SDK_MAX_CONTENT_WIDTH_DP) {
    val extraDp = ((resources.configuration.screenWidthDp - maxDp) / 2).coerceAtLeast(0)
    if (extraDp == 0) return
    val extra = context.dp(extraDp)
    setPaddingRelative(paddingStart + extra, paddingTop, paddingEnd + extra, paddingBottom)
}

/** Like [constrainContentWidth] but grows the side margins — for views that draw their own background. */
internal fun View.constrainWidthWithMargins(maxDp: Int = SDK_MAX_CONTENT_WIDTH_DP) {
    val extraDp = ((resources.configuration.screenWidthDp - maxDp) / 2).coerceAtLeast(0)
    if (extraDp == 0) return
    val lp = layoutParams as? ViewGroup.MarginLayoutParams ?: return
    val extra = context.dp(extraDp)
    lp.marginStart += extra
    lp.marginEnd += extra
    layoutParams = lp
}

/** Brand-colored pull-to-refresh spinner on a surface-colored disc (dark-mode friendly). */
internal fun androidx.swiperefreshlayout.widget.SwipeRefreshLayout.applySdkColors() {
    setColorSchemeColors(context.resolveThemeColor(androidx.appcompat.R.attr.colorPrimary))
    setProgressBackgroundColorSchemeColor(
        context.resolveThemeColor(com.google.android.material.R.attr.colorSurface)
    )
}

/**
 * Loading state for a primary button: keeps it in place (no layout jump),
 * disables it, swaps the label for "Sending…" and shows an inline spinner.
 */
internal fun com.google.android.material.button.MaterialButton.setSubmitting(
    submitting: Boolean,
    @androidx.annotation.StringRes idleText: Int,
) {
    // Stay in the brand color (a disabled-grey button reads as "unavailable");
    // just stop taps while the request runs.
    isClickable = !submitting
    if (submitting) {
        val spec = com.google.android.material.progressindicator.CircularProgressIndicatorSpec(
            context, null, 0,
            com.google.android.material.R.style.Widget_Material3_CircularProgressIndicator_ExtraSmall,
        )
        spec.indicatorColors = intArrayOf(currentTextColor)
        icon = com.google.android.material.progressindicator.IndeterminateDrawable
            .createCircularDrawable(context, spec)
        iconGravity = com.google.android.material.button.MaterialButton.ICON_GRAVITY_TEXT_START
        setText(R.string.sdk_sending)
    } else {
        icon = null
        setText(idleText)
    }
}
