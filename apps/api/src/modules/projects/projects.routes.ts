import { Router } from "express";
import {
  CreateProjectSchema,
  PaginationQuerySchema,
  UpdateProjectSchema,
} from "@aas/shared";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { prisma } from "../../database/prisma.js";
import { forbidden, notFound } from "../../utils/errors.js";
import { sendSuccess } from "../../utils/response.js";

export const projectsRouter: Router = Router();

projectsRouter.use(requireAuth);

function mapProject(p: {
  id: string;
  name: string;
  description: string | null;
  status: "ACTIVE" | "ARCHIVED";
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    status: p.status,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

projectsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = PaginationQuerySchema.parse(req.query);
    const where = { userId: req.user!.id };
    const [total, items] = await Promise.all([
      prisma.project.count({ where }),
      prisma.project.findMany({
        where,
        orderBy: { updatedAt: "desc" },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
    ]);
    sendSuccess(
      res,
      { items: items.map(mapProject) },
      200,
      {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    );
  }),
);

projectsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const input = CreateProjectSchema.parse(req.body);
    const project = await prisma.project.create({
      data: {
        userId: req.user!.id,
        name: input.name,
        description: input.description ?? null,
      },
    });
    sendSuccess(res, { project: mapProject(project) }, 201);
  }),
);

projectsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
    });
    if (!project) {
      throw notFound("Project not found");
    }
    if (project.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this project");
    }
    sendSuccess(res, { project: mapProject(project) });
  }),
);

projectsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateProjectSchema.parse(req.body);
    const existing = await prisma.project.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) {
      throw notFound("Project not found");
    }
    if (existing.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this project");
    }

    const project = await prisma.project.update({
      where: { id: existing.id },
      data: {
        name: input.name,
        description:
          input.description === undefined ? undefined : input.description,
        status: input.status,
      },
    });
    sendSuccess(res, { project: mapProject(project) });
  }),
);

projectsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    const existing = await prisma.project.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) {
      throw notFound("Project not found");
    }
    if (existing.userId !== req.user!.id && req.user!.role !== "ADMIN") {
      throw forbidden("You do not own this project");
    }
    await prisma.project.delete({ where: { id: existing.id } });
    sendSuccess(res, { deleted: true });
  }),
);
