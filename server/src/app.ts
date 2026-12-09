import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import dotenv from "dotenv";
import helmet from "helmet";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import path from "path";
import v2AuthRoutes from "./routes/v2/auth";
import v2ProductsRouter from "./routes/v2/products";
import v2UsersRouter from "./routes/v2/users";
import v2AuditRouter from "./routes/v2/audit";
import v2BasketRouter from "./routes/v2/basket";
import v2BlogRouter from "./routes/v2/blog";
import v2NotificationsRouter from "./routes/v2/notifications";
import v2ReviewsRouter from "./routes/v2/reviews";
import v2ReportsRouter from "./routes/v2/reports";
import v2PaymentsRouter from "./routes/v2/payments";
import healthRouter from "./routes/health";
import { originGuard } from "./ts-common/origin-guard";
import { createContactRouter } from "./routes/v2/contact";

dotenv.config();

export function createApp() {
  const app = express();

  // Parse and validate CORS origins
  const parseOrigins = () => {
    const originsStr = process.env.CORS_ORIGIN || "http://localhost:3000";
    return originsStr
      .split(",")
      .map(origin => origin.trim())
      .filter(origin => {
        try {
          new URL(origin);
          return true;
        } catch {
          console.error(`Invalid CORS origin: ${origin}`);
          return false;
        }
      });
  };

  // Behind the Cloudflare tunnel, trust one proxy hop so req.ip is the client
  app.set("trust proxy", 1);
  app.use(originGuard);
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use("/health", healthRouter);
  app.use(cookieParser());
  app.use(
    cors({
      origin: parseOrigins(),
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 3600
    })
  );
  // Webhook signatures are checked against the exact bytes, so keep this body raw (before express.json)
  app.use("/api/v2/payments/webhook", express.raw({ type: "*/*", limit: "100kb" }));
  app.use("/api/payments/webhook", express.raw({ type: "*/*", limit: "100kb" }));
  app.use(express.json({ limit: "100kb" }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    message: { error: "Too many attempts, please try again later" }
  });
  const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    message: { error: "Too many sign-up attempts, please try again later" }
  });
  const resendVerificationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    message: { error: "Too many verification requests, please try again later" }
  });

  // Counts only failed logins, per IP + email, so guessing one account is throttled
  const failedLoginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    skip: () => process.env.NODE_ENV === "test",
    keyGenerator: (req) =>
      `${ipKeyGenerator(req.ip ?? "")}|${String(req.body?.email ?? "").toLowerCase()}`,
    message: { error: "Too many failed login attempts, please try again later" }
  });

  app.use("/api/auth/login", failedLoginLimiter);
  app.use("/api/v2/auth/login", failedLoginLimiter);
  app.use("/api/auth/register", registerLimiter);
  app.use("/api/v2/auth/register", registerLimiter);
  app.use("/api/auth/login", authLimiter);
  app.use("/api/v2/auth/login", authLimiter);
  app.use("/api/auth/verify-password", authLimiter);
  app.use("/api/v2/auth/verify-password", authLimiter);
  app.use("/api/auth/verify-email", authLimiter);
  app.use("/api/v2/auth/verify-email", authLimiter);
  app.use("/api/auth/resend-verification", resendVerificationLimiter);
  app.use("/api/v2/auth/resend-verification", resendVerificationLimiter);

  app.use("/api/products", v2ProductsRouter);
  app.use("/api/v2/products", v2ProductsRouter);
  app.use("/api/users", v2UsersRouter);
  app.use("/api/v2/users", v2UsersRouter);
  app.use("/api/auth", v2AuthRoutes);
  app.use("/api/v2/auth", v2AuthRoutes);
  app.use("/api/audit", v2AuditRouter);
  app.use("/api/v2/audit", v2AuditRouter);
  app.use("/api/basket", v2BasketRouter);
  app.use("/api/v2/basket", v2BasketRouter);
  app.use("/api/blog", v2BlogRouter);
  app.use("/api/v2/blog", v2BlogRouter);
  app.use("/api/notifications", v2NotificationsRouter);
  app.use("/api/v2/notifications", v2NotificationsRouter);
  app.use("/api/reviews", v2ReviewsRouter);
  app.use("/api/v2/reviews", v2ReviewsRouter);
  app.use("/api/reports", v2ReportsRouter);
  app.use("/api/v2/reports", v2ReportsRouter);
  app.use("/api/payments", v2PaymentsRouter);
  app.use("/api/v2/payments", v2PaymentsRouter);
  const contactRouter = createContactRouter();
  app.use("/api/contact", contactRouter);
  app.use("/api/v2/contact", contactRouter);

  app.use(
    "/images",
    express.static(path.join(__dirname, "../../client/public/images"))
  );

  return app;
}

const app = createApp();

export default app;
