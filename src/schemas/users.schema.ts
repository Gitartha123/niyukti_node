import { z } from "zod";
import { validatePassword } from "../utils/passwordPolicy.util";

export const usersSchema = {
    createDepartmentUser: z.object({
        office: z.string().or(z.number()),
        office_code: z.string().min(1, "Missing office code."),
        user_name: z.string().min(1, "System Generated User Name is required")
            .regex(/^[a-zA-Z0-9]+$/, "User Name can only contain letters and numbers"),
        user_level: z.string().or(z.number()),
        name: z.string().min(1, "Name is required").max(50, "Name cannot exceed 50 characters"),
        designation: z.string().min(1, "Designation is required").max(50, "Designation cannot exceed 50 characters"),
        mobile_no: z.string().regex(/^[0-9]{10}$/, "Mobile Number must be 10 digits"),
        email: z.string().email("Please enter a valid email address").max(50, "Email cannot exceed 50 characters"),
        access_key: z.string().min(1, "Password is required").superRefine((val, ctx) => {
            const validation = validatePassword(val);
            if (!validation.isValid) {
                ctx.addIssue({
                    code: z.ZodIssueCode.custom,
                    message: validation.errors.join(" "),
                });
            }
        }),
        reaccess_key: z.string()
    }).refine((data) => data.access_key === data.reaccess_key, {
        message: "Passwords do not match",
        path: ["reaccess_key"],
    }),
    updateDepartmentUser: z.object({
        office: z.string().or(z.number()),
        office_code: z.string().min(1, "Missing office code."),
        user_name: z.string().min(1, "System Generated User Name is required")
            .regex(/^[a-zA-Z0-9]+$/, "User Name can only contain letters and numbers"),
        user_level: z.string().or(z.number()),
        name: z.string().min(1, "Name is required").max(50, "Name cannot exceed 50 characters"),
        designation: z.string().min(1, "Designation is required").max(50, "Designation cannot exceed 50 characters"),
        mobile_no: z.string().regex(/^[0-9]{10}$/, "Mobile Number must be 10 digits"),
        email: z.string().email("Please enter a valid email address").max(50, "Email cannot exceed 50 characters"),
        access_key: z.string().optional().refine((val) => {
            if (!val) return true;
            const validation = validatePassword(val);
            return validation.isValid;
        }, {
            message: "Password does not meet complexity requirements"
        }),
        reaccess_key: z.string().optional()
    }).refine((data) => {
        if (data.access_key) {
            return data.access_key === data.reaccess_key;
        }
        return true;
    }, {
        message: "Passwords do not match",
        path: ["reaccess_key"],
    }),
    createUserLevel: z.object({
        level_name: z.string()
            .min(1, "Level Name is required")
            .regex(/^[a-zA-Z0-9\s]+$/, "Level Name can only contain letters, numbers, and spaces")
    }),
    updateUserLevel: z.object({
        level_name: z.string()
            .min(1, "Level Name is required")
            .regex(/^[a-zA-Z0-9\s]+$/, "Level Name can only contain letters, numbers, and spaces")
    })
};
