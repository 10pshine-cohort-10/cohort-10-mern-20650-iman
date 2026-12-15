import { expect } from "chai";
import sinon from "sinon";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";
import { protect, optionalAuth } from "../src/middleware/auth.js";
import { requireTrustedOrigin } from "../src/middleware/csrf.js";
import { notFound } from "../src/middleware/notFound.js";
import { validateBody } from "../src/middleware/validate.js";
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
  });
});
