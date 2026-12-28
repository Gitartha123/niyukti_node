import { Request, Response, NextFunction } from 'express';

/**
 * Custom XSS Sanitization Middleware
 * Compatible with Express 5 (where req.query is getter-only)
 */

const SKIP_CLEAN_KEYS = new Set(['file_data']);

const clean = (data: any, parentKey?: string): any => {
    if (typeof data === 'string') {
        if (parentKey && SKIP_CLEAN_KEYS.has(parentKey)) {
            return data;
        }
        // Basic stripping of script tags and common inline event handlers
        return data
            .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
            .replace(/on[a-z]+=/gi, '');
    }
    if (Array.isArray(data)) {
        return data.map(item => clean(item, parentKey));
    }
    if (data !== null && typeof data === 'object') {
        const cleanedObj: any = {};
        for (const key in data) {
            cleanedObj[key] = clean(data[key], key);
        }
        return cleanedObj;
    }
    return data;
};

export const xssMiddleware = (req: Request, res: Response, next: NextFunction) => {
    if (req.body) req.body = clean(req.body);
    if (req.params) req.params = clean(req.params);
    
    if (req.query) {
        // In Express 5, req.query is a getter-only property.
        // We cannot do `req.query = clean(req.query)`.
        // Instead, we must mutate the properties inside the existing object.
        const cleanedQuery = clean(req.query);
        
        // Remove old keys
        for (const key in req.query) {
            delete req.query[key];
        }
        
        // Assign cleaned keys
        for (const key in cleanedQuery) {
            req.query[key] = cleanedQuery[key];
        }
    }
    
    next();
};
