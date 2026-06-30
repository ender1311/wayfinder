import { z } from "zod";

export const savedLinkSourceSchema = z.enum([
  "home",
  "plan",
  "collection",
  "prayer-builder",
]);

export const savedLinkCreateInputSchema = z.object({
  branchUrl: z.string().min(1),
  branchLinkId: z.string().nullable().optional(),
  fallbackUrl: z.string().min(1),
  campaign: z.string(),
  channel: z.string().optional(),
  feature: z.string().optional(),
  tags: z.array(z.string()).optional(),
  data: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
    .refine((obj) => Object.keys(obj).length <= 50, "data must not exceed 50 keys")
    .refine(
      (obj) => JSON.stringify(obj).length <= 10_000,
      "data payload must not exceed 10 000 characters when serialized",
    )
    .optional(),
  source: savedLinkSourceSchema,
  title: z.string().optional(),
});

export type SavedLinkCreateInput = z.infer<typeof savedLinkCreateInputSchema>;
