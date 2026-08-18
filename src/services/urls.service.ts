import { AppDataSource } from "../config/data-source";
import { AvailableUrl } from "../models/AvailableUrl";
import { Menu } from "../models/Menu";
import { MenuUrlMapping } from "../models/MenuUrlMapping";
import { paginate, PaginationOptions } from "../utils/pagination.util";

export class UrlsService {
    static async getUrls(options: PaginationOptions) {
        const availableUrlRepo = AppDataSource.getRepository(AvailableUrl);
        const qb = availableUrlRepo.createQueryBuilder("available_url_new")
            .select([
                "available_url_new.id",
                "available_url_new.controller_name",
                "available_url_new.controller_desc",
                "available_url_new.function_name",
                "available_url_new.function_desc",
                "available_url_new.updated_at",
                "available_url_new.created_at"
            ])
            .orderBy("available_url_new.updated_at", "DESC");
        
        return await paginate(qb, options);
    }

    static async getMenu() {
        const menuRepo = AppDataSource.getRepository(Menu);
        const qb = menuRepo.createQueryBuilder("menu")
            .select(["menu.menu_id", "menu.menu_text"])
            .distinct(true)
            .where("menu.menu_text != ''")
            .andWhere("menu.menu_text IS NOT NULL");
        
        return await qb.getMany();
    }

    static async addUrl(data: any) {
        // Run in a transaction to ensure both inserts succeed
        return await AppDataSource.transaction(async transactionalEntityManager => {
            const availableUrlRepo = transactionalEntityManager.getRepository(AvailableUrl);
            const mappingRepo = transactionalEntityManager.getRepository(MenuUrlMapping);

            // 1. Optimized insert for AvailableUrl
            const result = await availableUrlRepo.insert({
                controller_name: data.controller_name,
                controller_desc: data.controller_desc,
                function_name: data.function_name,
                function_desc: data.function_desc,
                url: "", // Default empty if not specified in CI logic for this table
                menu_id: "" // Default empty
            });

            // 2. Optimized bulk insert for MenuUrlMapping
            const mappings = data.menu_item.map((menuId: string) => ({
                menu_id: parseInt(menuId, 10),
                url: `${data.controller_name}/${data.function_name}`
            }));

            await mappingRepo.insert(mappings);

            // Return the newly inserted ID
            return { id: result.identifiers[0].id };
        });
    }
}
