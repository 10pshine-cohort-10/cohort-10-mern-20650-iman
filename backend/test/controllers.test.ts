import { expect } from "chai";
import sinon from "sinon";
import type { NextFunction, Request, Response } from "express";
import { AuthController } from "../src/controllers/authController.js";
import { NoteController } from "../src/controllers/noteController.js";
import { AuthService } from "../src/services/authService.js";
import { NoteService } from "../src/services/noteService.js";
import { AppError } from "../src/utils/AppError.js";

const createMockRes = (): {
  res: Response;
  statusStub: sinon.SinonStub;
  jsonStub: sinon.SinonStub;
  cookieStub: sinon.SinonStub;
  clearCookieStub: sinon.SinonStub;
} => {
  const statusStub = sinon.stub();
  const jsonStub = sinon.stub();
  const cookieStub = sinon.stub();
  const clearCookieStub = sinon.stub();

  const res = {
    status: statusStub,
    json: jsonStub,
    cookie: cookieStub,
    clearCookie: clearCookieStub,
    locals: {},
  } as unknown as Response;

  statusStub.returns(res);
  jsonStub.returns(res);

  return { res, statusStub, jsonStub, cookieStub, clearCookieStub };
};

describe("Controllers", () => {
  afterEach(() => {
    sinon.restore();
  });

  describe("AuthController", () => {
    it("signup sets httpOnly token cookie and returns 201", async () => {
      const authService = sinon.createStubInstance(AuthService);
      authService.signup.resolves({
        user: { id: "u1", name: "Alex", email: "alex@example.com" },
        token: "jwt-token",
      });

      const controller = new AuthController(authService);
      const { res, statusStub, jsonStub, cookieStub } = createMockRes();
      const req = {
        body: { name: "Alex", email: "alex@example.com", password: "secret123" },
      } as Request;

      await controller.signup(req, res, (() => undefined) as NextFunction);

      expect(cookieStub.calledOnceWith("token", "jwt-token")).to.equal(true);
      expect(statusStub.calledOnceWithExactly(201)).to.equal(true);
      expect(jsonStub.firstCall.args[0].success).to.equal(true);
    });

    it("login sets httpOnly token cookie and returns json success", async () => {
      const authService = sinon.createStubInstance(AuthService);
      authService.login.resolves({
        user: { id: "u1", name: "Alex", email: "alex@example.com" },
        token: "jwt-token",
      });

      const controller = new AuthController(authService);
      const { res, jsonStub, cookieStub } = createMockRes();
      const req = {
        body: { email: "alex@example.com", password: "secret123" },
      } as Request;

      await controller.login(req, res, (() => undefined) as NextFunction);

      expect(cookieStub.calledOnceWith("token", "jwt-token")).to.equal(true);
      expect(jsonStub.firstCall.args[0].success).to.equal(true);
    });

    it("logout clears token cookie and returns json success", async () => {
      const controller = new AuthController(sinon.createStubInstance(AuthService));
      const { res, jsonStub, clearCookieStub } = createMockRes();
      const req = {
        user: { id: "u1", name: "Alex", email: "alex@example.com" },
        headers: {},
      } as Request;

      await controller.logout(req, res, (() => undefined) as NextFunction);

      expect(clearCookieStub.calledOnceWith("token")).to.equal(true);
      expect(jsonStub.firstCall.args[0].success).to.equal(true);
    });

    it("getMe returns req.user in json response", async () => {
      const controller = new AuthController(sinon.createStubInstance(AuthService));
      const { res, jsonStub } = createMockRes();
      const req = { user: { id: "u1", name: "Alex", email: "alex@example.com" } } as Request;

      await controller.getMe(req, res, (() => undefined) as NextFunction);

      expect(jsonStub.firstCall.args[0].data.user).to.deep.equal(req.user);
    });
  });

  describe("NoteController", () => {
    const fakeNote = {
      id: "n1",
      title: "Test",
      content: "<p>Body</p>",
      plainText: "Body",
      pinned: false,
      color: "default" as const,
      tags: [],
      isShared: false,
      deletedAt: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    it("create calls noteService.createNote and returns 201", async () => {
      const noteService = sinon.createStubInstance(NoteService);
      noteService.createNote.resolves(fakeNote);

      const controller = new NoteController(noteService);
      const { res, statusStub, jsonStub } = createMockRes();
      const req = {
        user: { id: "u1" },
        body: { title: "Test", content: "<p>Body</p>" },
      } as Request;

      await controller.create(req, res, (() => undefined) as NextFunction);

      expect(noteService.createNote.calledOnceWith("u1")).to.equal(true);
      expect(statusStub.calledOnceWithExactly(201)).to.equal(true);
      expect(jsonStub.firstCall.args[0].data.note).to.equal(fakeNote);
    });

    it("list returns notes array with count", async () => {
      const noteService = sinon.createStubInstance(NoteService);
      noteService.getNotes.resolves([fakeNote]);

      const controller = new NoteController(noteService);
      const { res, jsonStub } = createMockRes();
      const req = { user: { id: "u1" }, query: {} } as Request;

      await controller.list(req, res, (() => undefined) as NextFunction);

      expect(jsonStub.firstCall.args[0].count).to.equal(1);
    });

    it("forwards 401 AppError to next when req.user is missing", async () => {
      const controller = new NoteController(sinon.createStubInstance(NoteService));
      const { res } = createMockRes();
      const next = sinon.stub();
      const req = { query: {} } as Request;

      await controller.list(req, res, next as unknown as NextFunction);

      expect(next.calledOnce).to.equal(true);
      expect(next.firstCall.args[0]).to.be.instanceOf(AppError);
      expect((next.firstCall.args[0] as AppError).statusCode).to.equal(401);
    });

    it("restore and permanentDelete call service methods and return json success", async () => {
      const noteService = sinon.createStubInstance(NoteService);
      noteService.restoreNote.resolves(fakeNote);
      noteService.permanentlyDeleteNote.resolves();

      const controller = new NoteController(noteService);
      const req = { user: { id: "u1" }, params: { id: "n1" } } as unknown as Request;

      const deletedAt = new Date();
      const restoreMock = createMockRes();
      Object.assign(restoreMock.res, { locals: { query: { deletedAt } } });
      await controller.restore(req, restoreMock.res, (() => undefined) as NextFunction);
      expect(noteService.restoreNote.calledOnceWithExactly("n1", "u1", deletedAt)).to.equal(true);
      expect(restoreMock.jsonStub.firstCall.args[0].success).to.equal(true);

      const deleteMock = createMockRes();
      Object.assign(deleteMock.res, { locals: { query: { deletedAt } } });
      await controller.permanentDelete(req, deleteMock.res, (() => undefined) as NextFunction);
      expect(
        noteService.permanentlyDeleteNote.calledOnceWithExactly("n1", "u1", deletedAt),
      ).to.equal(true);
      expect(deleteMock.jsonStub.firstCall.args[0].success).to.equal(true);
    });

    it("getById, update, softDelete, and listTrash delegate to NoteService", async () => {
      const noteService = sinon.createStubInstance(NoteService);
      noteService.getNoteById.resolves(fakeNote);
      noteService.updateNote.resolves(fakeNote);
      noteService.softDeleteNote.resolves();
      noteService.getTrashNotes.resolves([fakeNote]);

      const controller = new NoteController(noteService);
      const req = {
        user: { id: "u1" },
        params: { id: "n1" },
        body: { title: "Updated" },
      } as unknown as Request;

      const getMock = createMockRes();
      await controller.getById(req, getMock.res, (() => undefined) as NextFunction);
      expect(getMock.jsonStub.firstCall.args[0].data.note).to.equal(fakeNote);

      const updatedAt = new Date();
      const updateMock = createMockRes();
      Object.assign(updateMock.res, { locals: { query: { updatedAt } } });
      await controller.update(req, updateMock.res, (() => undefined) as NextFunction);
      expect(noteService.updateNote.firstCall.args.slice(0, 3)).to.deep.equal([
        "n1",
        "u1",
        updatedAt,
      ]);
      expect(updateMock.jsonStub.firstCall.args[0].data.note).to.equal(fakeNote);

      const trashMock = createMockRes();
      Object.assign(trashMock.res, { locals: { query: { updatedAt } } });
      await controller.softDelete(req, trashMock.res, (() => undefined) as NextFunction);
      expect(noteService.softDeleteNote.calledOnceWithExactly("n1", "u1", updatedAt)).to.equal(
        true,
      );
      expect(trashMock.jsonStub.firstCall.args[0].success).to.equal(true);

      const listTrashMock = createMockRes();
      await controller.listTrash(req, listTrashMock.res, (() => undefined) as NextFunction);
      expect(listTrashMock.jsonStub.firstCall.args[0].count).to.equal(1);
    });
  });
});
