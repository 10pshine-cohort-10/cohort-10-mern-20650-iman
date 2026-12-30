import { randomUUID } from "node:crypto";
import { pinoHttp } from "pino-http";
import type { Request, Response } from "express";
import { logger } from "../logger/index.js";

const safePath = (url: string | undefined): string => {
  if (!url) return "";
  const queryIndex = url.indexOf("?");
  return queryIndex === -1 ? url : url.slice(0, queryIndex);
};

export const requestLogger = pinoHttp({
  logger,
  serializers: {
    req: (req: Request) => ({
      id: req.id,
      method: req.method,
      url: safePath(req.url),
    }),
  },
  genReqId: (req: Request) => {
    const existingId = req.headers["x-request-id"];
    if (typeof existingId === "string" && existingId.trim() !== "") {
      return existingId;
    }
    return randomUUID();
  },
  customLogLevel: (_req: Request, res: Response, err?: Error) => {
    if (res.statusCode >= 500 || err) {
      return "error";
    }
    if (res.statusCode >= 400) {
      return "warn";
    }
    return "info";
  },
  customSuccessMessage: (req: Request, res: Response) => {
    return `${req.method} ${safePath(req.url)} completed with status ${res.statusCode}`;
  },
  customErrorMessage: (req: Request, res: Response, err: Error) => {
    return `${req.method} ${safePath(req.url)} failed with status ${res.statusCode}: ${err.message}`;
  },
});
