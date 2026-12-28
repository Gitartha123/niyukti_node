import { z } from "zod";

export const candidateBasicInfoSchema = z.object({
  post_code: z.union([z.string(), z.number()]).refine((v) => Number(v) > 0, "Please select a post"),
  fields: z.record(z.string(), z.any()),
  mobile_confirm: z.string().optional(),
  email_confirm: z.string().optional(),
});

export const candidateQualificationItemSchema = z.object({
  q_name: z.string().trim().min(1),
  board: z.string().trim().optional().default(""),
  institution_name: z.string().trim().optional().default(""),
  subjects: z.string().trim().optional().default(""),
  yr_passing: z.union([z.string(), z.number()]).optional().default(""),
  class: z.union([z.string(), z.number()]).optional().default(""),
  percent: z.union([z.string(), z.number()]).optional().default(""),
  duration: z.union([z.string(), z.number()]).optional().default(""),
});

export const candidateQualificationsSchema = z.object({
  qualifications: z.array(candidateQualificationItemSchema),
});

export const candidateExperienceSchema = z.object({
  sl_no: z.union([z.string(), z.number()]).optional(),
  duration: z.union([z.string(), z.number()]).refine(
    (v) => /^\d{1,3}$/.test(String(v).trim()) && Number(v) > 0,
    "Duration (in months) must be a positive number (max 999)"
  ),
  institution: z.string().trim().min(1, "Name of Office is required").max(70),
  nature_of_work: z.string().trim().min(1, "Name of the post / nature of work is required").max(250),
});

export const candidateDocumentUploadSchema = z.object({
  field_name: z.string().trim().min(1, "Document field name is required").max(40),
  file_name: z.string().trim().min(1, "File name is required").max(255),
  file_data: z.string().min(1, "File content is required"),
});

export const candidateLookupSchema = z.object({
  reg_no: z.union([z.string(), z.number()]).refine(
    (v) => /^\d{6,7}$/.test(String(v).trim()),
    "Registration No. must be 6–7 digits"
  ),
  dob: z.string().trim().min(1, "Date of Birth is required"),
  mobile: z.string().trim().regex(/^\d{10}$/, "Mobile number must be 10 digits"),
  purpose: z.enum(["resume", "print", "admit"]).optional().default("resume"),
});
