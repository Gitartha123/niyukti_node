const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env
dotenv.config({ path: path.join(__dirname, '../../.env') });

async function runMigrations() {
    console.log('Connecting to database for migrations...');
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        port: parseInt(process.env.DB_PORT || "3306"),
        user: process.env.DB_USERNAME || "root",
        password: process.env.DB_PASSWORD || "root",
        database: process.env.DB_DATABASE || "niyukti",
    });

    console.log('Running AUTO_INCREMENT and schema migrations...');

    const schemaQueries = [
        `ALTER TABLE office_master MODIFY office_id INT AUTO_INCREMENT`,
        `ALTER TABLE office_master MODIFY district VARCHAR(100) NOT NULL`,
        `ALTER TABLE master_data MODIFY district VARCHAR(100) NOT NULL`,
        `ALTER TABLE doc_name MODIFY slno INT AUTO_INCREMENT`,
        `ALTER TABLE qualification_name MODIFY q_id INT AUTO_INCREMENT`,
        `ALTER TABLE user_level MODIFY level_id INT AUTO_INCREMENT`,
        `ALTER TABLE user_level ADD UNIQUE (level_name)`,
        // Recruitment normalization: Allow omitting redundant text columns on insert
        `ALTER TABLE dashboard_links MODIFY link varchar(200) NULL DEFAULT NULL, MODIFY link_icon varchar(30) NULL DEFAULT NULL, MODIFY is_file tinyint(1) NULL DEFAULT 0`,
        `ALTER TABLE section MODIFY sec_name varchar(30) NULL DEFAULT NULL, MODIFY sec_label varchar(200) NULL DEFAULT NULL, MODIFY sec_poition int NULL DEFAULT 0, MODIFY sec_icon varchar(20) NULL DEFAULT NULL, MODIFY copy_checkbox tinyint(1) NULL DEFAULT 0`,
        `ALTER TABLE postfieldmaping MODIFY fieldlabel varchar(100) NULL DEFAULT NULL, MODIFY field_placeholder varchar(100) NULL DEFAULT NULL, MODIFY sec_id int NULL DEFAULT 0, MODIFY input_type varchar(30) NULL DEFAULT NULL, MODIFY is_date tinyint(1) NULL DEFAULT 0, MODIFY div_size varchar(30) NULL DEFAULT NULL, MODIFY validation_rules text NULL DEFAULT NULL, MODIFY dropdown_src varchar(50) NULL DEFAULT NULL, MODIFY field_dependancy varchar(30) NULL DEFAULT NULL, MODIFY dependancy_value varchar(50) NULL DEFAULT NULL`,
        `ALTER TABLE instruction_page MODIFY instruction mediumtext NULL DEFAULT NULL, MODIFY ack_page mediumtext NULL DEFAULT NULL`,

        // 1. Create auth_menu table if it doesn't exist
        `CREATE TABLE IF NOT EXISTS auth_menu (
            id INT AUTO_INCREMENT PRIMARY KEY,
            menu_name VARCHAR(100) NOT NULL,
            icon_name VARCHAR(50) DEFAULT NULL,
            display_order INT DEFAULT 0,
            is_active TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_auth_menu_name (menu_name)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,

        // 2. Create auth_route table if it doesn't exist
        `CREATE TABLE IF NOT EXISTS auth_route (
            id INT AUTO_INCREMENT PRIMARY KEY,
            route_path VARCHAR(200) NOT NULL,
            description VARCHAR(255) DEFAULT NULL,
            requires_auth TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            UNIQUE KEY uq_auth_route_path (route_path)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,

        // 3. Create auth_menu_item table if it doesn't exist
        `CREATE TABLE IF NOT EXISTS auth_menu_item (
            id INT AUTO_INCREMENT PRIMARY KEY,
            menu_id INT NOT NULL,
            item_name VARCHAR(100) NOT NULL,
            route_id INT DEFAULT NULL,
            icon_name VARCHAR(50) DEFAULT NULL,
            display_order INT DEFAULT 0,
            is_active TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_menu_item_menu (menu_id),
            INDEX idx_menu_item_route (route_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,

        // 4. Create auth_route_permission table if it doesn't exist
        `CREATE TABLE IF NOT EXISTS auth_route_permission (
            id INT AUTO_INCREMENT PRIMARY KEY,
            userlevel_id INT NOT NULL,
            route_id INT NOT NULL,
            is_enabled TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_perm_userlevel (userlevel_id),
            INDEX idx_perm_route (route_id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`,

        // Ensure AUTO_INCREMENT and columns if tables already existed prior to this migration
        `ALTER TABLE auth_menu MODIFY id INT AUTO_INCREMENT`,
        `ALTER TABLE auth_route MODIFY id INT AUTO_INCREMENT`,
        `ALTER TABLE auth_menu_item MODIFY id INT AUTO_INCREMENT`,
        `ALTER TABLE auth_route_permission MODIFY id INT AUTO_INCREMENT`,

        // Resolve legacy duplicate recruitment numbers before adding unique constraint
        `UPDATE office_recruitments SET rec_number = CONCAT(rec_number, '-DUP', rec_id) WHERE rec_id = 6 AND rec_number = 'H11/11'`,
        `ALTER TABLE office_recruitments ADD UNIQUE KEY uq_rec_number (rec_number)`,
        `ALTER TABLE office_recruitments MODIFY public_url_userdefined VARCHAR(100) NULL DEFAULT NULL`,
        `UPDATE office_recruitments SET public_url_userdefined = NULL WHERE public_url_userdefined = ''`,
        `ALTER TABLE office_recruitments ADD UNIQUE KEY uq_rec_user_url (public_url_userdefined)`,
        `ALTER TABLE office_recruitments ADD COLUMN current_step INT NOT NULL DEFAULT 1`,
        `UPDATE office_recruitments SET current_step = 9 WHERE published = 1`,
        `UPDATE office_recruitments SET current_step = 2 WHERE published = 0 AND current_step < 2`,
        `ALTER TABLE office_recruitments ADD COLUMN step2_configured_posts TEXT NULL DEFAULT NULL`
    ];

    for (const query of schemaQueries) {
        try {
            await conn.execute(query);
            console.log(`Successfully ran schema statement.`);
        } catch (error: any) {
            console.warn(`Notice/Warning on schema query: ${error.message}`);
        }
    }

    // ==========================================
    // Seed / Sync Auth Data
    // ==========================================

    console.log('\nSyncing auth_route data...');
    const routesData = [
        { route_path: "/dashboard", description: "Dashboard" },
        { route_path: "/onboarding/approve", description: "Approve Onboarding" },
        { route_path: "/onboarding/view", description: "View Onboarded" },
        { route_path: "/onboarding/add", description: "Add Office" },
        { route_path: "/recruitments", description: "All Recruitments" },
        { route_path: "/recruitments/new", description: "New Recruitments" },
        { route_path: "/recruitments/create", description: "Create Recruitment Wizard" },
        { route_path: "/recruitments/ongoing", description: "Ongoing Recruitments" },
        { route_path: "/verification/verifyapplication", description: "Verify Application Form" },
        { route_path: "/master-data/edit-input", description: "Edit Input Fields" },
        { route_path: "/master-data/edit-input/edit/:id", description: "Edit Individual App Input Field" },
        { route_path: "/master-data/qualifications", description: "Manage Qualifications" },
        { route_path: "/master-data/qualifications/add", description: "Add Qualification" },
        { route_path: "/master-data/qualifications/edit/:id", description: "Edit Qualification" },
        { route_path: "/master-data/documents", description: "Manage Documents" },
        { route_path: "/master-data/documents/add", description: "Add Document" },
        { route_path: "/master-data/documents/edit/:id", description: "Edit Document" },
        { route_path: "/master-data/reservation", description: "Manage Reservation Categories" },
        { route_path: "/master-data/reservation/add", description: "Add Reservation Category" },
        { route_path: "/master-data/reservation/edit/:id", description: "Edit Reservation Category" },
        { route_path: "/master-data/rejection", description: "Manage Rejection Grounds" },
        { route_path: "/master-data/rejection/add", description: "Add Rejection Ground" },
        { route_path: "/master-data/rejection/edit/:id", description: "Edit Rejection Ground" },
        { route_path: "/users/audit-trail", description: "Audit Trail" },
        { route_path: "/users/levels", description: "Manage User Levels" },
        { route_path: "/users/levels/add", description: "Add User Level" },
        { route_path: "/users/levels/edit/:id", description: "Edit User Level" },
        { route_path: "/users/department", description: "Manage Department Users" },
        { route_path: "/users/department/add", description: "Add Department User" },
        { route_path: "/users/department/edit/:id", description: "Edit Department User" },
        { route_path: "/auth-matrix/menus", description: "Manage Menus" },
        { route_path: "/auth-matrix/menus/add", description: "Add Menu" },
        { route_path: "/auth-matrix/menus/edit/:id", description: "Edit Menu" },
        { route_path: "/auth-matrix/menu-items", description: "Manage Menu Items" },
        { route_path: "/auth-matrix/menu-items/add", description: "Add Menu Item" },
        { route_path: "/auth-matrix/menu-items/edit/:id", description: "Edit Menu Item" },
        { route_path: "/auth-matrix/routes", description: "Manage Auth Routes" },
        { route_path: "/auth-matrix/routes/add", description: "Add Auth Route" },
        { route_path: "/auth-matrix/routes/edit/:id", description: "Edit Auth Route" },
        { route_path: "/auth-matrix/route-permissions", description: "Assign Route Permissions" }
    ];

    for (const r of routesData) {
        const [existing] = await conn.query('SELECT id FROM auth_route WHERE route_path = ?', [r.route_path]);
        if (existing.length === 0) {
            await conn.query('INSERT INTO auth_route (route_path, description, requires_auth) VALUES (?, ?, 1)', [r.route_path, r.description]);
            console.log(`Inserted route: ${r.route_path}`);
        } else {
            await conn.query('UPDATE auth_route SET description = ? WHERE id = ?', [r.description, existing[0].id]);
        }
    }

    console.log('\nSyncing auth_menu data...');
    const menusData = [
        { menu_name: "Dashboard", icon_name: "LayoutDashboard", display_order: 1 },
        { menu_name: "My Recruitments", icon_name: "Briefcase", display_order: 2 },
        { menu_name: "Verification", icon_name: "LucideVerified", display_order: 3 },
        { menu_name: "Onboarding", icon_name: "ClipboardList", display_order: 4 },
        { menu_name: "Master Data", icon_name: "Database", display_order: 5 },
        { menu_name: "User Management", icon_name: "Users", display_order: 6 },
        { menu_name: "Authorization Matrix", icon_name: "Shield", display_order: 7 }
    ];

    for (const m of menusData) {
        const [existing] = await conn.query('SELECT id FROM auth_menu WHERE menu_name = ?', [m.menu_name]);
        if (existing.length === 0) {
            await conn.query('INSERT INTO auth_menu (menu_name, icon_name, display_order, is_active) VALUES (?, ?, ?, 1)', [m.menu_name, m.icon_name, m.display_order]);
            console.log(`Inserted menu: ${m.menu_name}`);
        } else {
            await conn.query('UPDATE auth_menu SET icon_name = ?, display_order = ? WHERE id = ?', [m.icon_name, m.display_order, existing[0].id]);
        }
    }

    // Clean up older split recruitment sub-menu items if any exist
    try {
        const [recMenuRows] = await conn.query("SELECT id FROM auth_menu WHERE menu_name = 'My Recruitments'");
        if (recMenuRows.length > 0) {
            await conn.query(
                "DELETE FROM auth_menu_item WHERE menu_id = ? AND item_name IN ('New Recruitments', 'Ongoing Recruitments')",
                [recMenuRows[0].id]
            );
        }
    } catch (e: any) {
        console.warn("Notice on cleanup:", e.message);
    }

    console.log('\nSyncing auth_menu_item data...');
    const menuItemsData = [
        // Dashboard
        { menu: "Dashboard", name: "Dashboard", path: "/dashboard", icon: "LayoutDashboard", order: 1 },
        // Recruitments (Unified Menu Item)
        { menu: "My Recruitments", name: "Recruitments", path: "/recruitments", icon: "Briefcase", order: 1 },
        // Verification
        { menu: "Verification", name: "Verify Application Form", path: "/verification/verifyapplication", icon: "Verified", order: 1 },
        // Onboarding
        { menu: "Onboarding", name: "Approve Onboarding", path: "/onboarding/approve", icon: "CheckCircle", order: 1 },
        { menu: "Onboarding", name: "View Onboarded", path: "/onboarding/view", icon: "Eye", order: 2 },
        { menu: "Onboarding", name: "Add Office", path: "/onboarding/add", icon: "PlusCircle", order: 3 },
        // Master Data
        { menu: "Master Data", name: "Edit Input Fields", path: "/master-data/edit-input", icon: "Edit3", order: 1 },
        { menu: "Master Data", name: "Qualifications", path: "/master-data/qualifications", icon: "GraduationCap", order: 2 },
        { menu: "Master Data", name: "Documents", path: "/master-data/documents", icon: "FileText", order: 3 },
        { menu: "Master Data", name: "Reservation Categories", path: "/master-data/reservation", icon: "Tags", order: 4 },
        { menu: "Master Data", name: "Rejection Grounds", path: "/master-data/rejection", icon: "XCircle", order: 5 },
        // User Management
        { menu: "User Management", name: "Audit Trail", path: "/users/audit-trail", icon: "History", order: 1 },
        { menu: "User Management", name: "User Levels", path: "/users/levels", icon: "Layers", order: 2 },
        { menu: "User Management", name: "Department Users", path: "/users/department", icon: "Users", order: 3 },
        // Authorization Matrix
        { menu: "Authorization Matrix", name: "Manage Routes", path: "/auth-matrix/routes", icon: "Route", order: 1 },
        { menu: "Authorization Matrix", name: "Route Permissions", path: "/auth-matrix/route-permissions", icon: "Lock", order: 2 },
        { menu: "Authorization Matrix", name: "Manage Menus", path: "/auth-matrix/menus", icon: "MenuSquare", order: 3 },
        { menu: "Authorization Matrix", name: "Manage Menu Items", path: "/auth-matrix/menu-items", icon: "ListTree", order: 4 }
    ];

    for (const item of menuItemsData) {
        const [mRows] = await conn.query('SELECT id FROM auth_menu WHERE menu_name = ?', [item.menu]);
        const [rRows] = await conn.query('SELECT id FROM auth_route WHERE route_path = ?', [item.path]);
        if (mRows.length > 0 && rRows.length > 0) {
            const menuId = mRows[0].id;
            const routeId = rRows[0].id;
            const [itemRows] = await conn.query('SELECT id FROM auth_menu_item WHERE menu_id = ? AND item_name = ?', [menuId, item.name]);
            if (itemRows.length === 0) {
                await conn.query(
                    'INSERT INTO auth_menu_item (menu_id, item_name, route_id, icon_name, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
                    [menuId, item.name, routeId, item.icon, item.order]
                );
                console.log(`Inserted menu item: ${item.name}`);
            } else {
                await conn.query(
                    'UPDATE auth_menu_item SET route_id = ?, icon_name = ?, display_order = ? WHERE id = ?',
                    [routeId, item.icon, item.order, itemRows[0].id]
                );
            }
        }
    }

    console.log('\nSyncing default admin route permissions...');
    const [allRoutes] = await conn.query('SELECT id FROM auth_route');
    // Default admin levels (e.g. NIC Admin = 0, System Admin = 1)
    const adminLevels = [0, 1];
    for (const levelId of adminLevels) {
        for (const route of allRoutes) {
            const [perm] = await conn.query(
                'SELECT id, is_enabled FROM auth_route_permission WHERE userlevel_id = ? AND route_id = ?',
                [levelId, route.id]
            );
            if (perm.length === 0) {
                await conn.query(
                    'INSERT INTO auth_route_permission (userlevel_id, route_id, is_enabled) VALUES (?, ?, 1)',
                    [levelId, route.id]
                );
            } else if (perm[0].is_enabled === 0) {
                await conn.query('UPDATE auth_route_permission SET is_enabled = 1 WHERE id = ?', [perm[0].id]);
            }
        }
    }

    await conn.end();
    console.log('\nMigrations and auth data seeding completed successfully!');
}

runMigrations().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
