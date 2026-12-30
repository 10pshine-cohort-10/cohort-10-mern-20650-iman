import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import type { NextFunction, Request, Response } from "express";

// env.ts reads these once at import time, so set them before loading the app
process.env.NODE_ENV = "production";
process.env.LOG_LEVEL = "silent";
process.env.JWT_SECRET = "test-only-secret-0123456789abcdef";
process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/notes_test";

const { default: app } = await import("../src/app.js");
const { errorHandler } = await import("../src/middleware/errorHandler.js");
const { AppError } = await import("../src/utils/AppError.js");

interface ErrorBody {
  success: boolean;
  error: { code: string; message: string; stack?: string };
}

let server: Server;
let baseUrl: string;

before(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(() => {
  server.close();
});

const postJson = (body: string): Promise<globalThis.Response> =>
  fetch(`${baseUrl}/api/anything`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });

describe("errorHandler over HTTP", () => {
  it("returns 400 INVALID_JSON for a malformed JSON body", async () => {
    const res = await postJson("{bad");
    const body = (await res.json()) as ErrorBody;
    assert.equal(res.status, 400);
    assert.equal(body.error.code, "INVALID_JSON");
  });

  it("returns 413 PAYLOAD_TOO_LARGE for a body over the parser limit", async () => {
    const res = await postJson(JSON.stringify({ text: "x".repeat(4 * 1024 * 1024) }));
    const body = (await res.json()) as ErrorBody;
    assert.equal(res.status, 413);
    assert.equal(body.error.code, "PAYLOAD_TOO_LARGE");
  });

  it("returns 404 ROUTE_NOT_FOUND for an unknown route", async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    const body = (await res.json()) as ErrorBody;
    assert.equal(res.status, 404);
    assert.equal(body.error.code, "ROUTE_NOT_FOUND");
    assert.equal(body.success, false);
  });
});

describe("errorHandler in production", () => {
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

  it("hides details and the stack trace for unexpected errors", () => {
    const { status, body } = run(new Error("database password is hunter2"));
    assert.equal(status, 500);
    assert.equal(body.error.code, "INTERNAL_SERVER_ERROR");
    assert.doesNotMatch(body.error.message, /hunter2/);
    assert.equal(body.error.stack, undefined);
  });

  it("passes AppError status, code and message through without a stack", () => {
    const { status, body } = run(new AppError("Note not found", 404, "NOTE_NOT_FOUND"));
    assert.equal(status, 404);
    assert.equal(body.error.code, "NOTE_NOT_FOUND");
    assert.equal(body.error.stack, undefined);
  });
});
