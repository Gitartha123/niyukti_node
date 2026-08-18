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
            .addSelect(["user.username", "user.name"]);

        if (options.search) {
            qb.andWhere(
                "(user.username LIKE :search OR user.name LIKE :search OR access_log.ip_address LIKE :search OR access_log.visited_page LIKE :search OR access_log.visit_status LIKE :search)",
                { search: `%${options.search}%` }
            );
        }

        if (options.filters) {
            Object.entries(options.filters).forEach(([key, value]) => {
                if (!value) return;

                if (key === 'visitStatus') {
                    const values = Array.isArray(value) ? value : [value];
                    if (values.length > 0) {
                        qb.andWhere(`access_log.visit_status IN (:...visitStatus)`, { visitStatus: values });
                    }
                }

                if (key === 'user') {
                    const values = Array.isArray(value) ? value : [value];
                    if (values.length > 0) {
                        qb.andWhere(`(user.username IN (:...users) OR user.name IN (:...users))`, { users: values });
                    }
                }

                if (key === 'dateTime' && typeof value === 'object' && value !== null) {
                    const dateFilter = value as { preset?: string, start?: string, end?: string };
                    const preset = dateFilter.preset;
                    const now = new Date();
                    
                    if (preset === 'current_month') {
                        const start = new Date(now.getFullYear(), now.getMonth(), 1);
                        qb.andWhere(`access_log.datetime >= :start`, { start });
                    } else if (preset === 'last_3_months') {
                        const start = new Date(now.getFullYear(), now.getMonth() - 3, now.getDate());
                        qb.andWhere(`access_log.datetime >= :start`, { start });
                    } else if (preset === 'current_year') {
                        const start = new Date(now.getFullYear(), 0, 1);
                        qb.andWhere(`access_log.datetime >= :start`, { start });
                    } else if (preset === 'last_year') {
                        const start = new Date(now.getFullYear() - 1, 0, 1);
                        const end = new Date(now.getFullYear(), 0, 1);
                        qb.andWhere(`access_log.datetime >= :start AND access_log.datetime < :end`, { start, end });
                    } else if (preset === 'date_range') {
                        if (dateFilter.start) {
                            qb.andWhere(`access_log.datetime >= :customStart`, { customStart: new Date(dateFilter.start) });
                        }
                        if (dateFilter.end) {
                            const endDate = new Date(dateFilter.end);
                            endDate.setDate(endDate.getDate() + 1);
                            qb.andWhere(`access_log.datetime < :customEnd`, { customEnd: endDate });
                        }
                    }
                }
            });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                'dateTime': 'access_log.datetime',
                'user': 'user.username',
                'ipAddress': 'access_log.ip_address',
                'visitPage': 'access_log.visited_page',
                'visitStatus': 'access_log.visit_status'
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'asc' ? 'ASC' : 'DESC';
                qb.orderBy(dbColumn, order);
            } else {
                qb.orderBy("access_log.datetime", "DESC");
            }
        } else {
            qb.orderBy("access_log.datetime", "DESC");
        }

        return await paginate(qb, options);
    }

    static async getAuditLogFilters() {
        const accessLogRepo = AppDataSource.getRepository(AccessLog);
        
        const visitStatuses = await accessLogRepo
            .createQueryBuilder("access_log")
            .select("DISTINCT access_log.visit_status", "visit_status")
            .where("access_log.visit_status IS NOT NULL")
            .orderBy("access_log.visit_status", "ASC")
            .getRawMany();

        const users = await accessLogRepo
            .createQueryBuilder("access_log")
            .innerJoin("access_log.user", "user")
            .select("DISTINCT user.username", "username")
            .where("user.username IS NOT NULL")
            .orderBy("user.username", "ASC")
            .getRawMany();

        return {
            visitStatuses: visitStatuses.map(s => s.visit_status),
            users: users.map(u => u.username)
        };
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
