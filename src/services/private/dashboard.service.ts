import { AppDataSource } from "../../config/data-source";
import { OfficeMaster } from "../../models/OfficeMaster";
import { OfficeRecruitment } from "../../models/OfficeRecruitment";

export const DashboardService = {
    getOfficeCount: async () => {
        return await AppDataSource.getRepository(OfficeMaster).count();
    },

    getRecruitmentCount: async () => {
        return await AppDataSource.getRepository(OfficeRecruitment).count();
    }
};
