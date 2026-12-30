import express, { NextFunction, Request, Response } from "express";

import { connectDatabase } from "./config/db.js";
import { requireApiAuth } from "./middleware/auth.js";
import authRoutes from "./routes/auth.js";
import dashboardRoutes from "./routes/dashboard.js";
import expenseRoutes from "./routes/expenses.js";
import loanRoutes from "./routes/loans.js";
import workEntryRoutes from "./routes/workEntries.js";

const app = express();

app.set("trust proxy", 1);

app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;

  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
  } else {
    res.setHeader("Access-Control-Allow-Origin", "*");
  }

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET,POST,PUT,PATCH,DELETE,OPTIONS",
  );
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With",
  );

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
});

app.use(express.json());

// Public health checks — no auth, no DB.
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

app.get("/health", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

// ================================
// API Routes (auth required unless public allowlist)
// ================================

app.get("/api/health", (_req: Request, res: Response) => {
  res.json({ status: "ok" });
});

// Everything below needs the database.
app.use("/api", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    console.error("Database connection failed:", error);
    res.status(503).json({ message: "Database unavailable. Try again shortly." });
  }
});
app.use("/api", requireApiAuth);

app.use("/api/auth", authRoutes);
app.use("/api/work-logs", workEntryRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/loans", loanRoutes);
app.use("/api/dashboard", dashboardRoutes);

app.use((_req: Request, res: Response) => {
  res.status(404).json({ message: "Not found." });
});

// Malformed JSON and anything a route did not handle: answer in JSON, not HTML.
app.use(
  (
    error: Error & { status?: number },
    _req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (res.headersSent) return next(error);
    const status = error.status && error.status < 500 ? error.status : 500;
    if (status === 500) console.error("Unhandled error:", error);
    res.status(status).json({
      message: status === 500 ? "Internal server error." : "Invalid request.",
    });
  },
);

export default app;
