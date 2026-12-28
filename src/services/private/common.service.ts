import { AppDataSource } from "../../config/data-source";
import { StateMaster } from "../../models/StateMaster";
import { Post } from "../../models/Post";
import { OfficeMaster } from "../../models/OfficeMaster";
import { UserLevel } from "../../models/UserLevel";
import { ASSAM_DISTRICTS } from "../../constants/districts";

export const CommonService = {
    getStates: async () => {
        const stateRepo = AppDataSource.getRepository(StateMaster);
        return await stateRepo.find({
            order: {
                st_name: "ASC"
            }
        });
    },

    getDistricts: async () => {
        try {
            const dbDistricts = await AppDataSource.query("SELECT * FROM district_master ORDER BY district_name ASC");
            if (Array.isArray(dbDistricts) && dbDistricts.length > 0) {
                return dbDistricts.map((d: any) => ({
                    district_code: d.district_code,
                    district_name: d.district_name
                }));
            }
        } catch {
            // fallback if district_master table does not exist
        }
        return ASSAM_DISTRICTS.map((name, index) => ({
            district_code: index + 1,
            district_name: name
        }));
    },

    getPosts: async (officeId?: number) => {
        const postRepo = AppDataSource.getRepository(Post);
        const query = postRepo.createQueryBuilder("post");
        if (officeId) {
            query.where("post.office_id = :officeId", { officeId });
        }
        return await query.orderBy("post.post_name", "ASC").getMany();
    },

    getOffices: async (officeId?: number) => {
        const officeRepo = AppDataSource.getRepository(OfficeMaster);
        const query = officeRepo.createQueryBuilder("office");
        
        if (officeId !== undefined && officeId >= 0) {
            query.where("office.office_id = :officeId", { officeId });
        } else {
            query.orderBy("office.office_id", "DESC");
        }
        
        return await query.getMany();
    },

    getUserLevels: async (officeId?: number, userLevel?: number) => {
        const levelRepo = AppDataSource.getRepository(UserLevel);
        const query = levelRepo.createQueryBuilder("level");

        if (officeId !== undefined && officeId >= 0 && userLevel !== undefined) {
            query.where("level.level_id > :userLevel", { userLevel });
        }

        return await query.getMany();
    },

    generateOfficeCode: async (stateCode: string = "AS") => {
        const code = stateCode || "AS";
        const officeRepo = AppDataSource.getRepository(OfficeMaster);
        const lastOffice = await officeRepo.findOne({
            where: { state_code: code },
            order: { office_id: "DESC" }
        });

        if (!lastOffice || !lastOffice.office_code) {
            return `${code}001`;
        } else {
            const lastOfficeCode = lastOffice.office_code;
            // E.g. AS001 -> extract 001
            const maxOfficeCodeStr = lastOfficeCode.substring(code.length);
            const nextCode = parseInt(maxOfficeCodeStr, 10) + 1;
            return `${code}${nextCode.toString().padStart(3, '0')}`;
        }
    },

    generateNewUserName: async (officeId: number) => {
        const { UserMaster } = await import("../../models/UserMaster");
        const userMasterRepo = AppDataSource.getRepository(UserMaster);
        const officeMasterRepo = AppDataSource.getRepository(OfficeMaster);

        // Fetch the latest user for this office based on user_id
        const latestUser = await userMasterRepo.createQueryBuilder("user_master")
            .where("user_master.office_id = :officeId", { officeId })
            .orderBy("user_master.user_id", "DESC")
            .getOne();

        let officeCode = "";
        let newUserName = "";

        if (!latestUser) {
            // Get office_code from OfficeMaster if no users exist
            const office = await officeMasterRepo.findOne({ where: { office_id: officeId } });
            if (!office) {
                throw new Error("Office not found");
            }
            officeCode = office.office_code;
            newUserName = `${officeCode}01`;
        } else {
            const lastUserName = latestUser.username;
            officeCode = latestUser.office_code;
            
            // Extract the user code part by slicing after the office code length
            const officeCodeLength = officeCode.length;
            const maxUserCode = lastUserName.substring(officeCodeLength);
            
            let userCode = parseInt(maxUserCode, 10);
            if (isNaN(userCode)) {
                userCode = 0; // Fallback if parsing fails
            }
            userCode += 1;
            
            // Pad the user code with a leading zero if it's less than 10
            const paddedUserCode = userCode < 10 ? `0${userCode}` : `${userCode}`;
            newUserName = `${officeCode}${paddedUserCode}`;
        }
        
        return newUserName;
    }
};
