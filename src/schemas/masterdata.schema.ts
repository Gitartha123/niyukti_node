import { z } from "zod";

const alphaNumericCharsRegex = /^[a-zA-Z0-9\s.,-]+$/;
const alphaDashRegex = /^[a-zA-Z0-9_-]+$/;

export const addQualificationSchema = z.object({
    q_name: z.string()
        .min(1, "Qualification Name is required")
        .max(20, "Qualification Name cannot exceed 20 characters")
        .regex(alphaDashRegex, "Qualification Name can only contain letters, numbers, underscores, and dashes"),
    q_displayname: z.string()
        .trim()
        .min(1, "Display Name is required")
        .max(70, "Display Name cannot exceed 70 characters")
        .regex(alphaNumericCharsRegex, "Display Name contains invalid characters")
});

export const addDocumentSchema = z.object({
    docname: z.string()
        .min(1, "Document Name is required")
        .regex(alphaNumericCharsRegex, "Document Name contains invalid characters"),
    doc_display: z.string()
        .trim()
        .min(1, "Document Display Name is required")
});

export const addReservationCategorySchema = z.object({
    category: z.string()
        .min(1, "Category is required")
        .regex(alphaNumericCharsRegex, "Category contains invalid characters")
});

export const addRejectionGroundSchema = z.object({
    post_code: z.union([z.string(), z.number()])
        .transform((val) => String(val))
        .refine((val) => /^\d+$/.test(val), "Post must be numeric")
        .refine((val) => val.length <= 12, "Post cannot exceed 12 characters"),
    ground: z.string()
        .min(1, "Rejection Ground is required")
        .max(200, "Rejection Ground cannot exceed 200 characters")
        .regex(/^[a-zA-Z0-9\s.,-]+$/, "Rejection Ground contains invalid characters"),
    office_id: z.union([z.string(), z.number()]).optional()
});

export const updateAppInputFieldSchema = z.object({
    fieldlabel: z.string()
        .trim()
        .min(1, "Field Label is required")
        .max(100, "Field Label cannot exceed 100 characters"),
    fieldlength: z.union([z.string(), z.number()])
        .transform((val) => Number(val))
        .refine((val) => !isNaN(val) && val > 0, "Field Length must be a positive number"),
    input_type: z.string()
        .min(1, "Input Type is required")
        .max(30, "Input Type cannot exceed 30 characters"),
    is_date: z.union([z.boolean(), z.number(), z.string()])
        .transform((val) => {
            if (typeof val === 'boolean') return val;
            if (typeof val === 'number') return val === 1;
            return val === 'true' || val === '1';
        })
});

export const saveFieldOptionsSchema = z.object({
    options: z.array(
        z.object({
            dropdown_text: z.string()
                .trim()
                .min(1, "Option label is required")
                .max(50, "Option label cannot exceed 50 characters"),
            dropdown_value: z.string()
                .trim()
                .min(1, "Option value is required")
                .max(30, "Option value cannot exceed 30 characters"),
        })
    ).refine((items) => {
        const seen = new Set<string>();
        for (const item of items) {
            const key = item.dropdown_value.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
        }
        return true;
    }, { message: "Duplicate option values are not allowed." }),
    syncToDrafts: z.boolean().optional().default(false),
});
