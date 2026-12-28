import { AppDataSource } from "../../config/data-source";
import { RecruiterRegistration } from "../../models/RecruiterRegistration";
import { OfficeMaster } from "../../models/OfficeMaster";
import { paginate, PaginationOptions } from "../../utils/pagination.util";
import { UserMaster } from "../../models/UserMaster";
import { MasterData } from "../../models/MasterData";
import bcrypt from "bcrypt";

export const OnboardingService = {
    getRecruitersFilters: async () => {
        const recruiterRepo = AppDataSource.getRepository(RecruiterRegistration);

        // Fetch distinct values for the filters
        const parentDepartments = await recruiterRepo.createQueryBuilder("recruiter")
            .select("DISTINCT recruiter.pdept", "pdept")
            .where("recruiter.office_created = :officeCreated", { officeCreated: 0 })
            .andWhere("recruiter.rejected = :rejected", { rejected: 0 })
            .andWhere("recruiter.pdept IS NOT NULL")
            .orderBy("recruiter.pdept", "ASC")
            .getRawMany();

        const positions = await recruiterRepo.createQueryBuilder("recruiter")
            .select("DISTINCT recruiter.rlevel", "rlevel")
            .where("recruiter.office_created = :officeCreated", { officeCreated: 0 })
            .andWhere("recruiter.rejected = :rejected", { rejected: 0 })
            .andWhere("recruiter.rlevel IS NOT NULL")
            .orderBy("recruiter.rlevel", "ASC")
            .getRawMany();

        const designations = await recruiterRepo.createQueryBuilder("recruiter")
            .select("DISTINCT recruiter.condesg", "condesg")
            .where("recruiter.office_created = :officeCreated", { officeCreated: 0 })
            .andWhere("recruiter.rejected = :rejected", { rejected: 0 })
            .andWhere("recruiter.condesg IS NOT NULL")
            .orderBy("recruiter.condesg", "ASC")
            .getRawMany();

        return {
            parentDepartments: parentDepartments.map(item => item.pdept),
            positions: positions.map(item => item.rlevel),
            designations: designations.map(item => item.condesg)
        };
    },

    getRecruiters: async (options: PaginationOptions) => {
        const recruiterRepo = AppDataSource.getRepository(RecruiterRegistration);

        const queryBuilder = recruiterRepo.createQueryBuilder("recruiter")
            .where("recruiter.office_created = :officeCreated", { officeCreated: 0 })
            .andWhere("recruiter.rejected = :rejected", { rejected: 0 });

        if (options.search) {
            queryBuilder.andWhere("(LOWER(recruiter.rname) LIKE LOWER(:search) OR LOWER(recruiter.pdept) LIKE LOWER(:search) OR LOWER(recruiter.radd) LIKE LOWER(:search) OR LOWER(recruiter.conname) LIKE LOWER(:search) OR LOWER(recruiter.condesg) LIKE LOWER(:search) OR LOWER(recruiter.conemail) LIKE LOWER(:search) OR LOWER(CAST(recruiter.conmobile AS CHAR)) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.filters) {
            let parsedFilters: any;
            try {
                parsedFilters = typeof options.filters === 'string' ? JSON.parse(options.filters) : options.filters;
            } catch (e) {
                parsedFilters = {};
            }

            if (parsedFilters.pdept && Array.isArray(parsedFilters.pdept) && parsedFilters.pdept.length > 0) {
                queryBuilder.andWhere("recruiter.pdept IN (:...pdept)", { pdept: parsedFilters.pdept });
            }

            if (parsedFilters.rlevel && Array.isArray(parsedFilters.rlevel) && parsedFilters.rlevel.length > 0) {
                queryBuilder.andWhere("recruiter.rlevel IN (:...rlevel)", { rlevel: parsedFilters.rlevel });
            }

            if (parsedFilters.condesg && Array.isArray(parsedFilters.condesg) && parsedFilters.condesg.length > 0) {
                queryBuilder.andWhere("recruiter.condesg IN (:...condesg)", { condesg: parsedFilters.condesg });
            }
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                rslno: "recruiter.rslno",
                rname: "recruiter.rname",
                pdept: "recruiter.pdept",
                rlevel: "recruiter.rlevel",
                radd: "recruiter.radd",
                conname: "recruiter.conname",
                condesg: "recruiter.condesg",
                conmobile: "recruiter.conmobile",
                conemail: "recruiter.conemail",
                id: "recruiter.rslno"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("recruiter.rslno", "DESC");
            }
        } else {
            queryBuilder.orderBy("recruiter.rslno", "DESC");
        }

        // Use the reusable pagination utility instead of getMany()
        return await paginate(queryBuilder, options);
    },

    getOfficeListFilters: async () => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);

        const districts = await officeRepo.createQueryBuilder("office")
            .select("DISTINCT office.district", "district")
            .where("office.district IS NOT NULL")
            .orderBy("office.district", "ASC")
            .getRawMany();

        return {
            districts: districts.map(item => item.district),
            status: ["Enabled", "Disabled"]
        };
    },

    getOfficeList: async (options: PaginationOptions) => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);

        const queryBuilder = officeRepo.createQueryBuilder("office");

        if (options.search) {
            queryBuilder.andWhere("(LOWER(CAST(office.office_id AS CHAR)) LIKE LOWER(:search) OR LOWER(office.office_name) LIKE LOWER(:search) OR LOWER(office.office_code) LIKE LOWER(:search) OR LOWER(office.office_address) LIKE LOWER(:search) OR LOWER(office.district) LIKE LOWER(:search) OR LOWER(office.office_email) LIKE LOWER(:search) OR LOWER(office.office_admin) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.filters) {
            let parsedFilters: any;
            try {
                parsedFilters = typeof options.filters === 'string' ? JSON.parse(options.filters) : options.filters;
            } catch (e) {
                parsedFilters = {};
            }

            if (parsedFilters.district && Array.isArray(parsedFilters.district) && parsedFilters.district.length > 0) {
                queryBuilder.andWhere("office.district IN (:...district)", { district: parsedFilters.district });
            }

            if (parsedFilters.rec_enable && Array.isArray(parsedFilters.rec_enable) && parsedFilters.rec_enable.length > 0) {
                const enableValues = parsedFilters.rec_enable.map((v: string) => v === 'Enabled' ? 1 : 0);
                queryBuilder.andWhere("office.rec_enable IN (:...rec_enable)", { rec_enable: enableValues });
            }
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                id: "office.office_id",
                office_id: "office.office_id",
                office_name: "office.office_name",
                office_code: "office.office_code",
                office_address: "office.office_address",
                district: "office.district",
                rec_enable: "office.rec_enable",
                office_email: "office.office_email",
                office_admin: "office.office_admin"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("office.office_id", "DESC");
            }
        } else {
            queryBuilder.orderBy("office.office_id", "DESC");
        }

        return await paginate(queryBuilder, options);
    },

    createOffice: async (officeData: any) => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);
        const bcrypt = await import("bcrypt");

        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            const passwordHash = await bcrypt.hash("admin", 10);
            const admin_user = `${officeData.office_code}01`;

            // 1. Create new office record
            // office_id is now generated automatically by the database via AUTO_INCREMENT
            const newOffice = queryRunner.manager.create(OfficeMaster, {
                office_name: officeData.office_name,
                office_code: officeData.office_code,
                office_address: officeData.office_address,
                district: officeData.district,
                state_code: officeData.state || officeData.state_code || "AS",
                rec_enable: parseInt(officeData.rec_enable) || 0,
                office_email: officeData.office_email,
                office_admin: admin_user
            });
            await queryRunner.manager.save(newOffice);
            
            // We need the new office_id for the subsequent records
            const of_id = newOffice.office_id;

            // 2. Create User record
            const newUser = queryRunner.manager.create(UserMaster, {
                username: admin_user,
                password: passwordHash,
                name: "Office Admin",
                designation: "",
                office_id: of_id,
                office_code: officeData.office_code,
                mobile: "",
                email: officeData.office_email,
                active: true,
                user_level: 1,
                login_failure_count: 0,
                first_login_flag: false
            });
            await queryRunner.manager.save(newUser);

            // 3. Create Master Data
            const start = new Date();
            const end = new Date();
            end.setDate(end.getDate() + 365);
            
            const newMasterData = queryRunner.manager.create(MasterData, {
                office_id: of_id,
                office_code: officeData.office_code,
                office_name: officeData.office_name,
                r_provider: officeData.office_address,
                district: officeData.district,
                r_details: "Please Update your recruitment details",
                start: start,
                end: end,
                office_email: officeData.office_email,
                header_text: "Please update your text",
                db_name: ""
            });
            await queryRunner.manager.save(newMasterData);

            // Commit all three inserts
            await queryRunner.commitTransaction();
            
            return newOffice;
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            
            // Catch unique constraint violations for office_code or office_name
            if (error.code === 'ER_DUP_ENTRY' || error.errno === 1062) {
                throw new Error("Details already used.");
            }
            
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    resetOfficePassword: async (officeId: number) => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);
        const userRepo = AppDataSource.getRepository(UserMaster);
        const bcrypt = await import("bcrypt");
        const { sendEmail } = await import("../../utils/email.util");

        const office = await officeRepo.findOne({ where: { office_id: officeId } });
        if (!office) {
            throw new Error("Office not found");
        }

        if (!office.office_admin) {
            throw new Error("Office has no admin user associated");
        }

        const user = await userRepo.findOne({ where: { username: office.office_admin } });
        if (!user) {
            throw new Error("Admin user not found in the system");
        }

        // Generate a random 10 character password
        const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
        let newPassword = '';
        for (let i = 0; i < 10; i++) {
            newPassword += characters.charAt(Math.floor(Math.random() * characters.length));
        }

        // Hash the new password
        const passwordHash = await bcrypt.hash(newPassword, 10);

        // Update the user's password
        user.password = passwordHash;
        user.first_login_flag = true; // Force them to change password on login, if implemented
        await userRepo.save(user);

        // Send email
        const emailTo = office.office_email || user.email;
        if (emailTo) {
            const subject = "Niyukti - Password Reset";
            const text = `Dear Admin,\n\nYour password for the Niyukti portal has been reset.\n\nUsername: ${user.username}\nNew Password: ${newPassword}\n\nPlease login and change your password immediately.\n\nRegards,\nNiyukti Admin`;
            
            await sendEmail(emailTo, subject, text);
        } else {
            console.warn(`Password reset for ${user.username} but no email address found to send to.`);
        }

        return { success: true, message: "Password reset successfully and emailed to the admin." };
    }
};

