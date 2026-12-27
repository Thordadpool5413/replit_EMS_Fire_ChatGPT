import express, { type Express } from "express";
import cors from "cors";
import { allowedBrowserOrigin } from "./middlewares/browserOrigin";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import healthRouter, { apiReadinessHandler } from "./routes/health";
import { logger } from "./lib/logger";
import { authMiddleware } from "./middlewares/authMiddleware";

const app: Express = express();

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: /^\/api\/agencies\/retained(?:\/|\?|$)/i.test(req.url ?? "") ? "/api/agencies/retained" : req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors((req, callback) => {
  const origin = req.headers.origin;
  callback(null, { credentials: true, origin: allowedBrowserOrigin(origin, req.headers.host) ? origin : false });
}));
// Startup and readiness probes must not depend on an incidental session
// cookie, token refresh or request body. Only the health router is public here.
app.get("/", apiReadinessHandler);
app.use("/api", healthRouter);

app.use(cookieParser());
// The bounded, provenance-rich coaching payload can exceed the default parser limit.
// The existing authenticated route and Zod field/count limits remain authoritative.
app.post('/api/discovery/coach', express.json({limit:'512kb'}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(authMiddleware);

app.use("/api", router);

export default app;
