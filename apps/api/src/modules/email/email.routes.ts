import { Router } from "express";
import {
  AiEmailAssistSchema,
  AnalyticsQuerySchema,
  CampaignAudienceSchema,
  ConsentUpdateSchema,
  CreateEmailCampaignSchema,
  CreateEmailDraftSchema,
  CreateEmailListSchema,
  CreateEmailTagSchema,
  CreateEmailTemplateSchema,
  CreateSegmentSchema,
  CreateSubscriberSchema,
  CreateSubscriptionFormSchema,
  CreateAutomationSchema,
  EnrollAutomationSchema,
  ListMembersSchema,
  PublicSubscribeSchema,
  ScheduleCampaignSchema,
  SubscriberQuerySchema,
  TagAssignSchema,
  UpdateEmailCampaignSchema,
  UpdateEmailDraftSchema,
  UpdateEmailListSchema,
  UpdateEmailTagSchema,
  UpdateEmailTemplateSchema,
  UpdateSegmentSchema,
  UpdateSubscriberSchema,
  UpsertEmailDeliverySettingsSchema,
  UpdateSubscriptionFormSchema,
} from "@aas/shared";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { asyncHandler } from "../../middleware/asyncHandler.js";
import { sendSuccess } from "../../utils/response.js";
import * as subscribers from "./subscribers.service.js";
import * as lists from "./lists.service.js";
import * as tags from "./tags.service.js";
import * as segments from "./segments.service.js";
import * as forms from "./forms.service.js";
import * as composer from "./composer.service.js";
import * as campaigns from "./campaigns.service.js";
import * as delivery from "./delivery.service.js";
import * as automations from "./automations.service.js";
import * as aiAssist from "./ai-assist.service.js";
import * as analytics from "./analytics.service.js";
import * as settings from "./settings.service.js";
import { addListMembers } from "./lists.service.js";
import { onListJoined } from "./automations.service.js";

export const emailRouter: Router = Router();
emailRouter.use(requireAuth);

emailRouter.get(
  "/overview",
  asyncHandler(async (req, res) => {
    const q = AnalyticsQuerySchema.parse(req.query);
    const data = await analytics.getEmailOverview(req.user!.id, {
      from: q.from ? new Date(q.from) : undefined,
      to: q.to ? new Date(q.to) : undefined,
    });
    sendSuccess(res, data);
  }),
);

emailRouter.get(
  "/settings",
  asyncHandler(async (req, res) => {
    const data = await settings.getDeliverySettings(req.user!.id);
    sendSuccess(res, { settings: data });
  }),
);

emailRouter.put(
  "/settings",
  asyncHandler(async (req, res) => {
    const input = UpsertEmailDeliverySettingsSchema.parse(req.body);
    const data = await settings.upsertDeliverySettings(req.user!.id, input);
    sendSuccess(res, { settings: data });
  }),
);

emailRouter.post(
  "/settings/test-imap",
  asyncHandler(async (req, res) => {
    const data = await settings.testImapConnection(req.user!.id);
    sendSuccess(res, data);
  }),
);

emailRouter.post(
  "/settings/send-test",
  asyncHandler(async (req, res) => {
    const body = z
      .object({
        toEmail: z.string().trim().email().max(320).optional(),
      })
      .parse(req.body ?? {});
    // Prefer the configured From email (real inbox) over the login account
    // which may be a local/dev address like admin@test.local.
    const saved = await settings.getDeliverySettings(req.user!.id);
    const toEmail =
      body.toEmail ||
      saved.fromEmail ||
      saved.replyToEmail ||
      req.user!.email;
    const data = await settings.sendTestEmail(req.user!.id, toEmail);
    sendSuccess(res, data);
  }),
);

// Subscribers
emailRouter.get(
  "/subscribers",
  asyncHandler(async (req, res) => {
    const q = SubscriberQuerySchema.parse(req.query);
    const data = await subscribers.listSubscribers(req.user!.id, q);
    sendSuccess(res, { items: data.items }, 200, {
      page: data.page,
      pageSize: data.pageSize,
      total: data.total,
      totalPages: data.totalPages,
    });
  }),
);

emailRouter.post(
  "/subscribers",
  asyncHandler(async (req, res) => {
    const input = CreateSubscriberSchema.parse(req.body);
    const data = await subscribers.createSubscriber(req.user!.id, input);
    sendSuccess(res, { subscriber: data }, 201);
  }),
);

emailRouter.post(
  "/subscribers/clean",
  asyncHandler(async (req, res) => {
    const data = await subscribers.cleanSubscriberList(req.user!.id);
    sendSuccess(res, data);
  }),
);

emailRouter.get(
  "/subscribers/:id",
  asyncHandler(async (req, res) => {
    const data = await subscribers.getSubscriber(req.user!.id, String(req.params.id));
    sendSuccess(res, { subscriber: data });
  }),
);

emailRouter.patch(
  "/subscribers/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateSubscriberSchema.parse(req.body);
    const data = await subscribers.updateSubscriber(
      req.user!.id,
      String(req.params.id),
      input,
    );
    sendSuccess(res, { subscriber: data });
  }),
);

emailRouter.delete(
  "/subscribers/:id",
  asyncHandler(async (req, res) => {
    const data = await subscribers.deleteSubscriber(req.user!.id, String(req.params.id));
    sendSuccess(res, data);
  }),
);

emailRouter.post(
  "/subscribers/:id/consent",
  asyncHandler(async (req, res) => {
    const input = ConsentUpdateSchema.parse(req.body);
    const data = await subscribers.setMarketingConsent(
      req.user!.id,
      String(req.params.id),
      {
        ...input,
        ipAddress: req.ip,
        userAgent: req.get("user-agent") ?? undefined,
      },
    );
    sendSuccess(res, { subscriber: data });
  }),
);

emailRouter.post(
  "/subscribers/:id/tags",
  asyncHandler(async (req, res) => {
    const input = TagAssignSchema.parse(req.body);
    const data = await tags.assignTags(
      req.user!.id,
      String(req.params.id),
      input.tagIds,
    );
    sendSuccess(res, data);
  }),
);

emailRouter.delete(
  "/subscribers/:id/tags/:tagId",
  asyncHandler(async (req, res) => {
    const data = await tags.removeTag(
      req.user!.id,
      String(req.params.id),
      String(req.params.tagId),
    );
    sendSuccess(res, data);
  }),
);

// Lists
emailRouter.get(
  "/lists",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { items: await lists.listLists(req.user!.id) });
  }),
);

emailRouter.post(
  "/lists",
  asyncHandler(async (req, res) => {
    const input = CreateEmailListSchema.parse(req.body);
    const data = await lists.createList(req.user!.id, input);
    sendSuccess(res, { list: data }, 201);
  }),
);

emailRouter.get(
  "/lists/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { list: await lists.getList(req.user!.id, String(req.params.id)) });
  }),
);

emailRouter.patch(
  "/lists/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateEmailListSchema.parse(req.body);
    sendSuccess(res, {
      list: await lists.updateList(req.user!.id, String(req.params.id), input),
    });
  }),
);

emailRouter.delete(
  "/lists/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await lists.deleteList(req.user!.id, String(req.params.id)));
  }),
);

emailRouter.post(
  "/lists/:id/members",
  asyncHandler(async (req, res) => {
    const input = ListMembersSchema.parse(req.body);
    const data = await addListMembers(
      req.user!.id,
      String(req.params.id),
      input.subscriberIds,
    );
    for (const subscriberId of input.subscriberIds) {
      await onListJoined(req.user!.id, String(req.params.id), subscriberId);
    }
    sendSuccess(res, data);
  }),
);

emailRouter.delete(
  "/lists/:id/members/:subscriberId",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await lists.removeListMember(
        req.user!.id,
        String(req.params.id),
        String(req.params.subscriberId),
      ),
    );
  }),
);

// Tags
emailRouter.get(
  "/tags",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { items: await tags.listTags(req.user!.id) });
  }),
);

emailRouter.post(
  "/tags",
  asyncHandler(async (req, res) => {
    const input = CreateEmailTagSchema.parse(req.body);
    sendSuccess(res, { tag: await tags.createTag(req.user!.id, input.name) }, 201);
  }),
);

emailRouter.patch(
  "/tags/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateEmailTagSchema.parse(req.body);
    sendSuccess(res, {
      tag: await tags.renameTag(req.user!.id, String(req.params.id), input.name),
    });
  }),
);

emailRouter.delete(
  "/tags/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await tags.deleteTag(req.user!.id, String(req.params.id)));
  }),
);

// Segments
emailRouter.get(
  "/segments",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { items: await segments.listSegments(req.user!.id) });
  }),
);

emailRouter.post(
  "/segments",
  asyncHandler(async (req, res) => {
    const input = CreateSegmentSchema.parse(req.body);
    sendSuccess(
      res,
      { segment: await segments.createSegment(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.post(
  "/segments/preview",
  asyncHandler(async (req, res) => {
    const definition = CreateSegmentSchema.shape.definition.parse(
      req.body.definition ?? req.body,
    );
    sendSuccess(
      res,
      await subscribers.previewSegment(req.user!.id, definition),
    );
  }),
);

emailRouter.get(
  "/segments/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      segment: await segments.getSegment(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.get(
  "/segments/:id/preview",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await segments.previewSavedSegment(req.user!.id, String(req.params.id)),
    );
  }),
);

emailRouter.patch(
  "/segments/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateSegmentSchema.parse(req.body);
    sendSuccess(res, {
      segment: await segments.updateSegment(req.user!.id, String(req.params.id), input),
    });
  }),
);

emailRouter.delete(
  "/segments/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await segments.deleteSegment(req.user!.id, String(req.params.id)));
  }),
);

// Forms
emailRouter.get(
  "/forms",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      items: await forms.listSubscriptionForms(req.user!.id),
    });
  }),
);

emailRouter.post(
  "/forms",
  asyncHandler(async (req, res) => {
    const input = CreateSubscriptionFormSchema.parse(req.body);
    sendSuccess(
      res,
      { form: await forms.createSubscriptionForm(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.get(
  "/forms/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      form: await forms.getSubscriptionForm(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.patch(
  "/forms/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateSubscriptionFormSchema.parse(req.body);
    sendSuccess(res, {
      form: await forms.updateSubscriptionForm(
        req.user!.id,
        String(req.params.id),
        input,
      ),
    });
  }),
);

emailRouter.delete(
  "/forms/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await forms.deleteSubscriptionForm(req.user!.id, String(req.params.id)),
    );
  }),
);

// Templates & drafts
emailRouter.get(
  "/templates",
  asyncHandler(async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    sendSuccess(res, { items: await composer.listTemplates(req.user!.id, q) });
  }),
);

emailRouter.post(
  "/templates",
  asyncHandler(async (req, res) => {
    const input = CreateEmailTemplateSchema.parse(req.body);
    sendSuccess(
      res,
      { template: await composer.createTemplate(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.patch(
  "/templates/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateEmailTemplateSchema.parse(req.body);
    sendSuccess(res, {
      template: await composer.updateTemplate(req.user!.id, String(req.params.id), input),
    });
  }),
);

emailRouter.post(
  "/templates/:id/duplicate",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      template: await composer.duplicateTemplate(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.delete(
  "/templates/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await composer.deleteTemplate(req.user!.id, String(req.params.id)));
  }),
);

emailRouter.get(
  "/drafts",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { items: await composer.listDrafts(req.user!.id) });
  }),
);

emailRouter.post(
  "/drafts",
  asyncHandler(async (req, res) => {
    const input = CreateEmailDraftSchema.parse(req.body);
    sendSuccess(
      res,
      { draft: await composer.createDraft(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.patch(
  "/drafts/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateEmailDraftSchema.parse(req.body);
    sendSuccess(res, {
      draft: await composer.updateDraft(req.user!.id, String(req.params.id), input),
    });
  }),
);

emailRouter.post(
  "/drafts/:id/duplicate",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      draft: await composer.duplicateDraft(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.post(
  "/drafts/:id/save-template",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      template: await composer.saveDraftAsTemplate(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.delete(
  "/drafts/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await composer.deleteDraft(req.user!.id, String(req.params.id)));
  }),
);

emailRouter.post(
  "/preview",
  asyncHandler(async (req, res) => {
    sendSuccess(res, composer.previewContent(req.body));
  }),
);

emailRouter.post(
  "/blocks/render",
  asyncHandler(async (req, res) => {
    const { blocksToEmailContent } = await import("./email-blocks.js");
    const blocks = Array.isArray(req.body.blocks) ? req.body.blocks : [];
    sendSuccess(res, blocksToEmailContent(blocks));
  }),
);

// Campaigns
emailRouter.get(
  "/campaigns",
  asyncHandler(async (req, res) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const q = typeof req.query.q === "string" ? req.query.q : undefined;
    sendSuccess(res, {
      items: await campaigns.listCampaigns(req.user!.id, { status, q }),
    });
  }),
);

emailRouter.post(
  "/campaigns",
  asyncHandler(async (req, res) => {
    const input = CreateEmailCampaignSchema.parse(req.body);
    sendSuccess(
      res,
      { campaign: await campaigns.createCampaign(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.get(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      campaign: await campaigns.getCampaign(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.patch(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    const input = UpdateEmailCampaignSchema.parse(req.body);
    sendSuccess(res, {
      campaign: await campaigns.updateCampaign(
        req.user!.id,
        String(req.params.id),
        input,
      ),
    });
  }),
);

emailRouter.delete(
  "/campaigns/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, await campaigns.deleteCampaign(req.user!.id, String(req.params.id)));
  }),
);

emailRouter.post(
  "/campaigns/:id/duplicate",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      campaign: await campaigns.duplicateCampaign(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.get(
  "/campaigns/:id/audience-estimate",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await campaigns.estimateAudience(req.user!.id, String(req.params.id)),
    );
  }),
);

emailRouter.get(
  "/campaigns/:id/deliveries",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await campaigns.listCampaignDeliveries(
        req.user!.id,
        String(req.params.id),
      ),
    );
  }),
);

emailRouter.post(
  "/campaigns/:id/schedule",
  asyncHandler(async (req, res) => {
    const input = ScheduleCampaignSchema.parse(req.body);
    sendSuccess(res, {
      campaign: await campaigns.scheduleCampaign(
        req.user!.id,
        String(req.params.id),
        new Date(input.scheduledAt),
        input.timezone,
      ),
    });
  }),
);

emailRouter.post(
  "/campaigns/:id/send",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      campaign: await campaigns.queueCampaignNow(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.post(
  "/campaigns/:id/pause",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      campaign: await campaigns.pauseCampaign(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.post(
  "/campaigns/:id/cancel",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      campaign: await campaigns.cancelCampaign(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.post(
  "/campaigns/:id/resume",
  asyncHandler(async (req, res) => {
    // Resume paused/scheduled drafts into the queue using the same send path.
    sendSuccess(res, {
      campaign: await campaigns.queueCampaignNow(
        req.user!.id,
        String(req.params.id),
      ),
    });
  }),
);

emailRouter.post(
  "/audience/estimate",
  asyncHandler(async (req, res) => {
    const audience = CampaignAudienceSchema.parse(req.body);
    // Temporary campaign-less estimate via resolve + eligibility
    const ids = await subscribers.resolveAudienceSubscriberIds(
      req.user!.id,
      audience,
    );
    sendSuccess(res, { totalMatching: ids.length, subscriberIds: ids });
  }),
);

// Automations
emailRouter.get(
  "/automations",
  asyncHandler(async (req, res) => {
    sendSuccess(res, { items: await automations.listAutomations(req.user!.id) });
  }),
);

emailRouter.post(
  "/automations",
  asyncHandler(async (req, res) => {
    const input = CreateAutomationSchema.parse(req.body);
    sendSuccess(
      res,
      { automation: await automations.createAutomation(req.user!.id, input) },
      201,
    );
  }),
);

emailRouter.get(
  "/automations/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      automation: await automations.getAutomation(req.user!.id, String(req.params.id)),
    });
  }),
);

emailRouter.post(
  "/automations/:id/status",
  asyncHandler(async (req, res) => {
    const status = req.body.status as "DRAFT" | "ACTIVE" | "PAUSED" | "ARCHIVED";
    sendSuccess(res, {
      automation: await automations.setAutomationStatus(
        req.user!.id,
        String(req.params.id),
        status,
      ),
    });
  }),
);

emailRouter.post(
  "/automations/:id/enroll",
  asyncHandler(async (req, res) => {
    const input = EnrollAutomationSchema.parse(req.body);
    sendSuccess(
      res,
      await automations.enrollSubscribers(
        req.user!.id,
        String(req.params.id),
        input.subscriberIds,
      ),
    );
  }),
);

emailRouter.delete(
  "/automations/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await automations.deleteAutomation(req.user!.id, String(req.params.id)),
    );
  }),
);

emailRouter.get(
  "/automations/:id/enrollments",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      items: await automations.listEnrollments(
        req.user!.id,
        String(req.params.id),
      ),
    });
  }),
);

// AI assist
emailRouter.post(
  "/ai/assist",
  asyncHandler(async (req, res) => {
    const input = AiEmailAssistSchema.parse(req.body);
    sendSuccess(res, await aiAssist.runEmailAiAssist(req.user!.id, input));
  }),
);

// Analytics
emailRouter.get(
  "/analytics/campaigns/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await analytics.getCampaignAnalytics(req.user!.id, String(req.params.id)),
    );
  }),
);

emailRouter.get(
  "/analytics/growth",
  asyncHandler(async (req, res) => {
    const q = AnalyticsQuerySchema.parse(req.query);
    sendSuccess(
      res,
      {
        items: await analytics.getSubscriberGrowth(
          req.user!.id,
          q.from ? new Date(q.from) : undefined,
          q.to ? new Date(q.to) : undefined,
        ),
      },
    );
  }),
);

emailRouter.get(
  "/analytics/automations/:id",
  asyncHandler(async (req, res) => {
    sendSuccess(
      res,
      await analytics.getAutomationAnalytics(req.user!.id, String(req.params.id)),
    );
  }),
);

emailRouter.get(
  "/analytics/tags",
  asyncHandler(async (req, res) => {
    sendSuccess(res, {
      items: await analytics.getTagDistribution(req.user!.id),
    });
  }),
);

export const publicEmailRouter: Router = Router();

publicEmailRouter.post(
  "/subscribe/:publicKey",
  asyncHandler(async (req, res) => {
    const input = PublicSubscribeSchema.parse(req.body);
    const data = await forms.publicSubscribe(String(req.params.publicKey), input, {
      ipAddress: req.ip,
      userAgent: req.get("user-agent") ?? undefined,
    });
    sendSuccess(res, data);
  }),
);

function applyUnsubscribeSecurityHeaders(res: import("express").Response) {
  // Bearer token in URL — never leak via Referer to third parties.
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
}

publicEmailRouter.get(
  "/unsubscribe/:token",
  asyncHandler(async (req, res) => {
    applyUnsubscribeSecurityHeaders(res);
    const accept = req.get("accept") ?? "";
    const data = await delivery.processUnsubscribeToken(String(req.params.token));
    // Browser-friendly confirmation without third-party assets or scripts.
    if (accept.includes("text/html")) {
      res
        .status(200)
        .type("html")
        .send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="referrer" content="no-referrer"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Unsubscribed</title>
  <style>
    body{font-family:system-ui,sans-serif;max-width:32rem;margin:3rem auto;padding:0 1rem;color:#1a1a1a}
  </style>
</head>
<body>
  <h1>You are unsubscribed</h1>
  <p>You will no longer receive marketing emails from this sender.</p>
  <p data-testid="unsubscribe-confirmed">Preference saved.</p>
</body>
</html>`);
      return;
    }
    sendSuccess(res, data);
  }),
);

publicEmailRouter.post(
  "/unsubscribe/:token",
  asyncHandler(async (req, res) => {
    applyUnsubscribeSecurityHeaders(res);
    const data = await delivery.processUnsubscribeToken(String(req.params.token));
    sendSuccess(res, data);
  }),
);

publicEmailRouter.get(
  "/t/open/:token.gif",
  asyncHandler(async (req, res) => {
    applyUnsubscribeSecurityHeaders(res);
    await delivery.trackOpen(String(req.params.token));
    const gif = Buffer.from(
      "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
      "base64",
    );
    res.setHeader("Content-Type", "image/gif");
    res.status(200).send(gif);
  }),
);

publicEmailRouter.get(
  "/t/click/:token",
  asyncHandler(async (req, res) => {
    applyUnsubscribeSecurityHeaders(res);
    const url = typeof req.query.u === "string" ? req.query.u : "";
    const data = await delivery.trackClick({ token: String(req.params.token), url });
    res.redirect(302, data.redirectTo);
  }),
);

publicEmailRouter.post(
  "/webhooks/provider",
  asyncHandler(async (req, res) => {
    const data = await delivery.ingestProviderWebhook({
      secret:
        (req.get("x-email-webhook-secret") as string | undefined) ??
        req.body.secret,
      providerEventId: String(req.body.providerEventId ?? ""),
      providerMessageId: req.body.providerMessageId
        ? String(req.body.providerMessageId)
        : undefined,
      type: req.body.type,
      meta: req.body.meta,
    });
    sendSuccess(res, data);
  }),
);
