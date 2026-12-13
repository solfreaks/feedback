import multer from "multer";
import path from "path";
import crypto from "crypto";
import { config } from "../config";

/**
 * Extensions a browser could execute or render as active content (HTML/SVG/XML
 * can carry scripts — stored XSS if served from our origin), plus executables.
 */
const BLOCKED_EXTENSIONS = new Set([
  ".html", ".htm", ".xhtml", ".shtml", ".mht", ".mhtml",
  ".svg", ".svgz", ".xml", ".xsl", ".xslt",
  ".js", ".mjs", ".cjs", ".hta", ".swf",
  ".php", ".phtml", ".asp", ".aspx", ".jsp", ".cgi", ".pl", ".py",
  ".sh", ".bat", ".cmd", ".ps1", ".vbs", ".exe", ".dll", ".msi", ".com", ".scr", ".jar",
]);

/** Raster images that are safe to display inline. Exported for the static file server. */
export const INLINE_IMAGE_EXTENSIONS = new Set([
  ".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp", ".heic", ".heif", ".ico",
]);

export class UploadRejectedError extends Error {
  status = 400;
}

const storage = multer.diskStorage({
  destination: config.uploadDir,
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString("hex")}${ext}`);
  },
});

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

/** General attachments: any file type except active content / executables. */
export const attachmentUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (
      BLOCKED_EXTENSIONS.has(ext) ||
      mime.includes("html") ||
      mime.includes("svg") ||
      mime.includes("javascript")
    ) {
      return cb(new UploadRejectedError(`File type not allowed: ${ext || mime || "unknown"}`));
    }
    cb(null, true);
  },
});

/** Raster images only (icons, avatars). */
export const imageUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const mime = (file.mimetype || "").toLowerCase();
    if (!INLINE_IMAGE_EXTENSIONS.has(ext) || !mime.startsWith("image/") || mime.includes("svg")) {
      return cb(new UploadRejectedError("Only PNG, JPEG, GIF, WebP, BMP, HEIC or ICO images are allowed"));
    }
    cb(null, true);
  },
});
