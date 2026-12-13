import { useCallback, useEffect, useState } from "react";

export interface AttachmentItem {
  id: string;
  fileUrl: string;
  fileName: string;
  fileSize: number;
}

const IMAGE_EXTENSIONS = ["jpg", "jpeg", "png", "gif", "webp", "bmp"];

function isImageFile(fileName: string) {
  const ext = fileName.split(".").pop()?.toLowerCase() || "";
  return IMAGE_EXTENSIONS.includes(ext);
}

/** Uploads from the SDK are prefixed with a UUID ("af38bf9a-…_Screenshot.jpg"); hide it. */
function displayFileName(fileName: string) {
  return fileName.replace(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[_-]/i, "");
}

function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const fileHref = (a: AttachmentItem) => `/api${a.fileUrl}`;

function PaperclipIcon({ className }: { className: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
    </svg>
  );
}

function Lightbox({ images, index, onClose, onNavigate }: {
  images: AttachmentItem[];
  index: number;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const current = images[index];
  const hasMany = images.length > 1;
  const prev = useCallback(() => onNavigate((index - 1 + images.length) % images.length), [index, images.length, onNavigate]);
  const next = useCallback(() => onNavigate((index + 1) % images.length), [index, images.length, onNavigate]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft" && hasMany) prev();
      else if (e.key === "ArrowRight" && hasMany) next();
    };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose, prev, next, hasMany]);

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col bg-gray-950/90 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of ${displayFileName(current.fileName)}`}
      onClick={onClose}
    >
      {/* Top bar */}
      <div className="flex items-center gap-3 px-4 py-3 text-white" onClick={(e) => e.stopPropagation()}>
        <p className="flex-1 min-w-0 truncate text-sm font-medium" title={current.fileName}>
          {displayFileName(current.fileName)}
          <span className="ml-2 text-xs text-white/50">{formatFileSize(current.fileSize)}</span>
          {hasMany && <span className="ml-2 text-xs text-white/50">{index + 1} / {images.length}</span>}
        </p>
        <a
          href={fileHref(current)}
          download={displayFileName(current.fileName)}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 transition-colors"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Download
        </a>
        <a
          href={fileHref(current)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center rounded-lg px-3 py-1.5 text-xs font-medium bg-white/10 hover:bg-white/20 transition-colors"
        >
          Open original
        </a>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 hover:bg-white/10 transition-colors"
          aria-label="Close preview"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Image */}
      <div className="relative flex-1 min-h-0 flex items-center justify-center px-4 pb-6">
        {hasMany && (
          <button
            onClick={(e) => { e.stopPropagation(); prev(); }}
            className="absolute left-4 rounded-full p-2 text-white bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Previous image"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
        )}
        <img
          key={current.id}
          src={fileHref(current)}
          alt={displayFileName(current.fileName)}
          className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        />
        {hasMany && (
          <button
            onClick={(e) => { e.stopPropagation(); next(); }}
            className="absolute right-4 rounded-full p-2 text-white bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Next image"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Attachments with inline previews: images render as thumbnails that open in a
 * lightbox (arrow keys / Esc), other files render as download chips.
 * `compact` is for attachments inside comments/replies.
 */
export default function AttachmentList({ attachments, compact = false }: {
  attachments: AttachmentItem[];
  compact?: boolean;
}) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const images = attachments.filter((a) => isImageFile(a.fileName));
  const files = attachments.filter((a) => !isImageFile(a.fileName));
  const close = useCallback(() => setOpenIndex(null), []);

  if (attachments.length === 0) return null;

  const thumbSize = compact ? "h-20 w-20" : "h-28 w-28 sm:h-32 sm:w-32";

  return (
    <div className="space-y-2">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((a, i) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setOpenIndex(i)}
              className={`group relative ${thumbSize} overflow-hidden rounded-lg border border-gray-200 bg-gray-100 hover:border-pine-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-pine-500 transition-colors`}
              title={displayFileName(a.fileName)}
              aria-label={`Preview ${displayFileName(a.fileName)}`}
            >
              <img
                src={fileHref(a)}
                alt={displayFileName(a.fileName)}
                loading="lazy"
                className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              />
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-1.5 pb-1 pt-4 text-left text-[10px] font-medium text-white opacity-0 group-hover:opacity-100 transition-opacity truncate">
                {formatFileSize(a.fileSize)}
              </span>
            </button>
          ))}
        </div>
      )}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((a) => (
            <a
              key={a.id}
              href={fileHref(a)}
              download={displayFileName(a.fileName)}
              title={a.fileName}
              className={`inline-flex max-w-full items-center gap-2 rounded-lg bg-pine-50 border border-pine-100 hover:bg-pine-100 transition-colors ${compact ? "px-2.5 py-1 text-xs" : "px-3 py-2 text-sm"}`}
            >
              <PaperclipIcon className={compact ? "w-3 h-3 text-pine-500 flex-shrink-0" : "w-4 h-4 text-pine-500 flex-shrink-0"} />
              <span className="truncate font-medium text-pine-700">{displayFileName(a.fileName)}</span>
              <span className="flex-shrink-0 text-xs text-pine-400">{formatFileSize(a.fileSize)}</span>
            </a>
          ))}
        </div>
      )}

      {openIndex !== null && images[openIndex] && (
        <Lightbox images={images} index={openIndex} onClose={close} onNavigate={setOpenIndex} />
      )}
    </div>
  );
}
