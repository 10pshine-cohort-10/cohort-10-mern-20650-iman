import { expect } from "chai";
import mongoose from "mongoose";
import sinon from "sinon";
import request from "supertest";
import app from "../src/app.js";
import { connectDB, disconnectDB, getDBStatus } from "../src/config/db.js";
import { env } from "../src/config/env.js";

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
