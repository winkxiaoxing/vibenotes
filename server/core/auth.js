import crypto from "node:crypto";
import { hash, fail } from "./utils.js";
const equal = (a, b) =>
  typeof a === "string" &&
  typeof b === "string" &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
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
      const authorization = req.headers.authorization,
        bearer = authorization?.match(/^Bearer (\S+)$/i)?.[1],
        cookie = req.headers.cookie?.match(
          /(?:^|;\s*)vn_session=([a-f0-9]+)/,
        )?.[1];
      if (
        (bearer && equal(bearer, store.adminToken)) ||
        (authorization === undefined && cookie && sessions.has(cookie))
      ) {
        req.auth = { admin: true };
        return next();
      }
      // An explicit credential never inherits the open workbench's cookie.
      const tokenHash = bearer && hash(bearer);
      const b =
        tokenHash &&
        [...store.bindings.values()].find(
          (b) => b.status !== "revoked" && equal(b.tokenHash, tokenHash),
        );
      if (!b) fail("UNAUTHORIZED", "需要本地授权", 401);
      const status = store.publicBinding(b).status;
      if (status === "expired")
        fail("LINK_EXPIRED", "Agent 链接已过期，请在工作台重新复制", 401);
      if (status === "unavailable")
        fail("UNAUTHORIZED", "授权目标已归档或移动，请在工作台重新授权", 401);
      if (b.channel === "link") {
        res.set("Cache-Control", "private, no-store");
        if (!["GET", "HEAD"].includes(req.method)) {
          // Writing links never grant upload, design, administration or review rights.
          const root = "/projects/" + b.projectId + "/notes";
          const path = req.path;
          const allowed = req.method === "PATCH" && /^\/projects\/p_[a-f0-9]{24}\/notes\/n_[a-f0-9]{24}$/.test(path)
            || req.method === "POST" && (
              (!b.noteId && path === root) ||
              /^\/projects\/p_[a-f0-9]{24}\/notes\/n_[a-f0-9]{24}\/(?:render|validate|render\/j_[a-f0-9]{24}\/cancel)$/.test(path)
            );
          if (b.scope !== "write" || !allowed)
            fail("SCOPE_DENIED", "此操作不在 Agent 链接的权限内", 403);
        }
      }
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
