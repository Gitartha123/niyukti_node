import { AppDataSource } from "../../config/data-source";
import { AccessLog } from "../../models/AccessLog";
import { UserLevel } from "../../models/UserLevel";
import { UserMaster } from "../../models/UserMaster";
import { OfficeMaster } from "../../models/OfficeMaster";
import { paginate, PaginationOptions } from "../../utils/pagination.util";
import * as bcrypt from "bcrypt";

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

    static async getLevelsFilters() {
        const userLevelRepo = AppDataSource.getRepository(UserLevel);
        
        const levels = await userLevelRepo
            .createQueryBuilder("user_level")
            .select("DISTINCT user_level.level_name", "level_name")
            .where("user_level.level_name IS NOT NULL")
            .orderBy("user_level.level_name", "ASC")
            .getRawMany();

        return {
            levelNames: levels.map(l => l.level_name)
        };
    }

    static async getLevels(options: PaginationOptions) {
        const userLevelRepo = AppDataSource.getRepository(UserLevel);
        const qb = userLevelRepo.createQueryBuilder("user_level");
        
        if (options.search) {
            qb.andWhere("LOWER(user_level.level_name) LIKE LOWER(:search)", { search: `%${options.search}%` });
        }

        if (options.filters) {
            let parsedFilters: any;
            try {
                parsedFilters = typeof options.filters === 'string' ? JSON.parse(options.filters) : options.filters;
            } catch (e) {
                parsedFilters = {};
            }

            if (parsedFilters.levelName && Array.isArray(parsedFilters.levelName) && parsedFilters.levelName.length > 0) {
                qb.andWhere("user_level.level_name IN (:...levelNames)", { levelNames: parsedFilters.levelName });
            }
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                id: "user_level.level_id",
                levelId: "user_level.level_id",
                levelName: "user_level.level_name"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(dbColumn, order);
            } else {
                qb.orderBy("user_level.level_id", "DESC");
            }
        } else {
            qb.orderBy("user_level.level_id", "DESC");
        }

        return await paginate(qb, options);
    }

    static async getDepartmentUsersFilters(options?: { userLevelId?: number; officeId?: number }) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        
        let designationsQb = userMasterRepo
            .createQueryBuilder("user_master")
            .select("DISTINCT user_master.designation", "designation")
            .where("user_master.designation IS NOT NULL");
            
        if (options?.userLevelId === 1 && options?.officeId) {
            designationsQb = designationsQb.andWhere("user_master.office_id = :officeId", { officeId: options.officeId });
        }
        
        const designations = await designationsQb
            .orderBy("user_master.designation", "ASC")
            .getRawMany();

        let officeCodesQb = userMasterRepo
            .createQueryBuilder("user_master")
            .select("DISTINCT user_master.office_code", "office_code")
            .where("user_master.office_code IS NOT NULL");
            
        if (options?.userLevelId === 1 && options?.officeId) {
            officeCodesQb = officeCodesQb.andWhere("user_master.office_id = :officeId", { officeId: options.officeId });
        }
        
        const officeCodes = await officeCodesQb
            .orderBy("user_master.office_code", "ASC")
            .getRawMany();

        let levelsQb = userMasterRepo
            .createQueryBuilder("user_master")
            .innerJoin("user_master.levelDetails", "user_level")
            .select("DISTINCT user_level.level_name", "level_name")
            .where("user_level.level_name IS NOT NULL");
            
        if (options?.userLevelId === 1 && options?.officeId) {
            levelsQb = levelsQb.andWhere("user_master.office_id = :officeId", { officeId: options.officeId });
        }
        
        const levels = await levelsQb
            .orderBy("user_level.level_name", "ASC")
            .getRawMany();

        return {
            designations: designations.map(d => d.designation),
            officeCodes: officeCodes.map(o => o.office_code),
            activeStatuses: ["Active", "Inactive"],
            userLevels: levels.map(l => l.level_name)
        };
    }

    static async getDepartmentUsers(options: PaginationOptions & { userLevelId?: number; officeId?: number }) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const qb = userMasterRepo.createQueryBuilder("user_master")
            .leftJoinAndSelect("user_master.levelDetails", "user_level");
        
        if (options.userLevelId === 1 && options.officeId) {
            qb.andWhere("user_master.office_id = :officeId", { officeId: options.officeId });
        }

        if (options.search) {
            qb.andWhere("(LOWER(user_master.username) LIKE LOWER(:search) OR LOWER(user_master.name) LIKE LOWER(:search) OR LOWER(user_master.designation) LIKE LOWER(:search) OR LOWER(user_master.office_code) LIKE LOWER(:search) OR LOWER(user_level.level_name) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.filters) {
            let parsedFilters: any;
            try {
                parsedFilters = typeof options.filters === 'string' ? JSON.parse(options.filters) : options.filters;
            } catch (e) {
                parsedFilters = {};
            }

            if (parsedFilters.designation && Array.isArray(parsedFilters.designation) && parsedFilters.designation.length > 0) {
                qb.andWhere("user_master.designation IN (:...designations)", { designations: parsedFilters.designation });
            }

            if (parsedFilters.officeName && Array.isArray(parsedFilters.officeName) && parsedFilters.officeName.length > 0) {
                qb.andWhere("user_master.office_code IN (:...officeCodes)", { officeCodes: parsedFilters.officeName });
            }

            if (parsedFilters.activeStatus && Array.isArray(parsedFilters.activeStatus) && parsedFilters.activeStatus.length > 0) {
                const activeVals = parsedFilters.activeStatus.map((s: string) => s === "Active" ? true : false);
                qb.andWhere("user_master.active IN (:...activeVals)", { activeVals });
            }

            if (parsedFilters.userLevel && Array.isArray(parsedFilters.userLevel) && parsedFilters.userLevel.length > 0) {
                qb.andWhere("user_level.level_name IN (:...userLevels)", { userLevels: parsedFilters.userLevel });
            }
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                id: "user_master.user_id",
                userId: "user_master.user_id",
                userName: "user_master.username",
                name: "user_master.name",
                designation: "user_master.designation",
                officeName: "user_master.office_code",
                activeStatus: "user_master.active",
                userLevel: "user_level.level_name"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                qb.orderBy(dbColumn, order);
            } else {
                qb.orderBy("user_master.user_id", "DESC");
            }
        } else {
            qb.orderBy("user_master.user_id", "DESC");
        }

        return await paginate(qb, options);
    }

    static async createDepartmentUser(userData: any) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const bcrypt = await import("bcrypt");

        // Hash the password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(userData.access_key, salt);

        // Create new user
        const newUser = new UserMaster();
        // user_id is automatically generated by @PrimaryGeneratedColumn()
        newUser.username = userData.user_name;
        newUser.password = hashedPassword;
        newUser.name = userData.name;
        newUser.designation = userData.designation;
        newUser.office_id = parseInt(userData.office, 10);
        
        // Ensure office_code is passed from frontend to avoid an extra DB lookup
        if (!userData.office_code) {
            throw new Error("Missing office code.");
        }
        newUser.office_code = userData.office_code.toString();
        newUser.mobile = userData.mobile_no;
        newUser.email = userData.email;
        newUser.active = false; // default 0
        newUser.user_level = parseInt(userData.user_level, 10);
        newUser.last_login_dt = new Date(0); // equivalent to 0 in PHP time
        newUser.login_failure_count = 0;
        newUser.first_login_flag = true;

        await userMasterRepo.save(newUser);

        return newUser;
    }

    static async createUserLevel(data: any) {
        const userLevelRepo = AppDataSource.getRepository(UserLevel);

        try {
            const newLevel = userLevelRepo.create({
                level_name: data.level_name,
                office_id: 0, // Default to 0 if not provided
                post_code: 0  // Default to 0 if not provided
            });

            await userLevelRepo.save(newLevel);
            return newLevel;
        } catch (error: any) {
            // Catch unique constraint violations for level_name
            if (error.code === 'ER_DUP_ENTRY' || error.errno === 1062) {
                throw new Error("Level name already used.");
            }
            throw error;
        }
    }

    static async toggleUserStatus(targetUserId: number, requestingUserId: number, requestingUserLevel: number, requestingOfficeId: number) {
        if (targetUserId === requestingUserId) {
            throw new Error("Cannot change your own status.");
        }

        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const targetUser = await userMasterRepo.findOne({ where: { user_id: targetUserId } });

        if (!targetUser) {
            throw new Error("User not found.");
        }

        // Office Admin (level 2) can only modify users in their own office
        if (requestingUserLevel === 2) {
            if (targetUser.office_id !== requestingOfficeId) {
                throw new Error("Unauthorized to modify this user.");
            }
        }

        targetUser.active = !targetUser.active;
        await userMasterRepo.save(targetUser);

        return targetUser;
    }
    static async updateUserLevel(id: number, data: any) {
        const userLevelRepo = AppDataSource.getRepository(UserLevel);
        const level = await userLevelRepo.findOne({ where: { level_id: id } });
        
        if (!level) {
            throw new Error("User level not found.");
        }

        level.level_name = data.level_name;

        try {
            await userLevelRepo.save(level);
            return level;
        } catch (error: any) {
            if (error.code === 'ER_DUP_ENTRY' || error.errno === 1062) {
                throw new Error("Level name already used.");
            }
            throw error;
        }
    }

    static async getDepartmentUserById(id: number) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const user = await userMasterRepo.findOne({
            where: { user_id: id },
            relations: { levelDetails: true }
        });
        
        if (!user) {
            throw new Error("User not found.");
        }

        const { password, ...userWithoutPassword } = user;
        return userWithoutPassword;
    }

    static async updateDepartmentUser(id: number, userData: any) {
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const user = await userMasterRepo.findOne({ where: { user_id: id } });
        
        if (!user) {
            throw new Error("User not found.");
        }

        const oldUsername = user.username;

        user.username = userData.user_name;
        user.name = userData.name;
        user.designation = userData.designation;
        user.office_id = parseInt(userData.office, 10);
        user.office_code = userData.office_code.toString();
        user.mobile = userData.mobile_no;
        user.email = userData.email;
        user.user_level = parseInt(userData.user_level, 10);

        if (userData.access_key && userData.access_key.trim() !== '') {
            const bcrypt = await import("bcrypt");
            const salt = await bcrypt.genSalt(10);
            user.password = await bcrypt.hash(userData.access_key, salt);
        }

        await userMasterRepo.save(user);

        // Sync email and username with OfficeMaster if this user is an office admin
        const officeMasterRepo = AppDataSource.getRepository(OfficeMaster);
        const office = await officeMasterRepo.findOne({ where: { office_admin: oldUsername } });
        if (office) {
            office.office_email = userData.email;
            if (oldUsername !== userData.user_name) {
                office.office_admin = userData.user_name;
            }
            await officeMasterRepo.save(office);
        }
        return user;
    }
}
