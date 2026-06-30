import { z } from "zod";
import { isSupportedLocale } from "@/i18n/locales";
import {
  isAllowedBranchFallbackUrl,
  isAllowedCustomLinkUrl,
  isAllowedTeamsWebhookUrl,
} from "@/lib/security/url-policy";

// /api/branch POST
export const createBranchLinkSchema = z.object({
  fallbackUrl: z
    .string()
    .url("Invalid fallback URL")
    .refine(
      isAllowedBranchFallbackUrl,
      "Fallback URL must use an approved YouVersion or Bible.com host",
    ),
  channel: z.string().optional(),
  campaign: z.string().min(1, "Campaign is required"),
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
});

// /api/branch/custom POST
export const createCustomBranchLinkSchema = z.object({
  url: z
    .string()
    .url("Invalid URL")
    .refine(isAllowedCustomLinkUrl, "URL must be a valid HTTPS URL without credentials"),
  iosUrl: z
    .string()
    .url("Invalid iOS URL")
    .refine(isAllowedCustomLinkUrl, "iOS URL must be a valid HTTPS URL without credentials")
    .optional(),
  androidUrl: z
    .string()
    .url("Invalid Android URL")
    .refine(isAllowedCustomLinkUrl, "Android URL must be a valid HTTPS URL without credentials")
    .optional(),
  campaign: z.string().min(1, "Campaign is required"),
  channel: z.string().optional(),
  feature: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

// /api/user/collections POST
export const addCollectionSchema = z.object({
  id: z.number().int().positive("Collection ID must be a positive integer"),
  title: z.string().min(1, "Collection title is required"),
  slug: z.string().min(1, "Collection slug is required"),
});

// /api/user/collections PATCH
export const updateCollectionSchema = z.object({
  id: z.number().int().positive("Collection ID must be a positive integer"),
  title: z.string().min(1, "Collection title is required"),
});

// /api/user/collections DELETE
export const deleteCollectionSchema = z.object({
  id: z.number().int().positive("Collection ID must be a positive integer"),
});

// /api/user/versions POST
export const addVersionSchema = z.object({
  id: z.string().min(1, "Version ID is required"),
  name: z.string().min(1, "Version name is required"),
});

// /api/user/versions PATCH
export const updateVersionSchema = z.object({
  id: z.string().min(1, "Version ID is required"),
  name: z.string().min(1, "Version name is required"),
});

// /api/user/versions DELETE
export const deleteVersionSchema = z.object({
  id: z.string().min(1, "Version ID is required"),
});

// /api/admin/notifications POST
export const createWebhookSchema = z.object({
  webhookUrl: z
    .string()
    .url("Invalid webhook URL format")
    .refine(
      isAllowedTeamsWebhookUrl,
      "Webhook URL must be an HTTPS Microsoft Teams webhook URL",
    ),
  channelName: z.string().optional(),
});

// /api/admin/notifications DELETE
export const deleteWebhookSchema = z.object({
  webhookId: z.string().min(1, "Webhook ID is required"),
});

// /api/admin/plan-collections POST
export const createPlanCollectionSchema = z.object({
  plan_id: z.string().min(1, "Plan ID is required"),
  set_id: z.string().min(1, "Set ID is required"),
  title: z.string().min(1, "Title is required"),
});

// /api/admin/plan-collections DELETE
export const deletePlanCollectionSchema = z.object({
  plan_id: z.string().min(1, "Plan ID is required"),
  set_id: z.string().min(1, "Set ID is required"),
});

// /api/admin/notifications/test POST
export const testWebhookSchema = z.object({
  webhookId: z.string().min(1, "Webhook ID is required"),
});

// /api/admin/plan-collections/import POST
export const importPlanCollectionsSchema = z.object({
  mappings: z
    .array(
      z.object({
        plan_id: z.string().min(1, "plan_id is required"),
        set_id: z.string().min(1, "set_id is required"),
        title: z.string().min(1, "title is required"),
      })
    )
    .min(1, "At least one mapping is required"),
});

const MAX_PLAN_PROCESS_LIMIT = 10000;
const DEFAULT_PLAN_PROCESS_LIMIT = 24;
const DEFAULT_PLAN_ARRAY_PROCESS_LIMIT = 8;

const planProcessShape = {
  set_id: z.number().int().positive("Invalid set_id"),
  target_langs: z.array(z.string()).optional(),
  plan_limit: z
    .number()
    .int()
    .min(1, "plan_limit must be between 1 and 10000")
    .max(MAX_PLAN_PROCESS_LIMIT, "plan_limit must be between 1 and 10000")
    .default(DEFAULT_PLAN_PROCESS_LIMIT),
  plan_array_limit: z
    .number()
    .int()
    .min(1, "plan_array_limit must be between 1 and 10000")
    .max(MAX_PLAN_PROCESS_LIMIT, "plan_array_limit must be between 1 and 10000")
    .default(DEFAULT_PLAN_ARRAY_PROCESS_LIMIT),
};

// /api/admin/plans/process POST
export const adminProcessPlansSchema = z.object(planProcessShape);

// /api/plans/process POST
export const processPlansSchema = z.object({
  ...planProcessShape,
  force_refresh: z.boolean().default(false),
});

// /api/master-collections POST
export const addMasterCollectionSchema = z.object({
  id: z.number().int().positive("Collection ID is required"),
  slug: z.string().trim().min(1, "Collection slug and title are required"),
  title: z.string().trim().min(1, "Collection slug and title are required"),
  category: z.string().trim().min(1).default("other"),
});

// /api/braze/plans/[planId]/in-any-set GET
export const inAnySetQuerySchema = z.object({
  ids: z
    .string()
    .transform((val) => val.split(",").map((id) => id.trim()).filter(Boolean))
    .pipe(z.array(z.string().min(1)).min(1).max(20)),
});

// /api/user/preferences PUT
export const updatePreferencesSchema = z
  .object({
    locale: z.string().refine(isSupportedLocale, "Unsupported locale").optional(),
    captionsEnabled: z.boolean().optional(),
  })
  .refine((v) => v.locale !== undefined || v.captionsEnabled !== undefined, {
    message: "At least one preference field is required",
  });
