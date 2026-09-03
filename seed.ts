import "reflect-metadata";
import { AppDataSource } from "./src/config/data-source";
import { AuthMenu } from "./src/models/AuthMenu";
import { AuthRoute } from "./src/models/AuthRoute";
import { AuthMenuItem } from "./src/models/AuthMenuItem";
import { AuthRoutePermission } from "./src/models/AuthRoutePermission";

async function seed() {
    await AppDataSource.initialize();
    
    // 1. Ensure routes exist
    const routesData = [
        { route_path: "/dashboard", description: "Dashboard" },
        { route_path: "/onboarding/approve", description: "Approve Onboarding" },
        { route_path: "/onboarding/view", description: "View Onboarded" },
        { route_path: "/onboarding/add", description: "Add Office" },
        { route_path: "/master-data/edit-input", description: "Edit Input Fields" },
        { route_path: "/master-data/qualifications", description: "Manage Qualifications" },
        { route_path: "/master-data/documents", description: "Manage Documents" },
        { route_path: "/master-data/reservation", description: "Manage Reservation Categories" },
        { route_path: "/master-data/rejection", description: "Manage Rejection Grounds" },
        { route_path: "/users/audit-trail", description: "Audit Trail" },
        { route_path: "/users/levels", description: "Manage User Levels" },
        { route_path: "/users/department", description: "Manage Department Users" },
        { route_path: "/auth-matrix/urls", description: "Manage URLs" },
        { route_path: "/auth-matrix/mapping", description: "URL Userlevel Mapping" },
        { route_path: "/auth-matrix/menus", description: "Manage Menus" },
        { route_path: "/auth-matrix/menu-items", description: "Manage Menu Items" },
        { route_path: "/auth-matrix/routes", description: "Manage Auth Routes" },
        { route_path: "/auth-matrix/route-permissions", description: "Assign Route Permissions" },
    ];

    const routeRepo = AppDataSource.getRepository(AuthRoute);
    for (const data of routesData) {
        let route = await routeRepo.findOneBy({ route_path: data.route_path });
        if (!route) {
            route = routeRepo.create({ ...data, requires_auth: 1 });
            await routeRepo.save(route);
        }
    }

    // 2. Ensure Menus exist
    const menuRepo = AppDataSource.getRepository(AuthMenu);
    const menus = [
        { menu_name: "Dashboard", icon_name: "LayoutDashboard", display_order: 1 },
        { menu_name: "Onboarding", icon_name: "Users", display_order: 2 },
        { menu_name: "Master Data", icon_name: "Database", display_order: 3 },
        { menu_name: "User Management", icon_name: "UserCog", display_order: 4 },
        { menu_name: "Authorization Matrix", icon_name: "ShieldCheck", display_order: 5 }
    ];

    for (const data of menus) {
        let menu = await menuRepo.findOneBy({ menu_name: data.menu_name });
        if (!menu) {
            menu = menuRepo.create({ ...data, is_active: 1 });
            await menuRepo.save(menu);
        }
    }

    // 3. Ensure Menu Items exist
    const menuItemRepo = AppDataSource.getRepository(AuthMenuItem);
    const items = [
        { menu: "Dashboard", name: "Dashboard", path: "/dashboard", icon: "LayoutDashboard", order: 1 },
        { menu: "Onboarding", name: "Approve Onboarding", path: "/onboarding/approve", icon: "CheckCircle", order: 1 },
        { menu: "Onboarding", name: "View Onboarded", path: "/onboarding/view", icon: "Eye", order: 2 },
        { menu: "Onboarding", name: "Add Office", path: "/onboarding/add", icon: "PlusCircle", order: 3 },
        { menu: "Master Data", name: "Edit Input Fields", path: "/master-data/edit-input", icon: "Edit3", order: 1 },
        { menu: "Master Data", name: "Qualifications", path: "/master-data/qualifications", icon: "GraduationCap", order: 2 },
        { menu: "Master Data", name: "Documents", path: "/master-data/documents", icon: "FileText", order: 3 },
        { menu: "Master Data", name: "Reservation Categories", path: "/master-data/reservation", icon: "Tags", order: 4 },
        { menu: "Master Data", name: "Rejection Grounds", path: "/master-data/rejection", icon: "XCircle", order: 5 },
        { menu: "User Management", name: "Audit Trail", path: "/users/audit-trail", icon: "History", order: 1 },
        { menu: "User Management", name: "User Levels", path: "/users/levels", icon: "Layers", order: 2 },
        { menu: "User Management", name: "Department Users", path: "/users/department", icon: "Users", order: 3 },
        { menu: "Authorization Matrix", name: "Manage URLs", path: "/auth-matrix/urls", icon: "Link", order: 1 },
        { menu: "Authorization Matrix", name: "URL Userlevel Mapping", path: "/auth-matrix/mapping", icon: "Map", order: 2 },
        { menu: "Authorization Matrix", name: "Manage Menus", path: "/auth-matrix/menus", icon: "Menu", order: 3 },
        { menu: "Authorization Matrix", name: "Manage Menu Items", path: "/auth-matrix/menu-items", icon: "List", order: 4 },
        { menu: "Authorization Matrix", name: "Manage Routes", path: "/auth-matrix/routes", icon: "Route", order: 5 },
        { menu: "Authorization Matrix", name: "Route Permissions", path: "/auth-matrix/route-permissions", icon: "Lock", order: 6 },
    ];

    for (const data of items) {
        const m = await menuRepo.findOneBy({ menu_name: data.menu });
        const r = await routeRepo.findOneBy({ route_path: data.path });
        if (m && r) {
            let item = await menuItemRepo.findOneBy({ menu_id: m.id, route_id: r.id });
            if (!item) {
                item = menuItemRepo.create({
                    menu_id: m.id,
                    item_name: data.name,
                    route_id: r.id,
                    icon_name: data.icon,
                    display_order: data.order,
                    is_active: 1
                });
                await menuItemRepo.save(item);
            }
        }
    }

    // 4. Assign all routes to level 0 (Super Admin)
    const permRepo = AppDataSource.getRepository(AuthRoutePermission);
    const allRoutes = await routeRepo.find();
    
    for (const r of allRoutes) {
        let perm = await permRepo.findOneBy({ userlevel_id: 0, route_id: r.id });
        if (!perm) {
            perm = permRepo.create({ userlevel_id: 0, route_id: r.id, is_enabled: 1 });
            await permRepo.save(perm);
        } else if (perm.is_enabled === 0) {
            perm.is_enabled = 1;
            await permRepo.save(perm);
        }
    }

    console.log("Seeding complete!");
    process.exit(0);
}

seed().catch(err => {
    console.error(err);
    process.exit(1);
});
