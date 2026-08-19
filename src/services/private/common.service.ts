import { AppDataSource } from "../../config/data-source";
import { StateMaster } from "../../models/StateMaster";

export const CommonService = {
    getStates: async () => {
        const stateRepo = AppDataSource.getRepository(StateMaster);
        return await stateRepo.find({
            order: {
                st_name: "ASC"
            }
        });
    }
};
