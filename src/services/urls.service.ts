import { AppDataSource } from "../config/data-source";
import { AvailableUrl } from "../models/AvailableUrl";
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
}
