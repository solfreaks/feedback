import path from "path";

// Placeholder values that ship in docs/examples — never acceptable as a real secret.
const PLACEHOLDER_SECRETS = new Set([
  "change-this-secret",
  "your-jwt-secret-change-this",
  "generate-a-strong-random-secret",
]);

function requireJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || PLACEHOLDER_SECRETS.has(secret)) {
    throw new Error(
      "JWT_SECRET is missing or set to a placeholder. Set a strong random value in server/.env, e.g.\n" +
        "  node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\""
    );
  }
  if (secret.length < 32) {
    console.warn("[config] JWT_SECRET is shorter than 32 characters — consider a longer random secret.");
  }
  return secret;
}

export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  googleClientId: process.env.GOOGLE_CLIENT_ID || "",
  jwtSecret: requireJwtSecret(),
  jwtExpiresIn: "7d",
  smtp: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "noreply@feedback.app",
  },
  uploadDir: process.env.UPLOAD_DIR || path.join(__dirname, "..", "uploads"),
  slaHours: {
    critical: 4,
    high: 24,
    medium: 72,
    low: 168,
  },
};
