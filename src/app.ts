import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import authRoutes from "./routes/public/auth.routes";
import dashboardRoutes from "./routes/private/dashboard.routes";
import onboardingRoutes from "./routes/private/onboarding.routes";
import masterdataRoutes from "./routes/private/masterdata.routes";
import usersRoutes from "./routes/private/users.routes";
import urlsRoutes from "./routes/private/urls.routes";
import commonRoutes from "./routes/private/common.routes";
import cookieParser from "cookie-parser";
import { errorHandler } from "./middlewares/error.middleware";

const app = express();

// Middleware
app.use(cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
}));

app.use(express.json());

// Middleware to handle JSON parsing errors gracefully
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err instanceof SyntaxError && "status" in err && err.status === 400 && "body" in err) {
        return res.status(400).json({ message: "Invalid JSON payload sent in the request body." });
    }
    next(err);
});

app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(helmet());
app.use(morgan("dev"));

// Basic health check route
app.get("/health", (req, res) => {
    res.status(200).json({ status: "OK", message: "Service is running" });
});

// Add other routes here later
app.use("/api/auth", authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/onboarding", onboardingRoutes);
app.use("/api/master-data", masterdataRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/auth-matrix/urls", urlsRoutes);
app.use("/api/common", commonRoutes);

// Global Error Handler Middleware (must be the last middleware)
app.use(errorHandler);

export default app;
