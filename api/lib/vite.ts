import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "fs";
import path from "path";
import { env } from "./env";

type App = Hono<{ Bindings: HttpBindings }>;

export function serveStaticFiles(app: App) {
  const distPath = path.resolve(import.meta.dirname, "../dist/public");
  const basePath = env.basePath;

  app.use(
    "*",
    serveStatic({
      root: "./dist/public",
      rewriteRequestPath: requestPath =>
        basePath && requestPath.startsWith(`${basePath}/`)
          ? requestPath.slice(basePath.length)
          : requestPath,
    })
  );

  app.notFound(c => {
    if (basePath && !c.req.path.startsWith(`${basePath}/`)) {
      return c.json({ error: "Not Found" }, 404);
    }
    const accept = c.req.header("accept") ?? "";
    if (!accept.includes("text/html")) {
      return c.json({ error: "Not Found" }, 404);
    }
    const indexPath = path.resolve(distPath, "index.html");
    const content = fs.readFileSync(indexPath, "utf-8");
    return c.html(content);
  });
}
