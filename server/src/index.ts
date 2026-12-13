import "dotenv/config";
import dns from "dns";
dns.setDefaultResultOrder("ipv4first");

import express from "express";
import cors from "cors";
import helmet from "helmet";
import multer from "multer";
import path from "path";
import { createServer } from "http";
import { config } from "./config";
import { setupWebSocket } from "./websocket";
import authRoutes from "./routes/auth";
import ticketRoutes from "./routes/tickets";
import feedbackRoutes from "./routes/feedback";
import adminRoutes from "./routes/admin";
import notificationRoutes from "./routes/notifications";
import deviceTokenRoutes from "./routes/device-tokens";
import summaryRoutes from "./routes/summary";
import announcementRoutes from "./routes/announcements";
import { INLINE_IMAGE_EXTENSIONS, UploadRejectedError } from "./utils/upload";

const app = express();
const server = createServer(app);

// Setup WebSocket
setupWebSocket(server);

// Behind Nginx on the same host: trust loopback so req.ip is the real client IP
// (needed for per-IP login rate limiting). Override with TRUST_PROXY if needed.
app.set("trust proxy", process.env.TRUST_PROXY ?? "loopback");

app.use(
  helmet({
    // Uploaded images/icons are embedded by the admin panel and in emails.
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// CORS: the admin panel is served from the same origin as the API (via Nginx /api),
// and mobile apps don't send an Origin header, so cross-origin browser access is
// off by default. Allow specific origins with CORS_ORIGINS="https://a.com,https://b.com".
const corsOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);
app.use(cors({ origin: corsOrigins.length > 0 ? corsOrigins : false }));

app.use(express.json());

// Uploaded files are user-controlled: never let the browser sniff or execute them.
// Only raster images render inline; everything else is forced to download.
app.use(
  "/uploads",
  (_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
    next();
  },
  express.static(path.resolve(config.uploadDir), {
    setHeaders: (res, filePath) => {
      if (!INLINE_IMAGE_EXTENSIONS.has(path.extname(filePath).toLowerCase())) {
        res.setHeader("Content-Disposition", "attachment");
      }
    },
  })
);

// Routes
app.use("/auth", authRoutes);
app.use("/tickets", ticketRoutes);
app.use("/feedbacks", feedbackRoutes);
app.use("/admin", adminRoutes);
app.use("/notifications", notificationRoutes);
app.use("/device-tokens", deviceTokenRoutes);
app.use("/summary", summaryRoutes);
app.use("/announcements", announcementRoutes);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Error handler — turns upload rejections into 400s instead of HTML 500 pages
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (res.headersSent) return next(err);
  if (err instanceof UploadRejectedError) {
    return res.status(400).json({ error: err.message });
  }
  if (err instanceof multer.MulterError) {
    const message = err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 10MB)" : err.message;
    return res.status(400).json({ error: message });
  }
  // e.g. malformed JSON body from express.json() carries status 400
  const status = err?.status ?? err?.statusCode;
  if (typeof status === "number" && status >= 400 && status < 500) {
    return res.status(status).json({ error: err.message || "Bad request" });
  }
  console.error("Unhandled error:", err);
  return res.status(500).json({ error: "Internal server error" });
});

server.listen(config.port, () => {
  console.log(`Feedback server running on port ${config.port}`);
});

export default app;
