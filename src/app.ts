import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./routes/public/auth.routes";
import publicRecruitmentRoutes from "./routes/public/recruitment.routes";
import publicCandidateRoutes from "./routes/public/candidate.routes";
import dashboardRoutes from "./routes/private/dashboard.routes";
import onboardingRoutes from "./routes/private/onboarding.routes";
import masterdataRoutes from "./routes/private/masterdata.routes";
import usersRoutes from "./routes/private/users.routes";
import urlsRoutes from "./routes/private/urls.routes";
import commonRoutes from "./routes/private/common.routes";
import recruitmentRoutes from "./routes/private/recruitment.routes";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/error.middleware";
import { csrfMiddleware } from "./middlewares/csrf.middleware";
import rateLimit from "express-rate-limit";
import hpp from "hpp";
import { xssMiddleware } from "./middlewares/xss.middleware";

const app = express();

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
}));

// Allow larger JSON payloads strictly for dashboard link document uploads (max 5 MB file -> ~7 MB base64)
const defaultJsonParser = express.json();
const uploadJsonParser = express.json({ limit: "8mb" });
app.use((req, res, next) => {
    if (
        req.path.startsWith("/api/recruitment/dashboard-links") ||
        req.path.startsWith("/api/public/candidate")
    ) {
        return uploadJsonParser(req, res, next);
    }
    return defaultJsonParser(req, res, next);
});

// Middleware to handle JSON parsing errors gracefully
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && "status" in err && err.status === 400 && "body" in err) {
        return res.status(400).json({ message: "Invalid JSON payload sent in the request body." });
    }
    next(err);
});

app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Apply helmet with explicit API-focused security headers
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'none'"], // API doesn't need to load any assets
        },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" }, // Ensure frontend on different port can read responses
    strictTransportSecurity: {
        maxAge: 31536000, // 1 year in seconds
        includeSubDomains: true,
        preload: true,
    },
    xFrameOptions: { action: "deny" }, // APIs should never be embedded in iframes
    xPoweredBy: false, // Disable the X-Powered-By header (already disabled by default in Helmet, but good to be explicit)
}));

app.use(morgan("dev"));

// Prevent Cross-Site Scripting (XSS) by sanitizing user input
app.use(xssMiddleware);

// Prevent HTTP Parameter Pollution
app.use(hpp());

// Global Rate Limiter: 10000 requests per 15 minutes
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10000,
    message: { message: "Too many requests from this IP, please try again after 15 minutes." }
});
app.use(globalLimiter);

// Basic health check route
app.get("/health", (req, res) => {
    res.status(200).json({ status: "OK", message: "Service is running" });
});

// Public routes
app.use("/api/auth", authRoutes);
app.use("/api/public/recruitment", publicRecruitmentRoutes);
app.use("/api/public/candidate", publicCandidateRoutes);

// Apply CSRF protection to all private routes
app.use(csrfMiddleware);

app.use("/api/dashboard", dashboardRoutes);
app.use("/api/onboarding", onboardingRoutes);
app.use("/api/master-data", masterdataRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/auth-matrix/urls", urlsRoutes);
app.use("/api/common", commonRoutes);
app.use("/api/recruitment", recruitmentRoutes);

// Global Error Handler Middleware (must be the last middleware)
app.use(errorHandler);

export default app;
