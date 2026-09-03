import { AuthRoute } from "../../models/AuthRoute";
import { AuthRoutePermission } from "../../models/AuthRoutePermission";
import { In } from "typeorm";
import { AppDataSource } from "../../config/data-source";
import { AuthMenu } from "../../models/AuthMenu";
import { AuthMenuItem } from "../../models/AuthMenuItem";

import { paginate, PaginationOptions } from "../../utils/pagination.util";
import { appCache } from "../../utils/cache";

const CACHE_TTL = 15 * 60 * 1000; // 15 minutes

export class UrlsService {
    // ========================================
    // NEW DYNAMIC RBAC METHODS
    // ========================================

    // --- AUTH MENUS ---

    static async getAuthMenus(options?: PaginationOptions) {
        const repo = AppDataSource.getRepository(AuthMenu);
        if (!options || !options.page) {
            return await repo.find({
                order: { display_order: "ASC", id: "ASC" }
            });
        }

        const qb = repo.createQueryBuilder("auth_menu");
        
        if (options.search) {
            qb.andWhere(
                "(auth_menu.menu_name LIKE :search OR auth_menu.icon_name LIKE :search)",
                { search: `%${options.search}%` }
            );
        }

        if (options.filters) {
            Object.entries(options.filters).forEach(([key, value]) => {
                const validColumns = ['menu_name', 'icon_name', 'is_active'];
                if (validColumns.includes(key) && value !== undefined && value !== '') {
                    qb.andWhere(`auth_menu.${key} = :${key}`, { [key]: value });
                }
            });
        }

        if (options.sortBy) {
            const validColumns = ['id', 'menu_name', 'icon_name', 'display_order', 'is_active'];
            if (validColumns.includes(options.sortBy)) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`auth_menu.${options.sortBy}`, order);
            } else {
                qb.orderBy("auth_menu.display_order", "ASC").addOrderBy("auth_menu.id", "ASC");
            }
        } else {
            qb.orderBy("auth_menu.display_order", "ASC").addOrderBy("auth_menu.id", "ASC");
        }

        return await paginate(qb, options);
    }

    static async createAuthMenu(data: { menu_name: string; icon_name?: string; display_order?: number; is_active?: number }) {
        const repo = AppDataSource.getRepository(AuthMenu);
        const newOrder = data.display_order && data.display_order > 0 ? data.display_order : 1;

        await repo.createQueryBuilder()
            .update(AuthMenu)
            .set({ display_order: () => "display_order + 1" })
            .where("display_order >= :newOrder", { newOrder })
            .execute();

        const menu = repo.create({
            menu_name: data.menu_name,
            icon_name: data.icon_name || null,
            display_order: newOrder,
            is_active: data.is_active !== undefined ? data.is_active : 1
        });
        return await repo.save(menu);
    }

    static async updateAuthMenu(id: number, data: { menu_name?: string; icon_name?: string; display_order?: number; is_active?: number }) {
        const repo = AppDataSource.getRepository(AuthMenu);
        const menu = await repo.findOneBy({ id });
        if (!menu) throw new Error("Menu not found");

        if (data.display_order !== undefined && data.display_order !== menu.display_order && data.display_order > 0) {
            const newOrder = data.display_order;
            const oldOrder = menu.display_order;
            
            if (newOrder < oldOrder) {
                await repo.createQueryBuilder()
                    .update(AuthMenu)
                    .set({ display_order: () => "display_order + 1" })
                    .where("display_order >= :newOrder AND display_order < :oldOrder", { newOrder, oldOrder })
                    .execute();
            } else {
                await repo.createQueryBuilder()
                    .update(AuthMenu)
                    .set({ display_order: () => "display_order - 1" })
                    .where("display_order > :oldOrder AND display_order <= :newOrder", { oldOrder, newOrder })
                    .execute();
            }
            menu.display_order = newOrder;
        }

        if (data.menu_name !== undefined) menu.menu_name = data.menu_name;
        if (data.icon_name !== undefined) menu.icon_name = data.icon_name;
        if (data.is_active !== undefined) menu.is_active = data.is_active;

        return await repo.save(menu);
    }

    static async deleteAuthMenu(id: number) {
        const repo = AppDataSource.getRepository(AuthMenu);
        const menu = await repo.findOneBy({ id });
        if (!menu) throw new Error("Menu not found");
        await repo.remove(menu);
        return { message: "Menu deleted successfully" };
    }

    // --- AUTH MENU ITEMS ---

    static async getAuthMenuItems(options?: Partial<PaginationOptions> & { menuId?: number }) {
        const repo = AppDataSource.getRepository(AuthMenuItem);
        if (!options || !options.page) {
            const where: any = {};
            if (options && options.menuId) where.menu_id = options.menuId;
            return await repo.find({
                where,
                relations: { menu: true, route: true },
                order: { menu_id: "ASC", display_order: "ASC", id: "ASC" }
            });
        }

        const qb = repo.createQueryBuilder("auth_menu_item")
            .leftJoinAndSelect("auth_menu_item.menu", "menu")
            .leftJoinAndSelect("auth_menu_item.route", "route");

        if (options.menuId) {
            qb.andWhere("auth_menu_item.menu_id = :menuId", { menuId: options.menuId });
        }

        if (options.search) {
            qb.andWhere(
                "(auth_menu_item.item_name LIKE :search OR route.route_path LIKE :search OR auth_menu_item.icon_name LIKE :search OR menu.menu_name LIKE :search)",
                { search: `%${options.search}%` }
            );
        }

        if (options.filters) {
            Object.entries(options.filters).forEach(([key, value]) => {
                const validColumns = ['item_name', 'icon_name', 'is_active', 'menu_id'];
                if (validColumns.includes(key) && value !== undefined && value !== '') {
                    qb.andWhere(`auth_menu_item.${key} = :${key}`, { [key]: value });
                } else if (key === 'route_path' && value) {
                    qb.andWhere(`route.route_path = :route_path`, { route_path: value });
                }
            });
        }

        if (options.sortBy) {
            const validColumns = ['id', 'item_name', 'icon_name', 'display_order', 'is_active', 'menu_id'];
            if (validColumns.includes(options.sortBy)) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`auth_menu_item.${options.sortBy}`, order);
            } else if (options.sortBy === 'menu_name') {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`menu.menu_name`, order);
            } else if (options.sortBy === 'route_path') {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`route.route_path`, order);
            } else {
                qb.orderBy("auth_menu_item.menu_id", "ASC").addOrderBy("auth_menu_item.display_order", "ASC").addOrderBy("auth_menu_item.id", "ASC");
            }
        } else {
            qb.orderBy("auth_menu_item.menu_id", "ASC").addOrderBy("auth_menu_item.display_order", "ASC").addOrderBy("auth_menu_item.id", "ASC");
        }

        return await paginate(qb, options as PaginationOptions);
    }

    static async createAuthMenuItem(data: { menu_id: number; item_name: string; route_id?: number | null; icon_name?: string; display_order?: number; is_active?: number }) {
        const repo = AppDataSource.getRepository(AuthMenuItem);
        const newOrder = data.display_order && data.display_order > 0 ? data.display_order : 1;

        await repo.createQueryBuilder()
            .update(AuthMenuItem)
            .set({ display_order: () => "display_order + 1" })
            .where("menu_id = :menuId AND display_order >= :newOrder", { menuId: data.menu_id, newOrder })
            .execute();

        const item = repo.create({
            menu_id: data.menu_id,
            item_name: data.item_name,
            route_id: data.route_id !== undefined ? data.route_id : null,
            icon_name: data.icon_name || null,
            display_order: newOrder,
            is_active: data.is_active !== undefined ? data.is_active : 1
        });
        return await repo.save(item);
    }

    static async updateAuthMenuItem(id: number, data: { item_name?: string; route_id?: number | null; icon_name?: string; display_order?: number; is_active?: number; menu_id?: number }) {
        const repo = AppDataSource.getRepository(AuthMenuItem);
        const item = await repo.findOneBy({ id });
        if (!item) throw new Error("Menu item not found");

        const oldMenuId = item.menu_id;
        const newMenuId = data.menu_id !== undefined ? data.menu_id : item.menu_id;
        const oldOrder = item.display_order;
        const newOrder = data.display_order !== undefined && data.display_order > 0 ? data.display_order : oldOrder;

        if (oldMenuId !== newMenuId) {
            await repo.createQueryBuilder()
                .update(AuthMenuItem)
                .set({ display_order: () => "display_order - 1" })
                .where("menu_id = :oldMenuId AND display_order > :oldOrder", { oldMenuId, oldOrder })
                .execute();

            await repo.createQueryBuilder()
                .update(AuthMenuItem)
                .set({ display_order: () => "display_order + 1" })
                .where("menu_id = :newMenuId AND display_order >= :newOrder", { newMenuId, newOrder })
                .execute();
                
            item.display_order = newOrder;
        } else if (oldOrder !== newOrder) {
            if (newOrder < oldOrder) {
                await repo.createQueryBuilder()
                    .update(AuthMenuItem)
                    .set({ display_order: () => "display_order + 1" })
                    .where("menu_id = :menuId AND display_order >= :newOrder AND display_order < :oldOrder", { menuId: oldMenuId, newOrder, oldOrder })
                    .execute();
            } else {
                await repo.createQueryBuilder()
                    .update(AuthMenuItem)
                    .set({ display_order: () => "display_order - 1" })
                    .where("menu_id = :menuId AND display_order > :oldOrder AND display_order <= :newOrder", { menuId: oldMenuId, oldOrder, newOrder })
                    .execute();
            }
            item.display_order = newOrder;
        }

        if (data.item_name !== undefined) item.item_name = data.item_name;
        if (data.route_id !== undefined) item.route_id = data.route_id;
        if (data.icon_name !== undefined) item.icon_name = data.icon_name;
        if (data.is_active !== undefined) item.is_active = data.is_active;
        if (data.menu_id !== undefined) item.menu_id = data.menu_id;

        return await repo.save(item);
    }

    static async deleteAuthMenuItem(id: number) {
        const repo = AppDataSource.getRepository(AuthMenuItem);
        const item = await repo.findOneBy({ id });
        if (!item) throw new Error("Menu item not found");
        await repo.remove(item);
        return { message: "Menu item deleted successfully" };
    }



    // --- DYNAMIC MENU FOR LOGGED-IN USER ---

    static async getDynamicMenuForUser(userlevelId: number) {
        const menuRepo = AppDataSource.getRepository(AuthMenu);
        const itemRepo = AppDataSource.getRepository(AuthMenuItem);
        const permRepo = AppDataSource.getRepository(AuthRoutePermission);

        // Get all enabled permissions for this user level
        const permissions = await permRepo.find({
            where: { userlevel_id: userlevelId, is_enabled: 1 }
        });

        const permittedRouteIds = new Set(permissions.map(p => p.route_id));

        // Get all active menus and items
        const menus = await menuRepo.find({
            where: { is_active: 1 },
            order: { display_order: "ASC", id: "ASC" }
        });

        const items = await itemRepo.find({
            where: { is_active: 1 },
            relations: { route: true },
            order: { display_order: "ASC", id: "ASC" }
        });

        // Build menu tree, filtering to only permitted items
        const result = menus
            .map(menu => {
                const menuItems = items
                    .filter(item => item.menu_id === menu.id && item.route_id && permittedRouteIds.has(item.route_id))
                    .map(item => ({
                        id: item.id,
                        item_name: item.item_name,
                        route_path: item.route?.route_path,
                        icon_name: item.icon_name
                    }));

                // Only include menu if it has at least one permitted item
                if (menuItems.length === 0) return null;

                return {
                    id: menu.id,
                    menu_name: menu.menu_name,
                    icon_name: menu.icon_name,
                    items: menuItems
                };
            })
            .filter(Boolean);

        return result;
    }
    // ========================================
    // NEW METHODS FOR AUTH ROUTE
    // ========================================

    static async getPermittedRoutePathsForUser(userlevelId: number): Promise<string[]> {
        const cacheKey = `route_permissions_${userlevelId}`;
        const cachedRoutes = appCache.get<string[]>(cacheKey);
        
        if (cachedRoutes) {
            return cachedRoutes;
        }

        const permRepo = AppDataSource.getRepository(AuthRoutePermission);
        const routeRepo = AppDataSource.getRepository(AuthRoute);

        const permissions = await permRepo.find({
            where: { userlevel_id: userlevelId, is_enabled: 1 }
        });

        if (permissions.length === 0) {
            appCache.set(cacheKey, [], CACHE_TTL);
            return [];
        }

        const routeIds = permissions.map(p => p.route_id);
        
        // Find the actual route paths for these IDs
        const routes = await routeRepo.createQueryBuilder("route")
            .where("route.id IN (:...routeIds)", { routeIds })
            .getMany();

        const routePaths = routes.map(r => r.route_path);
        appCache.set(cacheKey, routePaths, CACHE_TTL);
        return routePaths;
    }

    static clearPermissionCache(userlevelId?: number) {
        if (userlevelId !== undefined) {
            appCache.delete(`route_permissions_${userlevelId}`);
        } else {
            appCache.clear();
        }
    }

    static async getAuthRoutes(options?: PaginationOptions & { unassignedOnly?: boolean, excludeMenuItemId?: number }) {
        const repo = AppDataSource.getRepository(AuthRoute);
        const qb = repo.createQueryBuilder("auth_route");

        if (options?.unassignedOnly) {
            let subQuery = "SELECT route_id FROM auth_menu_item WHERE route_id IS NOT NULL";
            if (options.excludeMenuItemId) {
                subQuery += " AND id != :excludeMenuItemId";
            }
            qb.andWhere(`auth_route.id NOT IN (${subQuery})`, { excludeMenuItemId: options.excludeMenuItemId });
        }

        if (!options || !options.page) {
            qb.orderBy("auth_route.route_path", "ASC");
            return await qb.getMany();
        }

        if (options.search) {
            qb.andWhere(
                "(auth_route.route_path LIKE :search OR auth_route.description LIKE :search)",
                { search: `%${options.search}%` }
            );
        }

        if (options.filters) {
            Object.entries(options.filters).forEach(([key, value]) => {
                const validColumns = ['route_path', 'description', 'requires_auth'];
                if (validColumns.includes(key) && value !== undefined && value !== '') {
                    qb.andWhere(`auth_route.${key} = :${key}`, { [key]: value });
                }
            });
        }

        if (options.sortBy) {
            const validColumns = ['id', 'route_path', 'description', 'requires_auth'];
            if (validColumns.includes(options.sortBy)) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`auth_route.${options.sortBy}`, order);
            } else {
                qb.orderBy("auth_route.route_path", "ASC");
            }
        } else {
            qb.orderBy("auth_route.route_path", "ASC");
        }

        return await paginate(qb, options);
    }

    static async createAuthRoute(data: any) {
        const repo = AppDataSource.getRepository(AuthRoute);
        const route = repo.create({
            route_path: data.route_path,
            description: data.description || null,
            requires_auth: data.requires_auth !== undefined ? data.requires_auth : 1
        });
        return await repo.save(route);
    }

    static async updateAuthRoute(id: number, data: any) {
        const repo = AppDataSource.getRepository(AuthRoute);
        const route = await repo.findOneBy({ id });
        if (!route) throw new Error("Route not found");
        
        if (data.route_path !== undefined) route.route_path = data.route_path;
        if (data.description !== undefined) route.description = data.description;
        if (data.requires_auth !== undefined) route.requires_auth = data.requires_auth;
        
        return await repo.save(route);
    }

    static async deleteAuthRoute(id: number) {
        const repo = AppDataSource.getRepository(AuthRoute);
        const route = await repo.findOneBy({ id });
        if (!route) throw new Error("Route not found");
        await repo.remove(route);
        return { success: true };
    }

    static async getAuthRoutePermissionsByUserLevel(userlevelId: number, options?: PaginationOptions) {
        const repo = AppDataSource.getRepository(AuthRoute);
        const qb = repo.createQueryBuilder("auth_route");

        if (options?.search) {
            qb.andWhere(
                "(auth_route.route_path LIKE :search OR auth_route.description LIKE :search)",
                { search: `%${options.search}%` }
            );
        }

        if (options?.filters) {
            if (options.filters.is_enabled !== undefined && options.filters.is_enabled !== '') {
                const isEnabled = String(options.filters.is_enabled) === '1' || String(options.filters.is_enabled) === 'true';
                
                const subQuery = qb.subQuery()
                    .select("arp.route_id")
                    .from(AuthRoutePermission, "arp")
                    .where("arp.userlevel_id = :userlevelId")
                    .andWhere("arp.is_enabled = 1")
                    .getQuery();
                
                if (isEnabled) {
                    qb.andWhere(`auth_route.id IN ${subQuery}`, { userlevelId });
                } else {
                    qb.andWhere(`auth_route.id NOT IN ${subQuery}`, { userlevelId });
                }
            }
            
            Object.entries(options.filters).forEach(([key, value]) => {
                const validColumns = ['route_path', 'description', 'requires_auth'];
                if (validColumns.includes(key) && value !== undefined && value !== '') {
                    qb.andWhere(`auth_route.${key} = :${key}`, { [key]: value });
                }
            });
        }

        if (options?.sortBy) {
            const validColumns = ['id', 'route_path', 'description', 'requires_auth'];
            if (validColumns.includes(options.sortBy)) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(`auth_route.${options.sortBy}`, order);
            } else {
                qb.orderBy("auth_route.route_path", "ASC");
            }
        } else {
            qb.orderBy("auth_route.route_path", "ASC");
        }

        let paginatedResult: any;
        if (!options || !options.page) {
            const routes = await qb.getMany();
            paginatedResult = { data: routes };
        } else {
            paginatedResult = await paginate(qb, options);
        }

        const permissionRepo = AppDataSource.getRepository(AuthRoutePermission);
        const routeIds = paginatedResult.data.map((r: any) => r.id);
        
        let permissionMap = new Map();
        if (routeIds.length > 0) {
            const permissions = await permissionRepo.find({ 
                where: { userlevel_id: userlevelId, route_id: In(routeIds) } 
            });
            permissions.forEach(p => permissionMap.set(p.route_id, p.is_enabled));
        }

        const enrichedItems = paginatedResult.data.map((route: any) => ({
            id: route.id,
            route_path: route.route_path,
            description: route.description,
            requires_auth: route.requires_auth,
            is_enabled: permissionMap.has(route.id) ? !!permissionMap.get(route.id) : false
        }));

        if (!options || !options.page) {
            return enrichedItems;
        }

        return {
            data: enrichedItems,
            meta: paginatedResult.meta
        };
    }

    static async setAuthRoutePermissions(userlevelId: number, permissions: { route_id: number; is_enabled: boolean }[]) {
        const permissionRepo = AppDataSource.getRepository(AuthRoutePermission);

        if (permissions && permissions.length > 0) {
            const routeIds = permissions.map(p => p.route_id);
            
            // Only delete permissions for the routes provided in this payload (page)
            await permissionRepo.delete({ userlevel_id: userlevelId, route_id: In(routeIds) });

            // Insert new ones that are enabled
            const newPermissions = permissions.filter(p => p.is_enabled).map(p => {
                return permissionRepo.create({
                    userlevel_id: userlevelId,
                    route_id: p.route_id,
                    is_enabled: 1
                });
            });
            
            if (newPermissions.length > 0) {
                await permissionRepo.save(newPermissions);
            }
        }

        // Invalidate the cache for this user level so the changes take effect immediately
        UrlsService.clearPermissionCache(userlevelId);

        return { success: true };
    }
}
