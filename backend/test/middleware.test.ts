import { expect } from "chai";
import sinon from "sinon";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { protect, optionalAuth, assertShownUser } from "../src/middleware/auth.js";
import { requireTrustedOrigin } from "../src/middleware/csrf.js";
import { notFound } from "../src/middleware/notFound.js";
import { validateBody, validateQuery } from "../src/middleware/validate.js";
import { authService } from "../src/services/authService.js";
import { AppError } from "../src/utils/AppError.js";

describe("Middleware", () => {
  afterEach(() => {
    sinon.restore();
  });

  describe("protect & optionalAuth", () => {
    it("protect passes UNAUTHORIZED to next when no token is present", async () => {
      const req = { cookies: {}, headers: {} } as unknown as Request;
      const next = sinon.stub();

      await protect(req, {} as Response, next as unknown as NextFunction);

      expect(next.calledOnce).to.equal(true);
      expect(next.firstCall.args[0]).to.be.instanceOf(AppError);
      expect((next.firstCall.args[0] as AppError).statusCode).to.equal(401);
    });

    it("protect attaches req.user when cookie token is valid", async () => {
      const user = {
        id: "u1",
        name: "Alex",
        email: "alex@example.com",
        createdAt: new Date(),
      };
      sinon.stub(authService, "verifyToken").returns({ id: "u1" });
      sinon.stub(authService, "getCurrentUser").resolves(user);

      const req = { cookies: { token: "valid" }, headers: {} } as unknown as Request;
      const next = sinon.stub();

      await protect(req, {} as Response, next as unknown as NextFunction);

      expect(req.user).to.deep.equal(user);
      expect(next.calledOnceWithExactly()).to.equal(true);
    });

    it("optionalAuth proceeds without error when token is expired or invalid", async () => {
      sinon.stub(authService, "verifyToken").throws(new Error("expired"));
      const req = { cookies: { token: "expired" }, headers: {} } as unknown as Request;
      const next = sinon.stub();

      await optionalAuth(req, {} as Response, next as unknown as NextFunction);

      expect(req.user).to.equal(undefined);
      expect(next.calledOnceWithExactly()).to.equal(true);
    });

    it("optionalAuth drops a deleted user but keeps the token user ID when lookup fails", async () => {
      sinon.stub(authService, "verifyToken").returns({ id: "u1", sid: "s1" });
      const lookup = sinon.stub(authService, "getCurrentUser");
      const next = sinon.stub();

      lookup.rejects(new AppError("User not found", 401, "USER_NOT_FOUND"));
      const deletedReq = { cookies: { token: "valid" }, headers: {} } as unknown as Request;
      await optionalAuth(deletedReq, {} as Response, next as unknown as NextFunction);
      expect(deletedReq.user).to.equal(undefined);

      lookup.rejects(new Error("db down"));
      const offlineReq = { cookies: { token: "valid" }, headers: {} } as unknown as Request;
      await optionalAuth(offlineReq, {} as Response, next as unknown as NextFunction);
      expect(offlineReq.user).to.deep.equal({ id: "u1", name: "", email: "" });
      expect(offlineReq.sessionId).to.equal("s1");
      expect(next.calledTwice).to.equal(true);
    });
  });

  describe("assertShownUser", () => {
    const reqWith = (headers: Record<string, string>, sessionId?: string): Request =>
      ({
        user: { id: "u1", name: "Alex", email: "alex@example.com" },
        sessionId,
        headers,
      }) as unknown as Request;

    it("allows requests that match the signed-in account and session", () => {
      expect(() => assertShownUser(reqWith({}), 409)).not.to.throw();
      expect(() =>
        assertShownUser(reqWith({ "x-session-user": "u1", "x-session-id": "s1" }, "s1"), 409),
      ).not.to.throw();
    });

    it("rejects a tab showing another account or an older sign-in", () => {
      for (const req of [
        reqWith({ "x-session-user": "u2" }, "s1"),
        reqWith({ "x-session-id": "s0" }, "s1"),
        reqWith({ "x-session-id": "s1" }),
      ]) {
        try {
          assertShownUser(req, 409);
          expect.fail("Expected assertShownUser to throw");
        } catch (err) {
          expect((err as AppError).statusCode).to.equal(409);
          expect((err as AppError).code).to.equal("SESSION_CHANGED");
        }
      }
    });
  });

  describe("requireTrustedOrigin", () => {
    it("allows requests from configured CLIENT_URL origin", () => {
      const req = {
        headers: { origin: "http://localhost:5173", "sec-fetch-site": "same-site" },
      } as unknown as Request;
      const next = sinon.stub();

      requireTrustedOrigin(req, {} as Response, next as unknown as NextFunction);
      expect(next.calledOnceWithExactly()).to.equal(true);
    });

    it("blocks requests with untrusted Origin with 403 FORBIDDEN_ORIGIN", () => {
      const req = { headers: { origin: "https://evil.example" } } as unknown as Request;
      const next = sinon.stub();

      expect(() =>
        requireTrustedOrigin(req, {} as Response, next as unknown as NextFunction),
      ).to.throw(AppError, "Untrusted request origin");
    });

    it("blocks cross-site Sec-Fetch-Site header", () => {
      const req = { headers: { "sec-fetch-site": "cross-site" } } as unknown as Request;
      const next = sinon.stub();

      expect(() =>
        requireTrustedOrigin(req, {} as Response, next as unknown as NextFunction),
      ).to.throw(AppError, "Cross-site request blocked");
    });
  });

  describe("validateBody & notFound", () => {
    it("validateBody strips/transforms valid payload and calls next()", () => {
      const schema = z.object({ name: z.string().trim().min(2) });
      const middleware = validateBody(schema);
      const req = { body: { name: "  Alex  " } } as Request;
      const next = sinon.stub();

      middleware(req, {} as Response, next as unknown as NextFunction);

      expect(req.body).to.deep.equal({ name: "Alex" });
      expect(next.calledOnceWithExactly()).to.equal(true);
    });

    it("validateBody passes 400 VALIDATION_ERROR AppError on invalid payload", () => {
      const schema = z.object({ name: z.string().min(2) });
      const middleware = validateBody(schema);
      const req = { body: { name: "A" } } as Request;
      const next = sinon.stub();

      middleware(req, {} as Response, next as unknown as NextFunction);

      expect(next.calledOnce).to.equal(true);
      expect((next.firstCall.args[0] as AppError).code).to.equal("VALIDATION_ERROR");
    });

    it("notFound passes 404 ROUTE_NOT_FOUND AppError to next", () => {
      const req = { method: "GET", originalUrl: "/api/missing" } as Request;
      const next = sinon.stub();

      notFound(req, {} as Response, next as unknown as NextFunction);

      expect(next.calledOnce).to.equal(true);
      const err = next.firstCall.args[0] as AppError;
      expect(err.statusCode).to.equal(404);
      expect(err.code).to.equal("ROUTE_NOT_FOUND");
    });

    it("requireTrustedOrigin validates Referer header when Origin is absent", () => {
      const next = sinon.stub();
      const goodReq = {
        headers: { referer: "http://localhost:5173/dashboard" },
      } as Request;
      requireTrustedOrigin(goodReq, {} as Response, next as unknown as NextFunction);
      expect(next.calledOnce).to.equal(true);

      const badReq = {
        headers: { referer: "https://evil.example.com/attack" },
      } as Request;
      expect(() =>
        requireTrustedOrigin(badReq, {} as Response, (() => undefined) as NextFunction),
      ).to.throw(AppError);
    });

    it("validateQuery parses valid query into res.locals.query and rejects invalid query", () => {
      const schema = z.object({ pinned: z.string().optional() });
      const req = { query: { pinned: "true" } } as unknown as Request;
      const res = { locals: {} } as unknown as Response;
      const next = sinon.stub();

      validateQuery(schema)(req, res, next as unknown as NextFunction);
      expect(res.locals.query).to.deep.equal({ pinned: "true" });
      expect(next.calledOnceWithExactly()).to.equal(true);

      const badReq = { query: { pinned: 123 } } as unknown as Request;
      const badNext = sinon.stub();
      validateQuery(schema)(badReq, res, badNext as unknown as NextFunction);
      expect((badNext.firstCall.args[0] as AppError).code).to.equal("VALIDATION_ERROR");
    });

    it("authLimiter exports express middleware function and handles rate limit exceeded", async () => {
      const express = (await import("express")).default;
      const request = (await import("supertest")).default;
      const { authLimiter } = await import("../src/middleware/rateLimiter.js");
      expect(typeof authLimiter).to.equal("function");

      const limitedApp = express();
      limitedApp.use(authLimiter);
      limitedApp.get("/test", (_req, res) => res.json({ ok: true }));
      limitedApp.use((err: AppError, _req: Request, res: Response, _next: NextFunction) => {
        res.status(err.statusCode).json({ code: err.code });
      });

      for (let i = 0; i < 20; i += 1) {
        await request(limitedApp).get("/test");
      }
      const blocked = await request(limitedApp).get("/test");
      expect(blocked.status).to.equal(429);
      expect(blocked.body.code).to.equal("RATE_LIMIT_EXCEEDED");
    });

    it("AppError sets defaults and optional details", () => {
      const basic = new AppError("Something failed");
      expect(basic.statusCode).to.equal(500);
      expect(basic.code).to.equal("INTERNAL_SERVER_ERROR");
      expect(basic.isOperational).to.equal(true);
      expect(basic.details).to.equal(undefined);

      const detailed = new AppError("Bad", 400, "BAD", { field: "title" });
      expect(detailed.details).to.deep.equal({ field: "title" });
    });

    it("requireTrustedOrigin rejects malformed Origin header", () => {
      const badReq = { headers: { origin: "not-a-valid-url" } } as Request;
      expect(() =>
        requireTrustedOrigin(badReq, {} as Response, (() => undefined) as NextFunction),
      ).to.throw(AppError);
    });
  });
});
