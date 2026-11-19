import { Router } from "express";
import {
  ConnectWhitelabelDomainSchema,
  UpdateWhitelabelBrandSchema,
} from "@aas/shared";
import { z } from "zod";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { requireAuth } from "../../middleware/auth.js";
import { sendSuccess } from "../../utils/response.js";
import * as whitelabel from "./whitelabel.service.js";

export const whitelabelRouter: Router = Router();

/** Public brand for an ACTIVE custom domain (no auth). */
whitelabelRouter.get(
  "/public-brand",
  asyncHandler(async (req, res) => {
    const hostname = z
      .string()
      .trim()
      .min(1)
      .max(253)
      .parse(req.query.hostname ?? req.hostname);
    const brand = await whitelabel.getPublicBrandByHostname(hostname);
    sendSuccess(res, { brand });
  }),
);

whitelabelRouter.use(requireAuth);

whitelabelRouter.get(
  "/domains",
  asyncHandler(async (req, res) => {
    const domains = await whitelabel.listWhitelabelDomains(req.user!.id);
    sendSuccess(res, { domains });
  }),
);

whitelabelRouter.post(
  "/domains",
  asyncHandler(async (req, res) => {
    const input = ConnectWhitelabelDomainSchema.parse(req.body);
    const domain = await whitelabel.connectWhitelabelDomain(req.user!.id, input);
    const guide = whitelabel.buildDnsGuide(domain.hostname, domain.verifyToken);
    sendSuccess(res, { domain, ...guide }, 201);
  }),
);

whitelabelRouter.get(
  "/domains/:domainId/dns-guide",
  asyncHandler(async (req, res) => {
    const domainId = z.string().uuid().parse(req.params.domainId);
    const guide = await whitelabel.getDnsGuideForDomain(req.user!.id, domainId);
    sendSuccess(res, guide);
  }),
);

whitelabelRouter.post(
  "/domains/:domainId/dns-done",
  asyncHandler(async (req, res) => {
    const domainId = z.string().uuid().parse(req.params.domainId);
    const notes = z
      .string()
      .trim()
      .max(1000)
      .optional()
      .nullable()
      .parse(req.body?.notes ?? null);
    const domain = await whitelabel.markDnsDone(req.user!.id, domainId, notes);
    sendSuccess(res, { domain });
  }),
);

whitelabelRouter.post(
  "/domains/:domainId/verify",
  asyncHandler(async (req, res) => {
    const domainId = z.string().uuid().parse(req.params.domainId);
    const force = z.boolean().optional().parse(req.body?.force);
    const domain = await whitelabel.verifyWhitelabelDomain(
      req.user!.id,
      domainId,
      { force },
    );
    sendSuccess(res, { domain });
  }),
);

whitelabelRouter.post(
  "/domains/:domainId/disconnect",
  asyncHandler(async (req, res) => {
    const domainId = z.string().uuid().parse(req.params.domainId);
    const domain = await whitelabel.disconnectWhitelabelDomain(
      req.user!.id,
      domainId,
    );
    sendSuccess(res, { domain });
  }),
);

whitelabelRouter.patch(
  "/domains/:domainId/branding",
  asyncHandler(async (req, res) => {
    const domainId = z.string().uuid().parse(req.params.domainId);
    const input = UpdateWhitelabelBrandSchema.parse(req.body);
    const domain = await whitelabel.updateWhitelabelBrand(
      req.user!.id,
      domainId,
      input,
    );
    sendSuccess(res, { domain });
  }),
);
