import { expect } from "chai";
import sinon from "sinon";
import bcryptjs from "bcryptjs";
import mongoose from "mongoose";
import { AuthService } from "../src/services/authService.js";
import { NoteService } from "../src/services/noteService.js";
import { UserRepository } from "../src/repositories/userRepository.js";
import { NoteRepository } from "../src/repositories/noteRepository.js";
import { htmlToText } from "../src/utils/htmlToText.js";
import { AppError } from "../src/utils/AppError.js";
import { ensureIndexes } from "../src/config/indexes.js";
import { Note, TRASH_TTL_SECONDS } from "../src/models/Note.js";
import { User } from "../src/models/User.js";

describe("Services", () => {
  afterEach(() => {
    sinon.restore();
  });

  describe("AuthService", () => {
    it("signup hashes password, creates user, and returns JWT token", async () => {
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findByEmail.resolves(null);
      const userId = new mongoose.Types.ObjectId();
      userRepo.create.resolves({
        _id: userId,
        name: "Alex",
        email: "alex@example.com",
      } as never);
      sinon.stub(bcryptjs, "hash").resolves("hashed_pw" as never);

      const service = new AuthService(userRepo);
      const result = await service.signup({
        name: "Alex",
        email: "alex@example.com",
        password: "secret123",
      });

      expect(result.user).to.deep.equal({
        id: userId.toString(),
        name: "Alex",
        email: "alex@example.com",
      });
      expect(result.token).to.be.a("string");
      expect(service.verifyToken(result.token).id).to.equal(userId.toString());
    });

    it("signup throws 409 EMAIL_ALREADY_EXISTS if email is taken", async () => {
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findByEmail.resolves({ _id: new mongoose.Types.ObjectId() } as never);
      const service = new AuthService(userRepo);

      try {
        await service.signup({ name: "Alex", email: "alex@example.com", password: "secret123" });
        expect.fail("Expected signup to throw");
      } catch (err) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).statusCode).to.equal(409);
        expect((err as AppError).code).to.equal("USER_ALREADY_EXISTS");
      }
    });

    it("login throws 401 INVALID_CREDENTIALS when password is wrong", async () => {
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findByEmailWithPassword.resolves({
        _id: new mongoose.Types.ObjectId(),
        email: "alex@example.com",
        passwordHash: "hashed",
      } as never);
      sinon.stub(bcryptjs, "compare").resolves(false as never);

      const service = new AuthService(userRepo);
      try {
        await service.login({ email: "alex@example.com", password: "wrong" });
        expect.fail("Expected login to throw");
      } catch (err) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).statusCode).to.equal(401);
        expect((err as AppError).code).to.equal("INVALID_CREDENTIALS");
      }
    });

    it("getCurrentUser returns formatted user with createdAt", async () => {
      const userId = new mongoose.Types.ObjectId();
      const createdAt = new Date("2026-01-01T00:00:00.000Z");
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findById.resolves({
        _id: userId,
        name: "Alex",
        email: "alex@example.com",
        createdAt,
      } as never);

      const service = new AuthService(userRepo);
      const user = await service.getCurrentUser(userId.toString());
      expect(user).to.deep.equal({
        id: userId.toString(),
        name: "Alex",
        email: "alex@example.com",
        createdAt,
      });
    });
  });

  describe("NoteService", () => {
    const userId = new mongoose.Types.ObjectId().toString();
    const noteId = new mongoose.Types.ObjectId();
    const now = new Date("2026-01-01T00:00:00.000Z");
    const makeNoteDoc = (overrides: Record<string, unknown> = {}) => ({
      _id: noteId,
      title: "Hello",
      content: "<p>Hello &amp; <strong>world</strong></p>",
      plainText: "Hello & world",
      pinned: false,
      color: "default",
      tags: ["work"],
      isShared: false,
      shareToken: undefined,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
      ...overrides,
    });

    it("htmlToText strips HTML and decodes entities", () => {
      expect(htmlToText("<h1>Title</h1><p>Hello &amp; &quot;World&quot;</p>")).to.equal(
        'Title Hello & "World"',
      );
      expect(htmlToText("")).to.equal("");
    });

    it("createNote extracts plainText and returns formatted NoteResponse", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.create.resolves(makeNoteDoc() as never);

      const service = new NoteService(noteRepo);
      const res = await service.createNote(userId, {
        title: "Hello",
        content: "<p>Hello &amp; <strong>world</strong></p>",
      });

      expect(noteRepo.create.calledOnce).to.equal(true);
      expect(noteRepo.create.firstCall.args[1].plainText).to.equal("Hello & world");
      expect(res.id).to.equal(noteId.toString());
    });

    it("getNoteById rejects invalid ObjectId with 400 INVALID_ID", async () => {
      const service = new NoteService(sinon.createStubInstance(NoteRepository));
      try {
        await service.getNoteById("not-an-id", userId);
        expect.fail("Expected getNoteById to throw");
      } catch (err) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).statusCode).to.equal(400);
        expect((err as AppError).code).to.equal("INVALID_ID");
      }
    });

    it("getNoteById throws 404 NOTE_NOT_FOUND when note is missing", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.findActiveById.resolves(null);
      const service = new NoteService(noteRepo);

      try {
        await service.getNoteById(noteId.toString(), userId);
        expect.fail("Expected getNoteById to throw");
      } catch (err) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).statusCode).to.equal(404);
      }
    });

    it("restoreNote throws 404 NOTE_NOT_IN_TRASH when note is not in trash", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.restore.resolves(null);
      const service = new NoteService(noteRepo);

      try {
        await service.restoreNote(noteId.toString(), userId);
        expect.fail("Expected restoreNote to throw");
      } catch (err) {
        expect(err).to.be.instanceOf(AppError);
        expect((err as AppError).code).to.equal("NOTE_NOT_IN_TRASH");
      }
    });

    it("permanentlyDeleteNote succeeds when repository deletes the record", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.permanentlyDelete.resolves(true);
      const service = new NoteService(noteRepo);

      const deletedAt = new Date();
      await service.permanentlyDeleteNote(noteId.toString(), userId, deletedAt);
      expect(
        noteRepo.permanentlyDelete.calledOnceWithExactly(noteId.toString(), userId, deletedAt),
      ).to.equal(true);
    });

    it("getNotes returns mapped active notes", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.findActiveByUser.resolves([makeNoteDoc() as never]);
      const service = new NoteService(noteRepo);

      const notes = await service.getNotes(userId, { pinned: true });
      expect(notes).to.have.lengthOf(1);
      expect(notes[0].title).to.equal("Hello");
    });

    it("updateNote updates plainText when content changes and throws 404 if missing", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.updateActive.resolves(makeNoteDoc() as never);
      const service = new NoteService(noteRepo);

      const updatedAt = new Date();
      const updated = await service.updateNote(noteId.toString(), userId, updatedAt, {
        title: "New",
        content: "<p>Updated</p>",
      });
      expect(updated.id).to.equal(noteId.toString());
      expect(noteRepo.updateActive.firstCall.args[3]).to.deep.include({
        title: "New",
        plainText: "Updated",
      });

      noteRepo.updateActive.resolves(null);
      try {
        await service.updateNote(noteId.toString(), userId, updatedAt, { title: "Missing" });
        expect.fail("Expected updateNote to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("NOTE_NOT_FOUND");
      }

      noteRepo.findActiveById.resolves(makeNoteDoc() as never);
      try {
        await service.updateNote(noteId.toString(), userId, updatedAt, { title: "Stale" });
        expect.fail("Expected updateNote to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("NOTE_CHANGED");
      }
    });

    it("softDeleteNote trashes note and throws 404 if missing", async () => {
      // Trash is refused until the 30-day expiry index is confirmed
      sinon.stub(User, "createIndexes").resolves();
      sinon.stub(Note, "createIndexes").resolves();
      sinon
        .stub(Note.collection, "indexes")
        .resolves([{ key: { deletedAt: 1 }, expireAfterSeconds: TRASH_TTL_SECONDS }] as never);
      await ensureIndexes();

      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.softDelete.resolves(makeNoteDoc() as never);
      const service = new NoteService(noteRepo);

      const updatedAt = new Date();
      await service.softDeleteNote(noteId.toString(), userId, updatedAt);
      expect(
        noteRepo.softDelete.calledOnceWithExactly(noteId.toString(), userId, updatedAt),
      ).to.equal(true);

      noteRepo.softDelete.resolves(null);
      try {
        await service.softDeleteNote(noteId.toString(), userId, updatedAt);
        expect.fail("Expected softDeleteNote to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("NOTE_NOT_FOUND");
      }

      noteRepo.findActiveById.resolves(makeNoteDoc() as never);
      try {
        await service.softDeleteNote(noteId.toString(), userId, updatedAt);
        expect.fail("Expected softDeleteNote to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("NOTE_CHANGED");
      }
    });

    it("refuses search and trash with 503 until their indexes are confirmed", async () => {
      sinon.stub(User, "createIndexes").resolves();
      sinon.stub(Note, "createIndexes").resolves();
      sinon.stub(Note.collection, "indexes").resolves([] as never);
      await ensureIndexes();

      const noteRepo = sinon.createStubInstance(NoteRepository);
      const service = new NoteService(noteRepo);
      for (const attempt of [
        () => service.getNotes(userId, { search: "plan" }),
        () => service.softDeleteNote(noteId.toString(), userId, new Date()),
      ]) {
        try {
          await attempt();
          expect.fail("Expected a 503");
        } catch (err) {
          expect((err as AppError).statusCode).to.equal(503);
        }
      }
      expect(noteRepo.findActiveByUser.called).to.equal(false);
      expect(noteRepo.softDelete.called).to.equal(false);
    });

    it("getTrashNotes and restoreNote return formatted note responses", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.findTrashByUser.resolves([makeNoteDoc() as never]);
      noteRepo.restore.resolves(makeNoteDoc() as never);
      const service = new NoteService(noteRepo);

      const trash = await service.getTrashNotes(userId);
      expect(trash).to.have.lengthOf(1);

      const restored = await service.restoreNote(noteId.toString(), userId);
      expect(restored.id).to.equal(noteId.toString());
    });

    it("permanentlyDeleteNote throws 404 when note does not exist", async () => {
      const noteRepo = sinon.createStubInstance(NoteRepository);
      noteRepo.permanentlyDelete.resolves(false);
      const service = new NoteService(noteRepo);

      try {
        await service.permanentlyDeleteNote(noteId.toString(), userId);
        expect.fail("Expected permanentlyDeleteNote to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("NOTE_NOT_FOUND");
      }
    });
  });

  describe("AuthService extra cases", () => {
    it("verifyToken returns decoded payload and rejects invalid token payload", async () => {
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findByEmail.resolves(null);
      const userId = new mongoose.Types.ObjectId();
      userRepo.create.resolves({ _id: userId, name: "Alex", email: "alex@example.com" } as never);
      sinon.stub(bcryptjs, "hash").resolves("hashed_pw" as never);
      const service = new AuthService(userRepo);
      const { token, sessionId } = await service.signup({
        name: "Alex",
        email: "alex@example.com",
        password: "secret123",
      });

      const decoded = service.verifyToken(token);
      expect(decoded.id).to.equal(userId.toString());
      expect(decoded.sid).to.equal(sessionId);

      expect(() => service.verifyToken("invalid.jwt.token")).to.throw();
    });

    it("getCurrentUser throws 401 USER_NOT_FOUND when user does not exist", async () => {
      const userRepo = sinon.createStubInstance(UserRepository);
      userRepo.findById.resolves(null);
      const service = new AuthService(userRepo);

      try {
        await service.getCurrentUser("missing-id");
        expect.fail("Expected getCurrentUser to throw");
      } catch (err) {
        expect((err as AppError).code).to.equal("USER_NOT_FOUND");
      }
    });
  });
});
