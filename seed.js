const mysql = require('mysql2/promise');

async function run() {
    const con = await mysql.createConnection({
        host: 'localhost',
        user: 'root',
        password: 'root',
        database: 'niyukti'
    });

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
        { route_path: "/auth-matrix/menus", description: "Manage Menus" },
        { route_path: "/auth-matrix/menu-items", description: "Manage Menu Items" },
        { route_path: "/auth-matrix/routes", description: "Manage Auth Routes" },
        { route_path: "/auth-matrix/route-permissions", description: "Assign Route Permissions" },
    ];

    console.log("Inserting Routes...");
    for (const data of routesData) {
        const [rows] = await con.query('SELECT id FROM auth_route WHERE route_path = ?', [data.route_path]);
        if (rows.length === 0) {
            await con.query('INSERT INTO auth_route (route_path, description, requires_auth) VALUES (?, ?, 1)', [data.route_path, data.description]);
        }
    }

    const menus = [
        { menu_name: "Dashboard", icon_name: "LayoutDashboard", display_order: 1 },
        { menu_name: "Onboarding", icon_name: "Users", display_order: 2 },
        { menu_name: "Master Data", icon_name: "Database", display_order: 3 },
        { menu_name: "User Management", icon_name: "UserCog", display_order: 4 },
        { menu_name: "Authorization Matrix", icon_name: "ShieldCheck", display_order: 5 }
    ];

    console.log("Inserting Menus...");
    for (const data of menus) {
        const [rows] = await con.query('SELECT id FROM auth_menu WHERE menu_name = ?', [data.menu_name]);
        if (rows.length === 0) {
            await con.query('INSERT INTO auth_menu (menu_name, icon_name, display_order, is_active) VALUES (?, ?, ?, 1)', [data.menu_name, data.icon_name, data.display_order]);
        }
    }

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
        { menu: "Authorization Matrix", name: "Manage Menus", path: "/auth-matrix/menus", icon: "Menu", order: 1 },
        { menu: "Authorization Matrix", name: "Manage Menu Items", path: "/auth-matrix/menu-items", icon: "List", order: 2 },
        { menu: "Authorization Matrix", name: "Manage Routes", path: "/auth-matrix/routes", icon: "Route", order: 3 },
        { menu: "Authorization Matrix", name: "Route Permissions", path: "/auth-matrix/route-permissions", icon: "Lock", order: 4 },
    ];

    console.log("Inserting Menu Items...");
    for (const data of items) {
        const [mRows] = await con.query('SELECT id FROM auth_menu WHERE menu_name = ?', [data.menu]);
        const [rRows] = await con.query('SELECT id FROM auth_route WHERE route_path = ?', [data.path]);
        if (mRows.length > 0 && rRows.length > 0) {
            const menuId = mRows[0].id;
            const routeId = rRows[0].id;
            const [itemRows] = await con.query('SELECT id FROM auth_menu_item WHERE menu_id = ? AND route_id = ?', [menuId, routeId]);
            if (itemRows.length === 0) {
                await con.query('INSERT INTO auth_menu_item (menu_id, item_name, route_id, icon_name, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)', 
                [menuId, data.name, routeId, data.icon, data.order]);
            }
        }
    }

    console.log("Inserting Super Admin route permissions...");
    const [allRoutes] = await con.query('SELECT id FROM auth_route');
    for (const route of allRoutes) {
        const [permRows] = await con.query('SELECT id, is_enabled FROM auth_route_permission WHERE userlevel_id = 0 AND route_id = ?', [route.id]);
        if (permRows.length === 0) {
            await con.query('INSERT INTO auth_route_permission (userlevel_id, route_id, is_enabled) VALUES (0, ?, 1)', [route.id]);
        } else if (permRows[0].is_enabled === 0) {
            await con.query('UPDATE auth_route_permission SET is_enabled = 1 WHERE id = ?', [permRows[0].id]);
        }
    }

    console.log("DB Seed Completed!");
    process.exit(0);
}

run().catch(console.error);
