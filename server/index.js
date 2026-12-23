import "dotenv/config";
import express from "express";
import cors from "cors";
import crypto from "node:crypto";
import { bootstrapDatabase } from "./db/bootstrap.js";
import { createRouter } from "./routes/index.js";

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 3001;
const host = process.env.HOST || "0.0.0.0";

app.set("etag", false);

app.use(cors());
app.use(express.json());

app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

app.use((req, res, next) => {
  const requestId = crypto.randomUUID();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startedAt = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    console.log(
      JSON.stringify({
        level: "info",
        requestId,
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        durationMs
      })
    );
  });

  next();
});

app.use("/api", createRouter());

app.use((err, _req, res, _next) => {
  const requestId = _req?.requestId;
  // Malformed JSON body (or another client-side body error): 400, not 500.
  if (err?.type === "entity.parse.failed" || (err?.status >= 400 && err?.status < 500)) {
    return res.status(err.status || 400).json({ error: "Invalid request body", requestId });
  }
  console.error(
    JSON.stringify({
      level: "error",
      requestId,
      message: err?.message || String(err),
      stack: err?.stack
    })
  );
  // Details stay in the server log; the client only gets the request id.
  res.status(500).json({
    error: "Internal server error",
    requestId
  });
});

bootstrapDatabase().then(() => {
  app.listen(port, host, () => {
    console.log(`API listening on http://${host}:${port}`);
  });
});
