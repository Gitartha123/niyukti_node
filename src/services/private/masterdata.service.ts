import { AppDataSource } from "../../config/data-source";
import { AllFields } from "../../models/AllFields";
import { QualificationName } from "../../models/QualificationName";
import { DocName } from "../../models/DocName";
import { RCategory } from "../../models/RCategory";
import { RejectionGround } from "../../models/RejectionGround";
import { paginate, PaginationOptions } from "../../utils/pagination.util";

export const MasterDataService = {
    getAllFieldsFilters: async () => {
        const allFieldsRepo = AppDataSource.getRepository(AllFields);
        const fieldTypes = await allFieldsRepo.createQueryBuilder("fields")
            .select("DISTINCT fields.fieldtype", "fieldtype")
            .where("fields.fieldtype IS NOT NULL")
            .orderBy("fields.fieldtype", "ASC")
            .getRawMany();
            
        return {
            fieldTypes: fieldTypes.map(f => f.fieldtype)
        };
    },

    getAllFields: async (options: PaginationOptions) => {
        const allFieldsRepo = AppDataSource.getRepository(AllFields);

        const queryBuilder = allFieldsRepo.createQueryBuilder("fields")
            .select(["fields.slno", "fields.fieldname", "fields.fieldtype", "fields.fieldlabel", "fields.fieldlength"]);
            
        if (options.search) {
            queryBuilder.andWhere("(LOWER(fields.fieldname) LIKE LOWER(:search) OR LOWER(fields.fieldtype) LIKE LOWER(:search) OR LOWER(fields.fieldlabel) LIKE LOWER(:search) OR LOWER(CAST(fields.fieldlength AS CHAR)) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.filters) {
            let parsedFilters: any;
            try {
                parsedFilters = typeof options.filters === 'string' ? JSON.parse(options.filters) : options.filters;
            } catch (e) {
                parsedFilters = {};
            }

            if (parsedFilters.fieldtype && Array.isArray(parsedFilters.fieldtype) && parsedFilters.fieldtype.length > 0) {
                queryBuilder.andWhere("fields.fieldtype IN (:...fieldTypes)", { fieldTypes: parsedFilters.fieldtype });
            }
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                slno: "fields.slno",
                fieldname: "fields.fieldname",
                fieldtype: "fields.fieldtype",
                fieldlabel: "fields.fieldlabel",
                fieldlength: "fields.fieldlength"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("fields.slno", "ASC");
            }
        } else {
            queryBuilder.orderBy("fields.slno", "ASC");
        }

        return await paginate(queryBuilder, options);
    },

    getQualifications: async (options: PaginationOptions) => {
        const qualificationRepo = AppDataSource.getRepository(QualificationName);

        const queryBuilder = qualificationRepo.createQueryBuilder("qual");
            
        if (options.search) {
            queryBuilder.andWhere("(LOWER(qual.q_name) LIKE LOWER(:search) OR LOWER(qual.q_displayname) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                q_id: "qual.q_id",
                q_name: "qual.q_name",
                q_displayname: "qual.q_displayname"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("qual.q_id", "ASC");
            }
        } else {
            queryBuilder.orderBy("qual.q_id", "ASC");
        }

        return await paginate(queryBuilder, options);
    },

    getDocuments: async (options: PaginationOptions) => {
        const docRepo = AppDataSource.getRepository(DocName);

        const queryBuilder = docRepo.createQueryBuilder("doc")
            .select(["doc.slno", "doc.docname", "doc.doc_display"]);

        if (options.search) {
            queryBuilder.andWhere("(LOWER(doc.docname) LIKE LOWER(:search) OR LOWER(doc.doc_display) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                slno: "doc.slno",
                documentName: "doc.docname",
                documentDisplayName: "doc.doc_display"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("doc.slno", "ASC");
            }
        } else {
            queryBuilder.orderBy("doc.slno", "ASC");
        }

        return await paginate(queryBuilder, options);
    },

    getReservationCategories: async (options: PaginationOptions) => {
        const rCategoryRepo = AppDataSource.getRepository(RCategory);

        const queryBuilder = rCategoryRepo.createQueryBuilder("rcat")
            .select(["rcat.id", "rcat.category"]);

        if (options.search) {
            queryBuilder.andWhere("LOWER(rcat.category) LIKE LOWER(:search)", { search: `%${options.search}%` });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                slno: "rcat.id",
                category: "rcat.category"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("rcat.id", "ASC");
            }
        } else {
            queryBuilder.orderBy("rcat.id", "ASC");
        }

        return await paginate(queryBuilder, options);
    },

    getRejectionGrounds: async (options: PaginationOptions) => {
        const rejectionRepo = AppDataSource.getRepository(RejectionGround);

        const queryBuilder = rejectionRepo.createQueryBuilder("rg")
            .select(["rg.g_id", "rg.post_code", "rg.ground"]);

        if (options.search) {
            queryBuilder.andWhere("(LOWER(CAST(rg.post_code AS CHAR)) LIKE LOWER(:search) OR LOWER(rg.ground) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                slno: "rg.g_id",
                postCode: "rg.post_code",
                groundId: "rg.g_id",
                rejectionGroundAction: "rg.ground"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("rg.g_id", "ASC");
            }
        } else {
            queryBuilder.orderBy("rg.g_id", "ASC");
        }

        return await paginate(queryBuilder, options);
    }
};
