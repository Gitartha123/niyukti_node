import { AppDataSource } from "../config/data-source";
import { AccessLog } from "../models/AccessLog";
import { UserLevel } from "../models/UserLevel";
import { UserMaster } from "../models/UserMaster";
import { paginate, PaginationOptions } from "../utils/pagination.util";

export class UsersService {
    static async getAuditLog(options: PaginationOptions) {
        const accessLogRepo = AppDataSource.getRepository(AccessLog);

        const qb = accessLogRepo.createQueryBuilder("access_log")
            .innerJoin("access_log.user", "user")
            .addSelect(["user.username", "user.name"])
            .orderBy("access_log.datetime", "DESC");

        return await paginate(qb, options);
    }

    static async getLevels(options: PaginationOptions) {
        const userLevelRepo = AppDataSource.getRepository(UserLevel);
        const qb = userLevelRepo.createQueryBuilder("user_level");
        
        return await paginate(qb, options);
    }

    static async getDepartmentUsers(options: PaginationOptions) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const qb = userMasterRepo.createQueryBuilder("user_master")
            .innerJoinAndSelect("user_master.levelDetails", "user_level");
        
        return await paginate(qb, options);
    }
}
