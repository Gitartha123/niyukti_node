import { AppDataSource } from "../../config/data-source";
import { StateMaster } from "../../models/StateMaster";
import { Post } from "../../models/Post";

export const CommonService = {
    getStates: async () => {
        const stateRepo = AppDataSource.getRepository(StateMaster);
        return await stateRepo.find({
            order: {
                st_name: "ASC"
            }
        });
    },

    getPosts: async (officeId?: number) => {
        const postRepo = AppDataSource.getRepository(Post);
        const query = postRepo.createQueryBuilder("post");
        if (officeId) {
            query.where("post.office_id = :officeId", { officeId });
        }
        return await query.orderBy("post.post_name", "ASC").getMany();
    }
};
