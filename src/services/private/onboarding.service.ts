import { AppDataSource } from "../../config/data-source";
import { RecruiterRegistration } from "../../models/RecruiterRegistration";
import { OfficeMaster } from "../../models/OfficeMaster";
import { paginate, PaginationOptions } from "../../utils/pagination.util";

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
                conemail: "recruiter.conemail"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("recruiter.rslno", "ASC");
            }
        } else {
            queryBuilder.orderBy("recruiter.rslno", "ASC");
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
    }
};
