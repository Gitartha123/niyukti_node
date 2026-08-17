import { AppDataSource } from "../config/data-source";
import { AvailableUrl } from "../models/AvailableUrl";
import { Menu } from "../models/Menu";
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
                "available_url_new.function_desc"
            ]);
        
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
}
