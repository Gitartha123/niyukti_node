import { z } from "zod";

const alphaNumericSpacesRegex = /^[a-zA-Z0-9\s]+$/;

export const addUrlSchema = z.object({
    controller_name: z.string()
        .min(1, "Controller Name is required")
        .max(50, "Controller Name cannot exceed 50 characters")
        .regex(alphaNumericSpacesRegex, "Controller Name can only contain alphanumeric characters and spaces"),
    
    controller_desc: z.string()
        .min(1, "Controller Description is required")
        .max(100, "Controller Description cannot exceed 100 characters")
        .regex(alphaNumericSpacesRegex, "Controller Description can only contain alphanumeric characters and spaces"),
        
    function_name: z.string()
        .min(1, "Function Name is required")
        .max(50, "Function Name cannot exceed 50 characters")
        .regex(alphaNumericSpacesRegex, "Function Name can only contain alphanumeric characters and spaces"),
        
    function_desc: z.string()
        .min(1, "Function Description is required")
        .max(100, "Function Description cannot exceed 100 characters")
        .regex(alphaNumericSpacesRegex, "Function Description can only contain alphanumeric characters and spaces"),
        
    menu_item: z.array(z.string().regex(alphaNumericSpacesRegex, "Menu can only contain alphanumeric characters and spaces"))
        .min(1, "At least one Menu item must be selected")
        .max(200, "Too many menu items")
});

export const updateMappingSchema = z.object({
    userlevel_id: z.number().min(1, "Valid Userlevel ID is required"),
    
    menu_updates: z.array(z.object({
        menu_id: z.number(),
        active: z.number().refine(val => val === 0 || val === 1, {
            message: "Active status must be 0 or 1"
        })
    }))
});
export const createMenuSchema = z.object({
    menu_name: z.string().min(1, "Menu name is required").max(100),
    icon_name: z.string().max(50).optional().nullable(),
    display_order: z.number().int().optional()
});

export const updateMenuSchema = z.object({
    menu_name: z.string().min(1).max(100).optional(),
    icon_name: z.string().max(50).optional().nullable(),
    display_order: z.number().int().optional(),
    is_active: z.number().int().refine(v => v === 0 || v === 1).optional()
});

export const createMenuItemSchema = z.object({
    menu_id: z.number().int().min(1),
    item_name: z.string().min(1).max(100),
    route_id: z.number().int().min(1).optional().nullable(),
    icon_name: z.string().max(50).optional().nullable(),
    display_order: z.number().int().optional()
});

export const updateMenuItemSchema = z.object({
    menu_id: z.number().int().min(1).optional(),
    item_name: z.string().min(1).max(100).optional(),
    route_id: z.number().int().min(1).optional().nullable(),
    icon_name: z.string().max(50).optional().nullable(),
    display_order: z.number().int().optional(),
    is_active: z.number().int().refine(v => v === 0 || v === 1).optional()
});


export const createAuthRouteSchema = z.object({
    route_path: z.string().min(1).max(200),
    description: z.string().max(255).optional().nullable(),
    requires_auth: z.number().int().refine(v => v === 0 || v === 1).optional()
});

export const updateAuthRouteSchema = z.object({
    route_path: z.string().min(1).max(200).optional(),
    description: z.string().max(255).optional().nullable(),
    requires_auth: z.number().int().refine(v => v === 0 || v === 1).optional()
});

export const setRoutePermissionsSchema = z.object({
    userlevel_id: z.number().int().min(0),
    permissions: z.array(z.object({
        route_id: z.number().int().min(1),
        is_enabled: z.boolean()
    }))
});
