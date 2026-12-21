import { createServer } from "node:http";
import { logger } from "./lib/logger";

const rawPort = process.env["PORT"];
if (!rawPort) throw new Error("PORT environment variable is required but was not provided.");
const port = Number(rawPort);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

// Bind the deployment port before initializing the route graph. Cold-start
// requests wait for the real app, including its normal health and auth paths.
const server = createServer((req, res) => {
  void startup.then((app) => {
    if (!res.destroyed) app(req, res);
  });
});
server.on("error", (err) => {
  logger.error({ err, port }, "API listener failed");
  process.exit(1);
});
server.listen(port);
const startup = import("./app").then(
  ({ default: app }) => {
    logger.info({ port }, "Server listening");
    return app;
  },
  (err) => {
    logger.error({ err }, "API initialization failed");
    process.exit(1);
  },
);
