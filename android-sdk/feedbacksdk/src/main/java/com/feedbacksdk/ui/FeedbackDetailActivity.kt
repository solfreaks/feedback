package com.feedbacksdk.ui

import com.google.android.material.dialog.MaterialAlertDialogBuilder
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.text.Editable
import android.text.TextWatcher
import android.view.View
import android.widget.ImageView
import android.widget.LinearLayout
import androidx.appcompat.widget.PopupMenu
import android.widget.TextView
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.enableEdgeToEdge
import androidx.appcompat.app.AppCompatActivity
import androidx.core.widget.NestedScrollView
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.feedbacksdk.FeedbackSDK
import com.feedbacksdk.R
import com.feedbacksdk.internal.ConnectivityMonitor
import com.feedbacksdk.internal.SdkResult
import com.feedbacksdk.internal.StatusBanner
import com.feedbacksdk.internal.UnreadStore
import com.feedbacksdk.internal.AttachmentGallery
import com.feedbacksdk.internal.MessageBinder
import com.feedbacksdk.internal.applySystemBarInsets
import com.feedbacksdk.internal.bindNeutralPill
import com.feedbacksdk.internal.bindStars
import com.feedbacksdk.internal.bindStatusPill
import com.feedbacksdk.internal.constrainContentWidth
import com.feedbacksdk.internal.categoryLabel
import com.feedbacksdk.internal.ratingLabel
import com.feedbacksdk.internal.relativeTime
import com.feedbacksdk.internal.uriToCacheFile
import com.feedbacksdk.models.Attachment
import com.feedbacksdk.models.FeedbackDetail
import com.feedbacksdk.models.FeedbackReply
import com.google.android.material.appbar.AppBarLayout
import com.google.android.material.appbar.MaterialToolbar
import com.google.android.material.textfield.TextInputEditText
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Locale

class FeedbackDetailActivity : AppCompatActivity() {

    private lateinit var stars: List<ImageView>
    private lateinit var starsRow: LinearLayout
    private lateinit var tvRatingLabel: TextView
    private lateinit var tvStatus: TextView
    private lateinit var tvCategory: TextView
    private lateinit var tvDate: TextView
    private lateinit var tvComment: TextView
    private lateinit var commentDivider: View
    private lateinit var tvAttachmentsHeader: TextView
    private lateinit var attachmentsContainer: LinearLayout
    private lateinit var repliesContainer: LinearLayout
    private lateinit var emptyReplies: View
    private lateinit var progressBar: View
    private lateinit var errorState: View
    private lateinit var contentScroll: NestedScrollView
    private var hasLoaded = false

    private lateinit var replyComposer: LinearLayout
    private lateinit var editReply: TextInputEditText
    private lateinit var btnAttach: View
    private lateinit var btnSendReply: View
    private lateinit var rvPending: RecyclerView
    private val pendingFiles = mutableListOf<java.io.File>()
    private lateinit var pendingAdapter: PendingAttachmentAdapter
    private var sendingReply = false

    private val pickAttachment = registerForActivityResult(
        ActivityResultContracts.GetMultipleContents()
    ) { uris ->
        if (uris.isEmpty()) return@registerForActivityResult
        lifecycleScope.launch {
            uris.forEach { uri -> uriToCacheFile(uri)?.let { pendingFiles.add(it) } }
            refreshPending()
        }
    }

    private var feedbackId: String = ""
    private var currentFeedback: FeedbackDetail? = null
    private lateinit var toolbar: MaterialToolbar
    private lateinit var statusBanner: LinearLayout
    private var lastLoadFailed = false
    private val connectivityListener = ConnectivityMonitor.Listener { online ->
        runOnUiThread { refreshBanner(online) }
    }

    private val editWindowMs = 24L * 60L * 60L * 1000L

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setTheme(R.style.FeedbackSDK_Theme)
        setContentView(R.layout.sdk_activity_feedback_detail)

        feedbackId = intent.getStringExtra("feedback_id") ?: run { finish(); return }

        val appBar = findViewById<AppBarLayout>(R.id.appBar)
        toolbar = findViewById(R.id.toolbar)
        toolbar.setNavigationOnClickListener { finish() }
        applySystemBarInsets(topView = appBar, bottomView = findViewById(R.id.replyComposer))

        contentScroll = findViewById(R.id.contentScroll)
        contentScroll.constrainContentWidth()
        findViewById<View>(R.id.replyComposer).constrainContentWidth()

        stars = listOf(
            findViewById(R.id.star1),
            findViewById(R.id.star2),
            findViewById(R.id.star3),
            findViewById(R.id.star4),
            findViewById(R.id.star5),
        )
        starsRow = findViewById(R.id.starsRow)
        tvRatingLabel = findViewById(R.id.tvRatingLabel)
        tvStatus = findViewById(R.id.tvStatus)
        tvCategory = findViewById(R.id.tvCategory)
        tvDate = findViewById(R.id.tvDate)
        tvComment = findViewById(R.id.tvComment)
        commentDivider = findViewById(R.id.commentDivider)
        tvAttachmentsHeader = findViewById(R.id.tvAttachmentsHeader)
        attachmentsContainer = findViewById(R.id.attachmentsContainer)
        repliesContainer = findViewById(R.id.repliesContainer)
        emptyReplies = findViewById(R.id.emptyReplies)
        progressBar = findViewById(R.id.progressBar)
        errorState = findViewById(R.id.errorState)
        errorState.findViewById<View>(R.id.btnErrorRetry).setOnClickListener { loadFeedback() }
        statusBanner = findViewById(R.id.statusBanner)
        ConnectivityMonitor.addListener(connectivityListener)

        replyComposer = findViewById(R.id.replyComposer)
        editReply = findViewById(R.id.editReply)
        btnAttach = findViewById(R.id.btnAttach)
        btnSendReply = findViewById(R.id.btnSendReply)
        rvPending = findViewById(R.id.rvPendingAttachments)
        pendingAdapter = PendingAttachmentAdapter(pendingFiles) { position ->
            pendingFiles.removeAt(position)
            refreshPending()
        }
        rvPending.layoutManager = LinearLayoutManager(this, RecyclerView.HORIZONTAL, false)
        rvPending.adapter = pendingAdapter

        editReply.addTextChangedListener(object : TextWatcher {
            override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
            override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
            override fun afterTextChanged(s: Editable?) { refreshSendButton() }
        })
        btnAttach.setOnClickListener { pickAttachment.launch("*/*") }
        btnSendReply.setOnClickListener { sendReply() }
        refreshSendButton()

        loadFeedback()
    }

    private fun refreshOverflow() {
        toolbar.menu.clear()
        val fb = currentFeedback ?: return
        val me = FeedbackSDK.currentUser ?: return
        if (fb.user?.id != me.id) return
        if (!isWithinWindow(fb.createdAt, editWindowMs)) return

        toolbar.inflateMenu(R.menu.sdk_feedback_detail_menu)
        toolbar.setOnMenuItemClickListener { item ->
            if (item.itemId == R.id.action_feedback_overflow) { showOverflowPopup(); true }
            else false
        }
    }

    private fun showOverflowPopup() {
        val anchor = toolbar.findViewById<View>(R.id.action_feedback_overflow) ?: toolbar
        val popup = PopupMenu(this, anchor)
        popup.menu.add(0, 1, 0, R.string.sdk_edit)
        popup.menu.add(0, 2, 1, R.string.sdk_delete)
        popup.setOnMenuItemClickListener { item ->
            when (item.itemId) {
                1 -> { showEditSheet(); true }
                2 -> { confirmDelete(); true }
                else -> false
            }
        }
        popup.show()
    }

    private fun isWithinWindow(createdAtIso: String, windowMs: Long): Boolean {
        return try {
            val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.getDefault())
            fmt.timeZone = java.util.TimeZone.getTimeZone("UTC")
            val created = fmt.parse(createdAtIso.substringBefore('.'))?.time ?: return false
            System.currentTimeMillis() - created < windowMs
        } catch (_: Exception) { false }
    }

    private fun confirmDelete() {
        MaterialAlertDialogBuilder(this)
            .setMessage(R.string.sdk_delete_feedback_confirm)
            .setPositiveButton(R.string.sdk_delete) { _, _ -> performDelete() }
            .setNegativeButton(R.string.sdk_cancel_edit, null)
            .show()
    }

    private fun performDelete() {
        val fb = currentFeedback ?: return
        lifecycleScope.launch {
            when (val r = FeedbackSDK.deleteFeedback(fb.id)) {
                is SdkResult.Success -> {
                    Toast.makeText(this@FeedbackDetailActivity, R.string.sdk_feedback_deleted, Toast.LENGTH_SHORT).show()
                    setResult(RESULT_OK)
                    finish()
                }
                is SdkResult.Error -> Toast.makeText(this@FeedbackDetailActivity, r.message, Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun showEditSheet() {
        val fb = currentFeedback ?: return
        val sheet = layoutInflater.inflate(R.layout.sdk_edit_feedback_sheet, null)
        val starViews = listOf<ImageView>(
            sheet.findViewById(R.id.star1),
            sheet.findViewById(R.id.star2),
            sheet.findViewById(R.id.star3),
            sheet.findViewById(R.id.star4),
            sheet.findViewById(R.id.star5),
        )
        val editComment = sheet.findViewById<TextInputEditText>(R.id.editComment)
        editComment.setText(fb.comment ?: "")
        var rating = fb.rating

        fun paintStars() {
            starViews.forEachIndexed { i, iv ->
                iv.setImageResource(if (i < rating) R.drawable.sdk_ic_star_filled else R.drawable.sdk_ic_star_outline)
            }
        }
        paintStars()
        starViews.forEachIndexed { i, iv ->
            iv.contentDescription = getString(R.string.sdk_star_rating_label, i + 1)
            iv.setOnClickListener { rating = i + 1; paintStars() }
        }

        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.sdk_edit)
            .setView(sheet)
            .setPositiveButton(R.string.sdk_save) { _, _ ->
                val newComment = editComment.text?.toString()?.trim().orEmpty()
                lifecycleScope.launch {
                    when (val r = FeedbackSDK.editFeedback(
                        feedbackId = fb.id,
                        rating = if (rating != fb.rating) rating else null,
                        comment = if (newComment != (fb.comment ?: "")) newComment else null,
                    )) {
                        is SdkResult.Success -> {
                            Toast.makeText(this@FeedbackDetailActivity, R.string.sdk_feedback_updated, Toast.LENGTH_SHORT).show()
                            loadFeedback()
                        }
                        is SdkResult.Error -> Toast.makeText(this@FeedbackDetailActivity, r.message, Toast.LENGTH_LONG).show()
                    }
                }
            }
            .setNegativeButton(R.string.sdk_cancel_edit, null)
            .show()
    }

    private fun loadFeedback(scrollToBottom: Boolean = false) {
        lifecycleScope.launch {
            if (!hasLoaded) {
                progressBar.visibility = View.VISIBLE
                errorState.visibility = View.GONE
            }
            when (val result = FeedbackSDK.getFeedback(feedbackId)) {
                is SdkResult.Success -> {
                    progressBar.visibility = View.GONE
                    errorState.visibility = View.GONE
                    contentScroll.visibility = View.VISIBLE
                    hasLoaded = true
                    val feedback = result.data
                    currentFeedback = feedback
                    refreshOverflow()
                    UnreadStore.markFeedbackSeen(feedback.id, feedback.replies.size)

                    bindStars(starsRow, stars, feedback.rating)
                    tvRatingLabel.text = ratingLabel(feedback.rating)
                    tvStatus.bindStatusPill(feedback.status)
                    tvCategory.bindNeutralPill(categoryLabel(feedback.category))
                    // "3d ago · Pixel 8 · Android 15 · v4.2.1" — device context the user sent.
                    tvDate.text = listOfNotNull(
                        relativeTime(feedback.createdAt),
                        feedback.deviceType?.takeIf { it.isNotBlank() },
                        feedback.osVersion?.takeIf { it.isNotBlank() },
                        feedback.appVersion?.takeIf { it.isNotBlank() }?.let { if (it.first().isDigit()) "v$it" else it },
                    ).joinToString(" · ")

                    val comment = feedback.comment?.trim().orEmpty()
                    tvComment.visibility = if (comment.isEmpty()) View.GONE else View.VISIBLE
                    tvComment.text = comment
                    renderAttachments(feedback.attachments)
                    commentDivider.visibility =
                        if (comment.isEmpty() && feedback.attachments.isEmpty()) View.GONE else View.VISIBLE

                    repliesContainer.removeAllViews()
                    if (feedback.replies.isEmpty()) {
                        emptyReplies.visibility = View.VISIBLE
                    } else {
                        emptyReplies.visibility = View.GONE
                        feedback.replies.forEach { addReplyView(it) }
                    }

                    val me = FeedbackSDK.currentUser
                    replyComposer.visibility =
                        if (me != null && feedback.user?.id == me.id) View.VISIBLE else View.GONE

                    lastLoadFailed = false
                    refreshBanner(ConnectivityMonitor.isOnline)

                    if (scrollToBottom) {
                        contentScroll.post { contentScroll.fullScroll(View.FOCUS_DOWN) }
                    }
                }
                is SdkResult.Error -> {
                    progressBar.visibility = View.GONE
                    lastLoadFailed = true
                    if (!hasLoaded) {
                        errorState.visibility = View.VISIBLE
                        StatusBanner.hide(statusBanner)
                    } else {
                        refreshBanner(ConnectivityMonitor.isOnline)
                    }
                }
            }
        }
    }

    private fun refreshBanner(online: Boolean) {
        when {
            !online -> StatusBanner.showOffline(statusBanner)
            lastLoadFailed -> StatusBanner.showError(statusBanner) { loadFeedback() }
            else -> StatusBanner.hide(statusBanner)
        }
    }

    override fun onDestroy() {
        ConnectivityMonitor.removeListener(connectivityListener)
        super.onDestroy()
    }

    private fun renderAttachments(attachments: List<Attachment>) {
        val visible = if (attachments.isEmpty()) View.GONE else View.VISIBLE
        tvAttachmentsHeader.visibility = visible
        attachmentsContainer.visibility = visible
        if (attachments.isEmpty()) return
        AttachmentGallery.render(attachmentsContainer, attachments) { openAttachment(it) }
    }

    private fun openAttachment(attachment: Attachment) {
        startActivity(
            Intent(this, AttachmentViewerActivity::class.java).apply {
                putExtra(AttachmentViewerActivity.EXTRA_URL, attachment.fileUrl)
                putExtra(AttachmentViewerActivity.EXTRA_NAME, attachment.fileName)
            }
        )
    }

    private fun addReplyView(reply: FeedbackReply) {
        val view = layoutInflater.inflate(R.layout.sdk_item_comment, repliesContainer, false)
        val mine = FeedbackSDK.currentUser?.id?.let { it == reply.user?.id } == true
        MessageBinder.bind(
            view, reply.user, reply.body, reply.createdAt, mine,
            attachments = reply.attachments.orEmpty(),
            onOpenAttachment = { openAttachment(it) },
        )
        view.setOnLongClickListener { copyToClipboard(reply.body); true }
        repliesContainer.addView(view)
    }

    private fun refreshPending() {
        pendingAdapter.notifyDataSetChanged()
        rvPending.visibility = if (pendingFiles.isEmpty()) View.GONE else View.VISIBLE
        refreshSendButton()
    }

    private fun refreshSendButton() {
        btnSendReply.isEnabled = !sendingReply && !editReply.text.isNullOrBlank()
        btnAttach.isEnabled = !sendingReply
    }

    private fun sendReply() {
        if (sendingReply) return
        val text = editReply.text?.toString()?.trim().orEmpty()
        if (text.isEmpty()) {
            Toast.makeText(this, R.string.sdk_reply_empty, Toast.LENGTH_SHORT).show()
            return
        }
        sendingReply = true
        refreshSendButton()

        lifecycleScope.launch {
            val files = pendingFiles.toList()
            when (val r = FeedbackSDK.sendFeedbackReply(feedbackId, text, files)) {
                is SdkResult.Success -> {
                    editReply.setText("")
                    files.forEach { runCatching { it.delete() } }
                    pendingFiles.clear()
                    refreshPending()
                    loadFeedback(scrollToBottom = true)
                }
                is SdkResult.Error -> {
                    Toast.makeText(this@FeedbackDetailActivity, r.message, Toast.LENGTH_LONG).show()
                }
            }
            sendingReply = false
            refreshSendButton()
        }
    }

    private fun copyToClipboard(text: String) {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText(null, text))
        Toast.makeText(this, R.string.sdk_copied, Toast.LENGTH_SHORT).show()
    }


}
