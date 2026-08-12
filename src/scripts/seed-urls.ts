import { AppDataSource } from "../config/data-source";
import { AvailableUrl } from "../models/AvailableUrl";

const endpoints = [
    {
        controller_name: "AuthController",
        controller_desc: "Handles user authentication",
        function_name: "login",
        function_desc: "Authenticates a user",
        url: "/api/auth/login",
        menu_id: "auth_menu"
    },
    {
        controller_name: "AuthController",
        controller_desc: "Handles user authentication",
        function_name: "logout",
        function_desc: "Logs out a user",
        url: "/api/auth/logout",
        menu_id: "auth_menu"
    },
    {
        controller_name: "DashboardController",
        controller_desc: "Handles dashboard data",
        function_name: "getStats",
        function_desc: "Retrieves dashboard statistics",
        url: "/api/dashboard/stats",
        menu_id: "dashboard_menu"
    },
    {
        controller_name: "MasterDataController",
        controller_desc: "Handles master data",
        function_name: "getAllFields",
        function_desc: "Retrieves all application fields",
        url: "/api/master-data/all-fields",
        menu_id: "masterdata_menu"
    },
    {
        controller_name: "MasterDataController",
        controller_desc: "Handles master data",
        function_name: "getQualifications",
        function_desc: "Retrieves all qualifications",
        url: "/api/master-data/qualifications",
        menu_id: "masterdata_menu"
    },
    {
        controller_name: "MasterDataController",
        controller_desc: "Handles master data",
        function_name: "getDocuments",
        function_desc: "Retrieves all required documents",
        url: "/api/master-data/documents",
        menu_id: "masterdata_menu"
    },
    {
        controller_name: "MasterDataController",
        controller_desc: "Handles master data",
        function_name: "getReservationCategories",
        function_desc: "Retrieves reservation categories",
        url: "/api/master-data/reservation",
        menu_id: "masterdata_menu"
    },
    {
        controller_name: "MasterDataController",
        controller_desc: "Handles master data",
        function_name: "getRejectionGrounds",
        function_desc: "Retrieves rejection grounds",
        url: "/api/master-data/rejection",
        menu_id: "masterdata_menu"
    },
    {
        controller_name: "OnboardingController",
        controller_desc: "Handles onboarding process",
        function_name: "getPending",
        function_desc: "Retrieves pending onboardings",
        url: "/api/onboarding/pending",
        menu_id: "onboarding_menu"
    },
    {
        controller_name: "OnboardingController",
        controller_desc: "Handles onboarding process",
        function_name: "getApproved",
        function_desc: "Retrieves approved onboardings",
        url: "/api/onboarding/approved",
        menu_id: "onboarding_menu"
    },
    {
        controller_name: "UsersController",
        controller_desc: "Handles user management",
        function_name: "getAuditLog",
        function_desc: "Retrieves user audit trail",
        url: "/api/users/audit-trail",
        menu_id: "users_menu"
    },
    {
        controller_name: "UsersController",
        controller_desc: "Handles user management",
        function_name: "getLevels",
        function_desc: "Retrieves user levels",
        url: "/api/users/levels",
        menu_id: "users_menu"
    },
    {
        controller_name: "UsersController",
        controller_desc: "Handles user management",
        function_name: "getDepartmentUsers",
        function_desc: "Retrieves department users",
        url: "/api/users/department",
        menu_id: "users_menu"
    },
    {
        controller_name: "UrlsController",
        controller_desc: "Handles URL management",
        function_name: "getUrls",
        function_desc: "Retrieves authorization matrix URLs",
        url: "/api/auth-matrix/urls",
        menu_id: "auth_matrix_menu"
    }
];

async function seed() {
    try {
        console.log("Initializing database connection...");
        await AppDataSource.initialize();
        console.log("Database connection established.");
        
        console.log("Creating available_url_new table if it doesn't exist...");
        await AppDataSource.query(`
            CREATE TABLE IF NOT EXISTS available_url_new (
                id INT AUTO_INCREMENT PRIMARY KEY,
                controller_name VARCHAR(30) NOT NULL,
                controller_desc VARCHAR(100) NOT NULL,
                function_name VARCHAR(30) NOT NULL,
                function_desc VARCHAR(100) NOT NULL,
                url VARCHAR(200) NOT NULL,
                menu_id VARCHAR(50) NOT NULL
            )
        `);

        const urlRepo = AppDataSource.getRepository(AvailableUrl);

        console.log("Clearing existing data from available_url_new...");
        await urlRepo.clear();

        console.log("Inserting new endpoints...");
        for (const endpoint of endpoints) {
            const urlEntity = urlRepo.create(endpoint);
            await urlRepo.save(urlEntity);
        }

        console.log("Successfully seeded available urls!");
        process.exit(0);
    } catch (error) {
        console.error("Error during seeding:", error);
        process.exit(1);
    }
}

seed();
