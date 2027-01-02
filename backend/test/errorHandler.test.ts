import { expect } from "chai";
import request from "supertest";
import type { NextFunction, Request, Response } from "express";
import app from "../src/app.js";
import { errorHandler } from "../src/middleware/errorHandler.js";
import { AppError } from "../src/utils/AppError.js";

interface ErrorBody {
  success: boolean;
  error: { code: string; message: string; stack?: string };
}

describe("errorHandler over HTTP", () => {
  it("returns 400 INVALID_JSON for a malformed JSON body", async () => {
    const res = await request(app)
      .post("/api/anything")
      .set("Content-Type", "application/json")
      .send("{bad");

    expect(res.status).to.equal(400);
    expect((res.body as ErrorBody).error.code).to.equal("INVALID_JSON");
  });

  it("returns 413 PAYLOAD_TOO_LARGE for a body over the parser limit", async () => {
    const res = await request(app)
      .post("/api/anything")
      .set("Content-Type", "application/json")
      .send(JSON.stringify({ text: "x".repeat(200 * 1024) }));

    expect(res.status).to.equal(413);
    expect((res.body as ErrorBody).error.code).to.equal("PAYLOAD_TOO_LARGE");
  });

  it("returns 404 ROUTE_NOT_FOUND for an unknown route", async () => {
    const res = await request(app).get("/api/does-not-exist");
    const body = res.body as ErrorBody;

    expect(res.status).to.equal(404);
    expect(body.error.code).to.equal("ROUTE_NOT_FOUND");
    expect(body.success).to.equal(false);
  });
});

describe("errorHandler mappings", () => {
  const run = (err: Error): { status: number; body: ErrorBody } => {
    const captured = { status: 0, body: undefined as unknown as ErrorBody };
    const res = {
      status(code: number) {
        captured.status = code;
        return this;
      },
      json(payload: ErrorBody) {
        captured.body = payload;
        return this;
      },
    } as unknown as Response;
    const req = { method: "GET", originalUrl: "/test", id: "test-id" } as unknown as Request;
    errorHandler(err, req, res, (() => undefined) as NextFunction);
    return captured;
  };

  it("hides details and stack trace for unexpected errors", () => {
    const { status, body } = run(new Error("database password is hunter2"));
    expect(status).to.equal(500);
    expect(body.error.code).to.equal("INTERNAL_SERVER_ERROR");
    expect(body.error.message).to.not.match(/hunter2/);
    expect(body.error.stack).to.equal(undefined);
  });

  it("passes AppError status, code and message through", () => {
    const { status, body } = run(new AppError("Note not found", 404, "NOTE_NOT_FOUND"));
    expect(status).to.equal(404);
    expect(body.error.code).to.equal("NOTE_NOT_FOUND");
    expect(body.error.stack).to.equal(undefined);
  });

  it("maps Mongoose CastError, DuplicateKey, ValidationError, and JWT errors", () => {
    const castErr = Object.assign(new Error("bad id"), { name: "CastError", path: "_id", value: "x" });
    expect(run(castErr).body.error.code).to.equal("INVALID_ID");

    const dupErr = Object.assign(new Error("dup"), { code: 11000, keyValue: { email: "a@b.com" } });
    expect(run(dupErr).status).to.equal(409);

    const valErr = Object.assign(new Error("val"), {
      name: "ValidationError",
      errors: { title: { message: "Title required", path: "title" } },
    });
    expect(run(valErr).body.error.code).to.equal("VALIDATION_ERROR");

    const jwtErr = Object.assign(new Error("jwt"), { name: "JsonWebTokenError" });
    expect(run(jwtErr).body.error.code).to.equal("INVALID_TOKEN");

    const expErr = Object.assign(new Error("exp"), { name: "TokenExpiredError" });
    expect(run(expErr).body.error.code).to.equal("TOKEN_EXPIRED");
  });
});
