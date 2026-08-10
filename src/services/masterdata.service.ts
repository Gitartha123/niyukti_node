import { AppDataSource } from "../config/data-source";
import { AllFields } from "../models/AllFields";
import { QualificationName } from "../models/QualificationName";
import { DocName } from "../models/DocName";
import { RCategory } from "../models/RCategory";
import { RejectionGround } from "../models/RejectionGround";
import { paginate, PaginationOptions } from "../utils/pagination.util";

export const MasterDataService = {
    getAllFields: async (options: PaginationOptions) => {
        const allFieldsRepo = AppDataSource.getRepository(AllFields);

        const queryBuilder = allFieldsRepo.createQueryBuilder("fields")
            .select(["fields.slno", "fields.fieldname", "fields.fieldtype", "fields.fieldlabel", "fields.fieldlength"])
            .orderBy("fields.slno", "ASC");

        return await paginate(queryBuilder, options);
    },

    getQualifications: async (options: PaginationOptions) => {
        const qualificationRepo = AppDataSource.getRepository(QualificationName);

        const queryBuilder = qualificationRepo.createQueryBuilder("qual")
            .orderBy("qual.q_id", "ASC");

        return await paginate(queryBuilder, options);
    },

    getDocuments: async (options: PaginationOptions) => {
        const docRepo = AppDataSource.getRepository(DocName);

        const queryBuilder = docRepo.createQueryBuilder("doc")
            .select(["doc.slno", "doc.docname", "doc.doc_display"])
            .orderBy("doc.slno", "ASC");

        return await paginate(queryBuilder, options);
    },

    getReservationCategories: async (options: PaginationOptions) => {
        const rCategoryRepo = AppDataSource.getRepository(RCategory);

        const queryBuilder = rCategoryRepo.createQueryBuilder("rcat")
            .select(["rcat.id", "rcat.category"])
            .orderBy("rcat.id", "ASC");

        return await paginate(queryBuilder, options);
    },

    getRejectionGrounds: async (options: PaginationOptions) => {
        const rejectionRepo = AppDataSource.getRepository(RejectionGround);

        const queryBuilder = rejectionRepo.createQueryBuilder("rg")
            .select(["rg.g_id", "rg.post_code", "rg.ground"])
            .orderBy("rg.g_id", "ASC");

        return await paginate(queryBuilder, options);
    }
};
