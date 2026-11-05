import { z } from "zod";

const alphaNumericPunctuationRegex = /^[a-zA-Z0-9\s.,/()_-]+$/;
const alphaNumericStrictRegex = /^[a-zA-Z0-9_-]+$/;

export const postDetailSchema = z.object({
  post_code: z.union([z.string(), z.number()]).optional(),
  post_name: z.string()
    .trim()
    .min(1, "Post name is required")
    .max(200, "Post name cannot exceed 200 characters"),
  total_vacancy: z.union([z.string(), z.number()])
    .transform((val) => String(val))
    .refine((val) => val.trim().length > 0, "Total vacancy is required")
    .refine((val) => /^\d+$/.test(val), "Total vacancy must be a valid number"),
  pay_band: z.string()
    .trim()
    .min(1, "Pay band is required")
    .max(50, "Pay band cannot exceed 50 characters"),
});

export const saveStep1Schema = z.object({
  rec_id: z.union([z.string(), z.number()]).optional(),
  rec_number: z.string()
    .trim()
    .min(1, "Recruitment file/order no. is required")
    .max(100, "Recruitment file/order no. cannot exceed 100 characters")
    .regex(alphaNumericPunctuationRegex, "Recruitment file/order no. contains invalid characters"),
  rec_date: z.string()
    .trim()
    .min(1, "Order date is required"),
  rec_details: z.string()
    .trim()
    .min(1, "Recruitment details are required")
    .max(500, "Recruitment details cannot exceed 500 characters"),
  public_url_userdefined: z.string()
    .trim()
    .max(100, "URL suffix cannot exceed 100 characters")
    .regex(alphaNumericStrictRegex, "URL suffix can only contain alphanumeric characters, hyphens, or underscores")
    .optional()
    .or(z.literal("")),
  start_date: z.string().optional().or(z.literal("")),
  end_date: z.string().optional().or(z.literal("")),
  postDetails: z.array(postDetailSchema)
    .min(1, "At least one post detail is required"),
});

export const checkUniquenessSchema = z.object({
  rec_number: z.string().trim().optional(),
  public_url_userdefined: z.string().trim().optional(),
  current_rec_id: z.union([z.string(), z.number()]).optional(),
});

export const getSectionsQuerySchema = z.object({
  rec_id: z.string().min(1, "rec_id is required"),
  post_code: z.string().optional(),
});

export const reorderSectionsSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "rec_id is required"),
  post_code: z.union([z.string(), z.number()]).optional(),
  sections: z.array(
    z.object({
      sec_id: z.number(),
      sec_poition: z.number(),
      sec_active: z.union([z.boolean(), z.number()]).optional(),
    })
  ).min(1, "At least one section must be provided"),
});

export const updatePostFieldsSchema = z.object({
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  sec_id: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "sec_id is required"),
  fields: z.array(
    z.object({
      fieldname: z.string().min(1, "fieldname is required"),
      fieldlabel: z.string().optional(),
      field_placeholder: z.string().optional(),
      enabled: z.union([z.boolean(), z.number()]).optional(),
      mendatory: z.union([z.boolean(), z.number()]).optional(),
      field_order: z.number().optional(),
    })
  ).min(1, "At least one field must be provided"),
});

export const updatePostQualificationsSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).optional(),
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  qualifications: z.array(
    z.object({
      q_name: z.string().min(1, "q_name is required"),
      enabled: z.union([z.boolean(), z.number()]).optional(),
      mendatory: z.union([z.boolean(), z.number()]).optional(),
      slno: z.number().optional(),
    })
  ),
});

export const updatePostDocsSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).optional(),
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  documents: z.array(
    z.object({
      docname: z.string().min(1, "docname is required"),
      doc_display: z.string().optional(),
      enabled: z.union([z.boolean(), z.number()]).optional(),
      mendatory: z.union([z.boolean(), z.number()]).optional(),
      slno: z.number().optional(),
      tab_dependancy: z.string().optional(),
      field_dependancy: z.string().optional(),
      doc_size: z.union([z.string(), z.number()]).optional(),
    })
  ),
});

export const updatePostExperienceSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "rec_id is required"),
  posts: z.array(
    z.object({
      post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
      experience: z.union([z.boolean(), z.number()]).optional(),
      mandetory: z.union([z.boolean(), z.number()]).optional(),
    })
  ).optional(),
  post_code: z.union([z.string(), z.number()]).optional(),
  experience: z.union([z.boolean(), z.number()]).optional(),
  mandetory: z.union([z.boolean(), z.number()]).optional(),
});

export const updatePostCategoryAgeSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).optional(),
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  categories: z.array(
    z.object({
      category: z.string().min(1, "category is required"),
      pc_id: z.union([z.string(), z.number()]).optional(),
      age_min: z.union([z.string(), z.number()]).optional(),
      age_max: z.union([z.string(), z.number()]).optional(),
      fee: z.union([z.string(), z.number()]).optional(),
      enabled: z.union([z.boolean(), z.number()]).optional(),
    })
  ),
});

export const updateAgeCutoffDateSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).optional(),
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  cdate: z.string().optional().or(z.literal("")),
  enabled: z.union([z.boolean(), z.number()]).optional(),
});

export const updateInstructionPageSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "rec_id is required"),
  post_code: z.union([z.string(), z.number()]).optional(),
  instruction: z.string().min(1, "instruction is required"),
});

export const updateAcknowledgementPageSchema = z.object({
  rec_id: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "rec_id is required"),
  post_code: z.union([z.string(), z.number()]).refine((val) => Boolean(val), "post_code is required"),
  ack_page: z.string().min(1, "ack_page is required"),
});



