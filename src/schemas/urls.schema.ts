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
