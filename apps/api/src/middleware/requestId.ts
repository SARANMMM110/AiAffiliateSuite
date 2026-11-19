import type { NextFunction, Request, Response } from "express";
import { randomUUID } from "node:crypto";

export function requestId(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const id = (req.header("x-request-id") ?? randomUUID()).slice(0, 64);
  req.requestId = id;
  res.setHeader("X-Request-Id", id);
  next();
}
