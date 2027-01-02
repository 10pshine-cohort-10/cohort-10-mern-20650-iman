import { expect } from "chai";
import sinon from "sinon";
import mongoose from "mongoose";
import { User } from "../src/models/User.js";
import { Note } from "../src/models/Note.js";
import { UserRepository } from "../src/repositories/userRepository.js";
import { NoteRepository } from "../src/repositories/noteRepository.js";

describe("Repositories", () => {
  afterEach(() => {
    sinon.restore();
  });

  describe("UserRepository", () => {
    const repo = new UserRepository();

    it("findByEmail queries User.findOne by email", async () => {
      const fakeUser = { _id: new mongoose.Types.ObjectId(), email: "a@b.com" };
      const execStub = sinon.stub().resolves(fakeUser);
      const stub = sinon.stub(User, "findOne").returns({ exec: execStub } as never);

      const res = await repo.findByEmail("a@b.com");
      expect(stub.calledOnceWithExactly({ email: "a@b.com" })).to.equal(true);
      expect(res).to.equal(fakeUser);
    });

    it("findByEmailWithPassword selects +passwordHash", async () => {
      const execStub = sinon.stub().resolves(null);
      const selectStub = sinon.stub().returns({ exec: execStub });
      const findOneStub = sinon.stub(User, "findOne").returns({ select: selectStub } as never);

      const res = await repo.findByEmailWithPassword("a@b.com");
      expect(findOneStub.calledOnceWithExactly({ email: "a@b.com" })).to.equal(true);
      expect(selectStub.calledOnceWithExactly("+passwordHash")).to.equal(true);
      expect(res).to.equal(null);
    });

    it("findById delegates to User.findById", async () => {
      const id = new mongoose.Types.ObjectId().toString();
      const execStub = sinon.stub().resolves(null);
      const stub = sinon.stub(User, "findById").returns({ exec: execStub } as never);

      await repo.findById(id);
      expect(stub.calledOnceWithExactly(id)).to.equal(true);
    });

    it("create delegates to User.create", async () => {
      const payload = { name: "Alex", email: "alex@example.com", passwordHash: "hash" };
      const stub = sinon.stub(User, "create").resolves(payload as never);

      const res = await repo.create(payload);
      expect(stub.calledOnceWithExactly(payload)).to.equal(true);
      expect(res).to.equal(payload);
    });
  });

  describe("NoteRepository", () => {
    const repo = new NoteRepository();
    const userId = new mongoose.Types.ObjectId().toString();
    const noteId = new mongoose.Types.ObjectId().toString();

    it("create delegates to Note.create with user ObjectId", async () => {
      const createStub = sinon.stub(Note, "create").resolves({ title: "Test" } as never);

      const res = await repo.create(userId, { title: "Test", plainText: "Body" });
      expect(createStub.calledOnce).to.equal(true);
      expect(res).to.deep.equal({ title: "Test" });
    });

    it("findActiveByUser applies user, deletedAt=null, and optional filters", async () => {
      const execStub = sinon.stub().resolves([]);
      const sortStub = sinon.stub().returns({ exec: execStub });
      const findStub = sinon.stub(Note, "find").returns({ sort: sortStub } as never);

      await repo.findActiveByUser(userId, {
        tag: "Work",
        color: "blue",
        pinned: true,
        search: "meeting",
      });

      const queryArg = findStub.firstCall.args[0] as Record<string, unknown>;
      expect(queryArg.deletedAt).to.equal(null);
      expect(queryArg.tags).to.equal("work");
      expect(queryArg.color).to.equal("blue");
      expect(queryArg.pinned).to.equal(true);
      expect(queryArg.$text).to.deep.equal({ $search: "meeting" });
      expect(sortStub.calledOnceWithExactly({ pinned: -1, updatedAt: -1 })).to.equal(true);
    });

    it("findTrashByUser queries deletedAt != null sorted by deletedAt desc", async () => {
      const execStub = sinon.stub().resolves([]);
      const sortStub = sinon.stub().returns({ exec: execStub });
      const findStub = sinon.stub(Note, "find").returns({ sort: sortStub } as never);

      await repo.findTrashByUser(userId);
      const queryArg = findStub.firstCall.args[0] as Record<string, unknown>;
      expect(queryArg.deletedAt).to.deep.equal({ $ne: null });
      expect(sortStub.calledOnceWithExactly({ deletedAt: -1 })).to.equal(true);
    });

    it("findActiveById scopes by user and deletedAt=null", async () => {
      const execStub = sinon.stub().resolves(null);
      const findOneStub = sinon.stub(Note, "findOne").returns({ exec: execStub } as never);

      await repo.findActiveById(noteId, userId);
      expect((findOneStub.firstCall.args[0] as Record<string, unknown>).deletedAt).to.equal(null);
    });

    it("softDelete sets a deletedAt later than the previous trash on an active note", async () => {
      const execStub = sinon.stub().resolves(null);
      const stub = sinon.stub(Note, "findOneAndUpdate").returns({ exec: execStub } as never);

      await repo.softDelete(noteId, userId);
      const [filter, pipeline, options] = stub.firstCall.args as unknown as [
        { deletedAt: null },
        { $set: Record<string, unknown> }[],
        { updatePipeline: boolean },
      ];
      expect(filter.deletedAt).to.equal(null);
      expect(pipeline[0].$set.deletedAt).to.have.property("$max").that.includes("$$NOW");
      expect(pipeline[1].$set.lastDeletedAt).to.equal("$deletedAt");
      expect(options.updatePipeline).to.equal(true);
    });

    it("updateActive matches the loaded version and stores values as literals", async () => {
      const execStub = sinon.stub().resolves(null);
      const stub = sinon.stub(Note, "findOneAndUpdate").returns({ exec: execStub } as never);

      const updatedAt = new Date();
      await repo.updateActive(noteId, userId, updatedAt, { title: "$title" });
      expect(stub.firstCall.args[0]).to.include({ deletedAt: null, updatedAt });
      const [stage] = stub.firstCall.args[1] as [{ $set: { title: unknown } }];
      expect(stage.$set.title).to.deep.equal({ $literal: "$title" });
    });

    it("restore sets deletedAt back to null on trashed note", async () => {
      const execStub = sinon.stub().resolves(null);
      const stub = sinon.stub(Note, "findOneAndUpdate").returns({ exec: execStub } as never);

      const deletedAt = new Date();
      await repo.restore(noteId, userId, deletedAt);
      expect(stub.firstCall.args[0]).to.include({ deletedAt });
      const [stage] = stub.firstCall.args[1] as [{ $set: { deletedAt: null } }];
      expect(stage.$set.deletedAt).to.equal(null);
    });

    it("permanentlyDelete returns true when deletedCount > 0", async () => {
      const execStub = sinon.stub().resolves({ deletedCount: 1 });
      sinon.stub(Note, "deleteOne").returns({ exec: execStub } as never);

      const deleted = await repo.permanentlyDelete(noteId, userId);
      expect(deleted).to.equal(true);
    });
  });
});
