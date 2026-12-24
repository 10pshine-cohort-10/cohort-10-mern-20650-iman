import { expect } from "chai";
import mongoose from "mongoose";
import sinon from "sinon";
import request from "supertest";
import app from "../src/app.js";
import { connectDB, disconnectDB, getDBStatus } from "../src/config/db.js";
import { env } from "../src/config/env.js";
import {
  ensureIndexes,
  isSearchReady,
  isTrashReady,
  requireUserIndexes,
} from "../src/config/indexes.js";
import { Note, TRASH_TTL_SECONDS } from "../src/models/Note.js";
import { User } from "../src/models/User.js";

describe("Config, DB & App health", () => {
  afterEach(() => {
    sinon.restore();
  });

  it("connectDB delegates to mongoose.connect and getDBStatus reports state", async () => {
    const connectStub = sinon.stub(mongoose, "connect").resolves(mongoose);
    await connectDB();
    expect(connectStub.calledOnce).to.equal(true);

    const status = getDBStatus();
    expect(["disconnected", "connected", "connecting", "disconnecting"]).to.include(status.status);
  });

  it("disconnectDB resolves cleanly when already disconnected", async () => {
    await disconnectDB();
    expect(getDBStatus().readyState).to.equal(0);
  });

  it("env exposes jwtExpiresInMs as a positive number", () => {
    expect(env.jwtExpiresInMs).to.be.greaterThan(0);
  });

  it("GET /api/health returns 200 with uptime and database status", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).to.equal(200);
    expect(res.body.success).to.equal(true);
    expect(res.body.database).to.have.property("status");
  });
});

describe("Index readiness", () => {
  const textIndex = { key: { _fts: "text", _ftsx: 1 }, weights: { title: 1, plainText: 1 } };
  const expiryIndex = { key: { deletedAt: 1 }, expireAfterSeconds: TRASH_TTL_SECONDS };

  const runWith = async (indexes: object[], noteError?: Error): Promise<unknown> => {
    sinon.stub(User, "createIndexes").resolves();
    const noteStub = sinon.stub(Note, "createIndexes");
    if (noteError) noteStub.rejects(noteError);
    else noteStub.resolves();
    sinon.stub(Note.collection, "indexes").resolves(indexes as never);
    return ensureIndexes().catch((err: unknown) => err);
  };

  afterEach(() => {
    sinon.restore();
  });

  it("enables search and trash when both indexes exist", async () => {
    expect(await runWith([textIndex, expiryIndex])).to.equal(undefined);
    expect(isSearchReady()).to.equal(true);
    expect(isTrashReady()).to.equal(true);
  });

  it("keeps trash off when the expiry index is shorter, but still rethrows the build error", async () => {
    const conflict = new Error("IndexOptionsConflict");
    const shorter = { key: { deletedAt: 1 }, expireAfterSeconds: 86400 };
    expect(await runWith([textIndex, shorter], conflict)).to.equal(conflict);
    expect(isSearchReady()).to.equal(true);
    expect(isTrashReady()).to.equal(false);
  });

  it("keeps search off without the text index", async () => {
    await runWith([expiryIndex]);
    expect(isSearchReady()).to.equal(false);
    expect(isTrashReady()).to.equal(true);
  });

  it("lets signup through once the user indexes are built", async () => {
    await runWith([]);
    const next = sinon.spy();
    requireUserIndexes({} as never, {} as never, next);
    expect(next.calledOnce).to.equal(true);
  });
});
