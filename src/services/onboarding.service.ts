import { AppDataSource } from "../config/data-source";
import { RecruiterRegistration } from "../models/RecruiterRegistration";
import { OfficeMaster } from "../models/OfficeMaster";
import { paginate, PaginationOptions } from "../utils/pagination.util";

export const OnboardingService = {
    getRecruiters: async (options: PaginationOptions, order?: string) => {
        const recruiterRepo = AppDataSource.getRepository(RecruiterRegistration);

        const queryBuilder = recruiterRepo.createQueryBuilder("recruiter")
            .where("recruiter.office_created = :officeCreated", { officeCreated: 0 })
            .andWhere("recruiter.rejected = :rejected", { rejected: 0 });

        if (order !== undefined && order !== null) {
            queryBuilder.orderBy("recruiter.pdept", "DESC");
        }

        // Use the reusable pagination utility instead of getMany()
        return await paginate(queryBuilder, options);
    },

    getOfficeList: async (options: PaginationOptions) => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);

        const queryBuilder = officeRepo.createQueryBuilder("office")
            .orderBy("office.office_id", "DESC");

        return await paginate(queryBuilder, options);
    }
};
