/**
 * Phase 3.8 — exactly ONE live Write Email request through the app API.
 * Does not print secrets. Exit non-zero on failure without retrying.
 */
import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const root = resolve(import.meta.dirname, "..");

// Ensure compiled/TS imports resolve via tsx when run with: npx tsx ...
async function main() {
  const { loadEnv, resetEnvCache, env } = await import(
    pathToFileURL(resolve(root, "src/config/env.ts")).href
  );
  const { createApp } = await import(
    pathToFileURL(resolve(root, "src/app.ts")).href
  );
  const {
    createAIRegistry,
    getAIRegistry,
    setAIRegistryForTests,
  } = await import(pathToFileURL(resolve(root, "src/services/ai/registry.ts")).href);
  const { prisma } = await import(
    pathToFileURL(resolve(root, "src/database/prisma.ts")).href
  );
  const request = (await import("supertest")).default;

  resetEnvCache();
  loadEnv();
  const cfg = env();

  const evidence = {
    startedAt: new Date().toISOString(),
    envSelection: {
      AI_DEFAULT_TEXT_PROVIDER: cfg.AI_DEFAULT_TEXT_PROVIDER,
      AI_DEFAULT_SPEECH_PROVIDER: cfg.AI_DEFAULT_SPEECH_PROVIDER,
      AI_DEFAULT_IMAGE_PROVIDER: cfg.AI_DEFAULT_IMAGE_PROVIDER,
      AI_DEFAULT_VOICE_TRAINING_PROVIDER: cfg.AI_DEFAULT_VOICE_TRAINING_PROVIDER,
      VIDEO_RENDERER: cfg.VIDEO_RENDERER,
      OPENAI_MODEL: cfg.OPENAI_MODEL,
      CREDIT_COST_WRITE_EMAIL: cfg.CREDIT_COST_WRITE_EMAIL,
      OPENAI_API_KEY_present: Boolean(cfg.OPENAI_API_KEY?.trim()),
      FFMPEG_PATH_present: Boolean(cfg.FFMPEG_PATH?.trim()),
    },
  };

  // Fresh registry from env (avoid singleton pollution)
  setAIRegistryForTests(null);
  const baseRegistry = createAIRegistry();
  evidence.registry = {
    text: baseRegistry.text.key,
    speech: baseRegistry.speech.key,
    image: baseRegistry.image.key,
    voiceTraining: baseRegistry.voiceTraining.key,
    video: baseRegistry.video.key,
    textConfigured: baseRegistry.text.isConfigured(),
  };

  if (evidence.registry.text !== "openai") {
    throw new Error(`Expected text=openai, got ${evidence.registry.text}`);
  }
  if (evidence.registry.speech !== "test") {
    throw new Error(`Expected speech=test, got ${evidence.registry.speech}`);
  }
  if (evidence.registry.image !== "test") {
    throw new Error(`Expected image=test, got ${evidence.registry.image}`);
  }
  if (evidence.registry.voiceTraining !== "test") {
    throw new Error(
      `Expected voiceTraining=test, got ${evidence.registry.voiceTraining}`,
    );
  }
  if (cfg.VIDEO_RENDERER !== "ffmpeg") {
    throw new Error(`Expected VIDEO_RENDERER=ffmpeg, got ${cfg.VIDEO_RENDERER}`);
  }

  let usageCapture = null;
  let callCount = 0;
  const wrapped = {
    ...baseRegistry,
    text: {
      ...baseRegistry.text,
      async generateText(req) {
        callCount += 1;
        if (callCount > 1) {
          throw new Error("Refusing more than one live text generation call");
        }
        const result = await baseRegistry.text.generateText(req);
        usageCapture = {
          inputUnits: result.usage?.inputUnits ?? null,
          outputUnits: result.usage?.outputUnits ?? null,
          providerRequestId: result.usage?.providerRequestId ?? null,
          textLength: result.text?.length ?? 0,
        };
        return result;
      },
    },
  };
  setAIRegistryForTests(wrapped);

  const app = createApp();
  const agent = request.agent(app);

  const email = `phase38_${Date.now()}@example.com`;
  const password = "Secret123";

  const register = await agent.post("/api/auth/register").send({
    email,
    password,
    fullName: "Phase38 Write Email Tester",
  });
  if (register.status !== 201 && register.status !== 200) {
    throw new Error(
      `Register failed status=${register.status} body=${JSON.stringify(register.body).slice(0, 200)}`,
    );
  }

  const setCookie = register.headers["set-cookie"] ?? [];
  const csrfPair = setCookie
    .map((c) => String(c).split(";")[0])
    .find((p) => p.startsWith("aas_csrf="));
  const csrf = csrfPair ? csrfPair.slice("aas_csrf=".length) : "";

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      creditAccount: { select: { balance: true, id: true } },
    },
  });
  if (!user?.creditAccount) {
    throw new Error("Registered user missing credit account");
  }
  if (user.creditAccount.balance < cfg.CREDIT_COST_WRITE_EMAIL) {
    throw new Error(
      `Insufficient credits: balance=${user.creditAccount.balance} need=${cfg.CREDIT_COST_WRITE_EMAIL}`,
    );
  }

  const ledgerBefore = await prisma.creditTransaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      amount: true,
      description: true,
      referenceId: true,
      createdAt: true,
    },
  });

  evidence.account = {
    emailMasked: email.replace(/^(.{6}).+(@.+)$/, "$1***$2"),
    userIdPrefix: user.id.slice(0, 8),
    startingBalance: user.creditAccount.balance,
    ledgerBeforeCount: ledgerBefore.length,
    ledgerBefore: ledgerBefore.map((t) => ({
      idPrefix: t.id.slice(0, 8),
      type: t.type,
      amount: t.amount,
      description: t.description,
      referenceIdPrefix: t.referenceId?.slice(0, 24) ?? null,
    })),
  };

  const topic =
    "Write a short, professional welcome email for a fictional software product called NovaDesk. Introduce the product, explain that it helps teams organize their daily work, and invite the reader to explore it.";

  const started = Date.now();
  const generate = await agent
    .post("/api/writes/generate")
    .set("X-CSRF-Token", csrf)
    .send({
      kind: "EMAIL",
      topic,
      audience: "new product trial users",
      tone: "professional",
    });
  const elapsedMs = Date.now() - started;

  const responseBodyText = JSON.stringify(generate.body);
  const secretLeak =
    /sk-[a-zA-Z0-9_-]{10,}/.test(responseBodyText) ||
    /Bearer\s+[A-Za-z0-9._-]+/i.test(responseBodyText) ||
    (cfg.OPENAI_API_KEY &&
      cfg.OPENAI_API_KEY.length > 8 &&
      responseBodyText.includes(cfg.OPENAI_API_KEY));

  evidence.request = {
    method: "POST",
    path: "/api/writes/generate",
    status: generate.status,
    elapsedMs,
    liveTextCalls: callCount,
  };

  evidence.security = {
    apiKeyInResponse: Boolean(secretLeak),
    authorizationHeaderInResponse: /authorization/i.test(responseBodyText) &&
      /Bearer/i.test(responseBodyText),
  };

  const writing = generate.body?.data?.writing;
  evidence.response = {
    ok: generate.status === 201,
    writingIdPrefix: writing?.id?.slice(0, 8) ?? null,
    kind: writing?.kind ?? null,
    title: writing?.title ?? null,
    providerKey: writing?.providerKey ?? null,
    creditCost: writing?.creditCost ?? null,
    creditTransactionIdPrefix: writing?.creditTransactionId?.slice(0, 8) ?? null,
    contentLength: writing?.content?.length ?? 0,
    contentPreview: writing?.content
      ? String(writing.content).slice(0, 400)
      : null,
    containsNovaDesk: writing?.content
      ? /NovaDesk/i.test(writing.content)
      : false,
    errorMessage: generate.body?.error?.message ?? generate.body?.message ?? null,
  };

  evidence.providerUsage = usageCapture;

  const balanceAfter = await prisma.creditAccount.findUnique({
    where: { userId: user.id },
    select: { balance: true },
  });
  const ledgerAfter = await prisma.creditTransaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      type: true,
      amount: true,
      description: true,
      referenceId: true,
      createdAt: true,
    },
  });

  const newTx = ledgerAfter.slice(ledgerBefore.length);
  evidence.credits = {
    balanceAfter: balanceAfter?.balance ?? null,
    expectedBalance:
      user.creditAccount.balance -
      (generate.status === 201 ? cfg.CREDIT_COST_WRITE_EMAIL : 0),
    newTransactions: newTx.map((t) => ({
      idPrefix: t.id.slice(0, 8),
      type: t.type,
      amount: t.amount,
      description: t.description,
      referenceIdPrefix: t.referenceId?.slice(0, 40) ?? null,
    })),
    debitCount: newTx.filter((t) => t.type === "AI_GENERATION").length,
    refundCount: newTx.filter((t) => t.type === "REFUND").length,
  };

  const saved = writing?.id
    ? await prisma.writeGeneration.findUnique({
        where: { id: writing.id },
        select: {
          id: true,
          kind: true,
          providerKey: true,
          creditCost: true,
          content: true,
        },
      })
    : null;

  evidence.persistence = saved
    ? {
        saved: true,
        idPrefix: saved.id.slice(0, 8),
        kind: saved.kind,
        providerKey: saved.providerKey,
        creditCost: saved.creditCost,
        contentLength: saved.content.length,
      }
    : { saved: false };

  evidence.finishedAt = new Date().toISOString();
  evidence.verdict =
    generate.status === 201 &&
    writing?.providerKey === "openai" &&
    (writing?.content?.length ?? 0) > 40 &&
    evidence.credits.debitCount === 1 &&
    evidence.credits.refundCount === 0 &&
    callCount === 1 &&
    !secretLeak
      ? "LIVE-VERIFIED"
      : generate.status !== 201
        ? "FAILED"
        : "FAILED";

  const outPath = resolve(root, "scripts/phase38-live-evidence.json");
  writeFileSync(outPath, JSON.stringify(evidence, null, 2), "utf8");
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`EVIDENCE_PATH=${outPath}`);

  await prisma.$disconnect();

  if (evidence.verdict !== "LIVE-VERIFIED") {
    process.exitCode = 1;
  }
}

main().catch(async (err) => {
  console.error("FATAL", err?.message ?? err);
  try {
    const { prisma } = await import(
      pathToFileURL(resolve(root, "src/database/prisma.ts")).href
    );
    await prisma.$disconnect();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
