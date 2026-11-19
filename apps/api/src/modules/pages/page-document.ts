import { randomUUID } from "node:crypto";
import {
  createEmptyPageDocument,
  PageDocumentSchema,
  PageSettingsSchema,
  type PageDocument,
  type PageElement,
} from "@aas/shared";
import { sanitizeUserHtml } from "../../utils/sanitize.js";

export function parsePageDocument(raw: unknown): PageDocument {
  const parsed = PageDocumentSchema.parse(raw);
  return {
    ...parsed,
    elements: parsed.elements.map((el) => {
      if (el.type === "html") {
        return {
          ...el,
          props: { ...el.props, html: sanitizeUserHtml(el.props.html) },
        };
      }
      return el;
    }),
  };
}

export function buildStarterDocument(input?: {
  headline?: string | null;
  subheadline?: string | null;
  body?: string | null;
  ctaLabel?: string | null;
  ctaHref?: string | null;
  imageSrc?: string | null;
  bonusTitle?: string | null;
  bonusDescription?: string | null;
  productName?: string | null;
}): PageDocument {
  const elements: PageElement[] = [];
  let order = 0;
  const product =
    input?.productName?.trim() ||
    input?.headline?.trim()?.split(/[:—|-]/)[0]?.trim() ||
    "this offer";
  const ctaHref = input?.ctaHref?.trim() || "#";
  const ctaLabel = input?.ctaLabel?.trim() || "Get instant access";

  elements.push({
    id: randomUUID(),
    type: "text",
    order: order++,
    style: {
      textAlign: "center",
      fontSize: 13,
      fontWeight: "semibold",
      color: "#2f6bff",
      marginBottom: 10,
    },
    props: {
      content: "LIMITED RELEASE · AFFILIATE OFFER",
      variant: "body",
    },
  });

  if (input?.imageSrc) {
    elements.push({
      id: randomUUID(),
      type: "image",
      order: order++,
      style: { textAlign: "center", marginBottom: 20, borderRadius: 24 },
      props: { src: input.imageSrc, alt: input.headline ?? "Product image" },
    });
  }

  elements.push({
    id: randomUUID(),
    type: "text",
    order: order++,
    style: {
      textAlign: "center",
      fontSize: 40,
      fontWeight: "bold",
      marginBottom: 12,
      color: "#1c1917",
    },
    props: {
      content:
        input?.headline?.trim() ||
        "Turn attention into buyers with a polished offer page",
      variant: "heading",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "text",
    order: order++,
    style: {
      textAlign: "center",
      fontSize: 18,
      marginBottom: 18,
      color: "#57534e",
    },
    props: {
      content:
        input?.subheadline?.trim() ||
        "A premium landing layout with proof, bonuses, urgency, and a clear next step — ready to customize in minutes.",
      variant: "subheading",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "rating",
    order: order++,
    style: { textAlign: "center", marginBottom: 22 },
    props: {
      score: 4.9,
      max: 5,
      reviewCount: 128,
      label: "Loved by early customers",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "button",
    order: order++,
    style: { textAlign: "center", marginBottom: 12 },
    props: {
      label: ctaLabel,
      href: ctaHref,
      openInNewTab: true,
      variant: "primary",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "text",
    order: order++,
    style: {
      textAlign: "center",
      fontSize: 13,
      marginBottom: 28,
      color: "#a8a29e",
    },
    props: {
      content: "Secure checkout · Instant delivery · Cancel-friendly support",
      variant: "body",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "divider",
    order: order++,
    style: { marginBottom: 24 },
    props: { label: "Why people choose it" },
  });

  elements.push({
    id: randomUUID(),
    type: "text",
    order: order++,
    style: { fontSize: 16, marginBottom: 20, color: "#57534e" },
    props: {
      content:
        input?.body?.trim() ||
        `${product} is presented with clear benefits, social proof, and a conversion-focused structure. Edit every block to match your exact promise — keep only claims you can verify.`,
      variant: "body",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "features",
    order: order++,
    style: { marginBottom: 28 },
    props: {
      title: "Inside this page package",
      items: [
        {
          title: "Conversion-ready hero",
          description: "Headline, proof, and CTA stacked for clarity.",
        },
        {
          title: "Benefit-led storytelling",
          description: "Explain outcomes without hype fluff.",
        },
        {
          title: "Urgency + bonuses",
          description: "Countdown and value-add blocks that feel premium.",
        },
        {
          title: "Trust closers",
          description: "Testimonials, FAQ, and a guarantee section.",
        },
      ],
    },
  });

  elements.push({
    id: randomUUID(),
    type: "video",
    order: order++,
    style: { marginBottom: 28, textAlign: "center" },
    props: { src: "", poster: "" },
  });

  elements.push({
    id: randomUUID(),
    type: "button",
    order: order++,
    style: { textAlign: "center", marginBottom: 28 },
    props: {
      label: "Watch the breakdown → then claim access",
      href: ctaHref,
      openInNewTab: true,
      variant: "secondary",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "countdown",
    order: order++,
    style: {
      textAlign: "center",
      marginBottom: 24,
      padding: 20,
      backgroundColor: "#e8efff",
      borderRadius: 20,
    },
    props: {
      label: "Enrollment window closes in",
      endsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
    },
  });

  elements.push({
    id: randomUUID(),
    type: "bonus",
    order: order++,
    style: {
      marginBottom: 24,
      padding: 20,
      backgroundColor: "#f3f0eb",
      borderRadius: 20,
    },
    props: {
      title: input?.bonusTitle?.trim() || "Bonus: Fast-start swipe file",
      description:
        input?.bonusDescription?.trim() ||
        "Get a ready-to-adapt checklist and example prompts so you can launch faster after purchase.",
      imageSrc: "",
      valueLabel: "Value $47",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "testimonial",
    order: order++,
    style: {
      marginBottom: 24,
      padding: 20,
      backgroundColor: "#fffcf9",
      borderRadius: 20,
    },
    props: {
      quote:
        "Clean layout, clear offer, and I didn’t need a designer to make it look premium. Swapped my copy and published the same day.",
      author: "Jordan Hale",
      role: "Affiliate marketer",
      avatarSrc: "",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "faq",
    order: order++,
    style: { marginBottom: 24 },
    props: {
      title: "Questions, answered",
      items: [
        {
          question: "Can I edit everything after generation?",
          answer:
            "Yes. Every block is editable — headlines, buttons, bonuses, FAQ, and styles.",
        },
        {
          question: "Does this include my affiliate link?",
          answer:
            "Your affiliate URL is wired into the primary CTA buttons so visitors go where you intend.",
        },
        {
          question: "Will this work on mobile?",
          answer:
            "The layout is responsive. Preview desktop, tablet, and mobile in the builder before publishing.",
        },
      ],
    },
  });

  elements.push({
    id: randomUUID(),
    type: "guarantee",
    order: order++,
    style: {
      marginBottom: 24,
      padding: 20,
      backgroundColor: "#dcfce7",
      borderRadius: 20,
      textAlign: "center",
    },
    props: {
      title: "Feel-good guarantee",
      description:
        "Stand behind your offer with a clear promise. Update this copy to match your real refund policy.",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "button",
    order: order++,
    style: { textAlign: "center", marginBottom: 20 },
    props: {
      label: ctaLabel,
      href: ctaHref,
      openInNewTab: true,
      variant: "primary",
    },
  });

  elements.push({
    id: randomUUID(),
    type: "optin",
    order: order++,
    style: {
      textAlign: "center",
      marginBottom: 8,
      padding: 20,
      backgroundColor: "#e8efff",
      borderRadius: 20,
    },
    props: {
      heading: "Prefer updates first?",
      buttonLabel: "Send me the details",
      placeholder: "you@example.com",
      successMessage: "Thanks — you are on the list.",
      consentLabel: "I agree to receive marketing emails",
      formPublicKey: "",
    },
  });

  return createEmptyPageDocument({
    settings: PageSettingsSchema.parse({
      backgroundColor: "#f6f3ee",
      containerBackground: "#ffffff",
      containerMaxWidth: 760,
      containerPadding: 36,
      containerRadius: 28,
      borderThickness: 1,
      borderColor: "#ddd5cb",
      accentColor: "#2f6bff",
      heroBadge: "Premium page",
      eyebrow: "AI Affiliate Suite",
    }),
    elements,
  });
}
