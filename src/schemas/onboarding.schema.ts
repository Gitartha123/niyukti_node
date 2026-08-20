import { z } from "zod";

const alphaNumericCharsRegex = /^[a-zA-Z0-9\s.,-]+$/; // Allow basic punctuation for address and names
const alphaNumericStrictRegex = /^[a-zA-Z0-9]+$/;

export const addOfficeSchema = z.object({
    state: z.string().min(1, "State is required"),
    office_name: z.string()
        .min(1, "Office Name is required")
        .regex(alphaNumericCharsRegex, "Office Name contains invalid characters"),
    office_code: z.string()
        .min(1, "Office Code is required")
        .regex(alphaNumericStrictRegex, "Office Code can only contain letters and numbers without spaces"),
    office_address: z.string()
        .min(1, "Office Address is required")
        .regex(alphaNumericCharsRegex, "Office Address contains invalid characters"),
    district: z.string()
        .min(1, "District is required")
        .regex(alphaNumericCharsRegex, "District contains invalid characters"),
    rec_enable: z.string()
        .min(1, "Recruitment Enable is required")
        .regex(alphaNumericCharsRegex, "Invalid characters in Recruitment Enable"),
    office_email: z.string()
        .min(1, "Office Email is required")
        .email("Please enter a valid email address")
});
