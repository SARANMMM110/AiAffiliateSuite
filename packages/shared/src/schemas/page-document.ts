import { z } from "zod";

export const PageElementTypeSchema = z.enum([
  "image",
  "text",
  "button",
  "countdown",
  "rating",
  "video",
  "bonus",
  "optin",
  "html",
  "spacer",
  "divider",
  "testimonial",
  "features",
  "faq",
  "guarantee",
]);
export type PageElementType = z.infer<typeof PageElementTypeSchema>;

export const PageElementStyleSchema = z.object({
  marginTop: z.number().int().min(0).max(200).optional(),
  marginBottom: z.number().int().min(0).max(200).optional(),
  padding: z.number().int().min(0).max(120).optional(),
  textAlign: z.enum(["left", "center", "right"]).optional(),
  backgroundColor: z.string().max(32).optional(),
  color: z.string().max(32).optional(),
  borderRadius: z.number().int().min(0).max(64).optional(),
  fontSize: z.number().int().min(10).max(96).optional(),
  fontWeight: z.enum(["normal", "medium", "semibold", "bold"]).optional(),
  widthPercent: z.number().int().min(10).max(100).optional(),
});
export type PageElementStyle = z.infer<typeof PageElementStyleSchema>;

const baseElement = {
  id: z.string().uuid(),
  order: z.number().int().min(0),
  style: PageElementStyleSchema.default({}),
};

export const ImageElementSchema = z.object({
  ...baseElement,
  type: z.literal("image"),
  props: z.object({
    src: z.string().max(2048).default(""),
    alt: z.string().max(200).default(""),
    storageKey: z.string().max(512).optional(),
  }),
});

export const TextElementSchema = z.object({
  ...baseElement,
  type: z.literal("text"),
  props: z.object({
    content: z.string().max(20_000).default(""),
    variant: z.enum(["heading", "subheading", "body"]).default("body"),
  }),
});

export const ButtonElementSchema = z.object({
  ...baseElement,
  type: z.literal("button"),
  props: z.object({
    label: z.string().max(120).default("Get Started"),
    href: z.string().max(2048).default("#"),
    openInNewTab: z.boolean().default(true),
    variant: z.enum(["primary", "secondary", "ghost"]).default("primary"),
  }),
});

export const CountdownElementSchema = z.object({
  ...baseElement,
  type: z.literal("countdown"),
  props: z.object({
    endsAt: z.string().datetime().optional(),
    label: z.string().max(120).default("Offer ends in"),
  }),
});

export const RatingElementSchema = z.object({
  ...baseElement,
  type: z.literal("rating"),
  props: z.object({
    score: z.number().min(0).max(5).default(4.8),
    max: z.number().int().min(1).max(5).default(5),
    reviewCount: z.number().int().min(0).max(1_000_000).default(0),
    label: z.string().max(120).default("Customer rating"),
  }),
});

export const VideoElementSchema = z.object({
  ...baseElement,
  type: z.literal("video"),
  props: z.object({
    src: z.string().max(2048).default(""),
    poster: z.string().max(2048).optional(),
  }),
});

export const BonusElementSchema = z.object({
  ...baseElement,
  type: z.literal("bonus"),
  props: z.object({
    title: z.string().max(160).default("Bonus"),
    description: z.string().max(2000).default(""),
    imageSrc: z.string().max(2048).default(""),
    valueLabel: z.string().max(80).default(""),
  }),
});

export const OptinElementSchema = z.object({
  ...baseElement,
  type: z.literal("optin"),
  props: z.object({
    heading: z.string().max(160).default("Join the list"),
    buttonLabel: z.string().max(80).default("Subscribe"),
    placeholder: z.string().max(120).default("you@example.com"),
    successMessage: z
      .string()
      .max(200)
      .default("Thanks — check your inbox shortly."),
    formPublicKey: z.string().trim().max(128).optional().or(z.literal("")),
    consentLabel: z
      .string()
      .max(240)
      .default("I agree to receive marketing emails"),
  }),
});

export const HtmlElementSchema = z.object({
  ...baseElement,
  type: z.literal("html"),
  props: z.object({
    html: z.string().max(50_000).default(""),
  }),
});

export const SpacerElementSchema = z.object({
  ...baseElement,
  type: z.literal("spacer"),
  props: z.object({
    height: z.number().int().min(8).max(240).default(32),
  }),
});

export const DividerElementSchema = z.object({
  ...baseElement,
  type: z.literal("divider"),
  props: z.object({
    label: z.string().max(80).default(""),
  }),
});

export const TestimonialElementSchema = z.object({
  ...baseElement,
  type: z.literal("testimonial"),
  props: z.object({
    quote: z.string().max(2000).default("This offer exceeded my expectations."),
    author: z.string().max(120).default("Alex M."),
    role: z.string().max(160).default("Verified buyer"),
    avatarSrc: z.string().max(2048).default(""),
  }),
});

export const FeaturesElementSchema = z.object({
  ...baseElement,
  type: z.literal("features"),
  props: z.object({
    title: z.string().max(160).default("What you get"),
    items: z
      .array(
        z.object({
          title: z.string().max(120),
          description: z.string().max(400).default(""),
        }),
      )
      .max(8)
      .default([
        { title: "Fast results", description: "See value in the first session." },
        { title: "Proven system", description: "Built from real campaigns." },
        { title: "Done-for-you assets", description: "Copy, pages, and bonuses included." },
      ]),
  }),
});

export const FaqElementSchema = z.object({
  ...baseElement,
  type: z.literal("faq"),
  props: z.object({
    title: z.string().max(160).default("Frequently asked questions"),
    items: z
      .array(
        z.object({
          question: z.string().max(240),
          answer: z.string().max(1200),
        }),
      )
      .max(10)
      .default([
        {
          question: "How quickly will I get access?",
          answer: "Instantly after checkout — check your email for the delivery link.",
        },
        {
          question: "Is there a guarantee?",
          answer: "Yes. If it is not a fit, contact support within the stated window.",
        },
      ]),
  }),
});

export const GuaranteeElementSchema = z.object({
  ...baseElement,
  type: z.literal("guarantee"),
  props: z.object({
    title: z.string().max(160).default("30-day satisfaction guarantee"),
    description: z
      .string()
      .max(800)
      .default(
        "Try it risk-free. If you are not satisfied, reach out and we will make it right.",
      ),
  }),
});

export const PageElementSchema = z.discriminatedUnion("type", [
  ImageElementSchema,
  TextElementSchema,
  ButtonElementSchema,
  CountdownElementSchema,
  RatingElementSchema,
  VideoElementSchema,
  BonusElementSchema,
  OptinElementSchema,
  HtmlElementSchema,
  SpacerElementSchema,
  DividerElementSchema,
  TestimonialElementSchema,
  FeaturesElementSchema,
  FaqElementSchema,
  GuaranteeElementSchema,
]);
export type PageElement = z.infer<typeof PageElementSchema>;

export const PageSettingsSchema = z.object({
  backgroundColor: z.string().max(32).default("#f6f3ee"),
  containerBackground: z.string().max(32).default("#ffffff"),
  containerMaxWidth: z.number().int().min(320).max(1200).default(760),
  containerPadding: z.number().int().min(0).max(96).default(32),
  containerRadius: z.number().int().min(0).max(48).default(28),
  backgroundUrl: z.string().max(2048).default(""),
  borderThickness: z.number().int().min(0).max(24).default(1),
  borderColor: z.string().max(32).default("#ddd5cb"),
  overlayOpacity: z.number().int().min(0).max(100).default(35),
  accentColor: z.string().max(32).default("#2f6bff"),
  eyebrow: z.string().max(80).default(""),
  heroBadge: z.string().max(80).default(""),
  seoTitle: z.string().max(120).default(""),
  seoDescription: z.string().max(320).default(""),
  seoKeywords: z.string().max(240).default(""),
  ogImage: z.string().max(2048).default(""),
  faviconUrl: z.string().max(2048).default(""),
  canonicalUrl: z.string().max(2048).default(""),
  customCss: z.string().max(20_000).default(""),
  noIndex: z.boolean().default(false),
  hideBranding: z.boolean().default(false),
});
export type PageSettings = z.infer<typeof PageSettingsSchema>;

export const PageDocumentSchema = z.object({
  version: z.literal(1),
  settings: PageSettingsSchema.default({}),
  elements: z.array(PageElementSchema).max(100).default([]),
});
export type PageDocument = z.infer<typeof PageDocumentSchema>;

export function createEmptyPageDocument(
  overrides?: Partial<PageDocument>,
): PageDocument {
  return PageDocumentSchema.parse({
    version: 1,
    settings: {},
    elements: [],
    ...overrides,
  });
}
