import crypto from "node:crypto";
import { hash, fail } from "./utils.js";
const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  a.length === b.length &&
  crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
export function localGuard(req, res, next) {
  const host = req.headers.host || "",
    hostname = host.replace(/:\d+$/, "");
  if (!["127.0.0.1", "localhost", "[::1]"].includes(hostname))
    return next(
      Object.assign(new Error("仅允许本地回环访问"), {
        code: "HOST_DENIED",
        status: 403,
      }),
    );
  const origin = req.headers.origin,
    referer = req.headers.referer,
    own = new Set([
      "http://" + host,
      "http://127.0.0.1:" + host.split(":").pop(),
      "http://localhost:" + host.split(":").pop(),
    ]);
  if (
    (origin && (origin === "null" || !own.has(origin))) ||
    (req.headers["sec-fetch-site"] === "cross-site" &&
      req.path.startsWith("/api"))
  )
    return next(
      Object.assign(new Error("拒绝跨站请求"), {
        code: "ORIGIN_DENIED",
        status: 403,
      }),
    );
  if (referer && req.path.startsWith("/api")) {
    try {
      if (!own.has(new URL(referer).origin))
        return next(
          Object.assign(new Error("拒绝外站来源"), {
            code: "ORIGIN_DENIED",
            status: 403,
          }),
        );
    } catch {
      return next(
        Object.assign(new Error("来源无效"), {
          code: "ORIGIN_DENIED",
          status: 403,
        }),
      );
    }
  }
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "no-referrer");
  next();
}
export function authMiddleware(store, sessions) {
  return (req, res, next) => {
    try {
      const bearer = req.headers.authorization?.replace(/^Bearer /, ""),
        cookie = req.headers.cookie?.match(
          /(?:^|;\s*)vn_session=([a-f0-9]+)/,
        )?.[1];
      if (
        (bearer && equal(bearer, store.adminToken)) ||
        (cookie && sessions.has(cookie))
      ) {
        req.auth = { admin: true };
        return next();
      }
      const b =
        bearer &&
        [...store.bindings.values()].find(
          (b) => b.status !== "revoked" && equal(b.tokenHash, hash(bearer)),
        );
      if (!b) fail("UNAUTHORIZED", "需要本地授权", 401);
      if (store.publicBinding(b).status === "unavailable")
        fail("UNAUTHORIZED", "授权目标已归档或移动，请在工作台重新授权", 401);
      req.auth = { admin: false, binding: b };
      next();
    } catch (e) {
      next(e);
    }
  };
}
export function admin(req) {
  if (!req.auth?.admin) fail("SCOPE_DENIED", "此操作仅允许人类工作台", 403);
}
export function allow(req, pid, nid, write = false) {
  if (req.auth.admin) return;
  const b = req.auth.binding;
  if (
    b.projectId !== pid ||
    (b.noteId && nid && b.noteId !== nid) ||
    (write && b.scope !== "write")
  )
    fail("SCOPE_DENIED", "操作超出授权范围", 403);
}
