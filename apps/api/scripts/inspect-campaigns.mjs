import { PrismaClient } from "@prisma/client";

const p = new PrismaClient();
const rows = await p.emailCampaign.findMany({
  orderBy: { createdAt: "desc" },
  take: 5,
  select: {
    id: true,
    name: true,
    status: true,
    htmlContent: true,
    textContent: true,
    createdAt: true,
  },
});

for (const r of rows) {
  console.log("---");
  console.log({
    id: r.id,
    name: r.name,
    status: r.status,
    hasToken: r.htmlContent.includes("{{unsubscribe_url}}"),
    hasWord: /unsubscribe/i.test(r.htmlContent),
    html: r.htmlContent,
    text: r.textContent,
  });
}

await p.$disconnect();
