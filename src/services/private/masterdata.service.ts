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
            .select(["fields.slno", "fields.fieldname", "fields.fieldtype", "fields.fieldlabel", "fields.fieldlength", "fields.input_type", "fields.is_date"]);
            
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
                queryBuilder.orderBy("fields.slno", "DESC");
            }
        } else {
            queryBuilder.orderBy("fields.slno", "DESC");
        }

        return await paginate(queryBuilder, options);
    },

    getFieldById: async (id: number) => {
        const repo = AppDataSource.getRepository(AllFields);
        return await repo.findOne({ where: { slno: id } });
    },

    updateField: async (id: number, data: any) => {
        const repo = AppDataSource.getRepository(AllFields);
        const field = await repo.findOne({ where: { slno: id } });
        if (!field) throw new Error("Field not found");
        
        // Exclude the primary key from being updated
        if ('slno' in data) {
            delete data.slno;
        }
        
        Object.assign(field, data);
        return await repo.save(field);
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
                queryBuilder.orderBy("qual.q_id", "DESC");
            }
        } else {
            queryBuilder.orderBy("qual.q_id", "DESC");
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
                queryBuilder.orderBy("doc.slno", "DESC");
            }
        } else {
            queryBuilder.orderBy("doc.slno", "DESC");
        }

        return await paginate(queryBuilder, options);
    },

    createDocument: async (data: { docname: string, doc_display: string }) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        
        try {
            const newDoc = queryRunner.manager.create(DocName, {
                docname: data.docname,
                doc_display: data.doc_display,
                office_id: 0,
                post_code: 0,
                doc_size: 0
            });
            
            await queryRunner.manager.save(newDoc);
            await queryRunner.commitTransaction();
            
            return newDoc;
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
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
                id: "rcat.id",
                slno: "rcat.id",
                category: "rcat.category"
            };
            
            const dbColumn = validColumns[options.sortBy];
            if (dbColumn) {
                const order = options.sortOrder?.toLowerCase() === 'desc' ? 'DESC' : 'ASC';
                queryBuilder.orderBy(dbColumn, order);
            } else {
                queryBuilder.orderBy("rcat.id", "DESC");
            }
        } else {
            queryBuilder.orderBy("rcat.id", "DESC");
        }

        return await paginate(queryBuilder, options);
    },

    createReservationCategory: async (data: { category: string, office_id?: number | string }) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        
        try {
            const result = await queryRunner.manager.createQueryBuilder(RCategory, "rcat")
                .select("MAX(rcat.id)", "max")
                .getRawOne();
                
            const nextId = (result?.max || 0) + 1;
            
            const newCategory = queryRunner.manager.create(RCategory, {
                id: nextId,
                category: data.category,
                office_id: Number(data.office_id) || 0,
                post_code: 0,
                age_min: 0,
                age_max: 0
            });
            
            await queryRunner.manager.save(newCategory);
            await queryRunner.commitTransaction();
            
            return newCategory;
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    getRejectionGrounds: async (options: PaginationOptions) => {
        const rejectionRepo = AppDataSource.getRepository(RejectionGround);

        const queryBuilder = rejectionRepo.createQueryBuilder("rg")
            .select(["rg.g_id", "rg.post_code", "rg.ground"]);

        if (options.search) {
            queryBuilder.andWhere("(LOWER(CAST(rg.post_code AS CHAR)) LIKE LOWER(:search) OR LOWER(rg.ground) LIKE LOWER(:search))", { search: `%${options.search}%` });
        }

        if (options.officeId) {
            queryBuilder.andWhere("rg.office_id = :officeId", { officeId: options.officeId });
        }

        if (options.sortBy) {
            const validColumns: Record<string, string> = {
                id: "rg.g_id",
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
                queryBuilder.orderBy("rg.g_id", "DESC");
            }
        } else {
            queryBuilder.orderBy("rg.g_id", "DESC");
        }

        return await paginate(queryBuilder, options);
    },

    createQualification: async (data: { q_name: string, q_displayname: string }) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        
        try {
            const newQual = queryRunner.manager.create(QualificationName, {
                q_name: data.q_name,
                q_displayname: data.q_displayname,
                office_id: 0,
                post_code: 0
            });
            
            await queryRunner.manager.save(newQual);
            await queryRunner.commitTransaction();
            
            return newQual;
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    createRejectionGround: async (data: { ground: string, post_code: string | number, office_id?: number | string }) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();
        
        try {
            const result = await queryRunner.manager.createQueryBuilder(RejectionGround, "rg")
                .select("MAX(rg.g_id)", "max")
                .where("rg.office_id = :officeId", { officeId: Number(data.office_id) || 0 })
                .getRawOne();
                
            const nextId = (result?.max || 0) + 1;
            
            const newGround = queryRunner.manager.create(RejectionGround, {
                g_id: nextId,
                ground: data.ground,
                post_code: Number(data.post_code),
                office_id: Number(data.office_id) || 0
            });
            
            await queryRunner.manager.insert(RejectionGround, newGround);
            await queryRunner.commitTransaction();
            
            return newGround;
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            
            if (error.code === 'ER_DUP_ENTRY' || error.errno === 1062) {
                throw new Error("Rejection ground details already used.");
            }
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    updateQualification: async (id: number, data: { q_name: string, q_displayname: string }) => {
        const repo = AppDataSource.getRepository(QualificationName);
        const qual = await repo.findOne({ where: { q_id: id } });
        if (!qual) throw new Error("Qualification not found");
        qual.q_name = data.q_name;
        qual.q_displayname = data.q_displayname;
        return await repo.save(qual);
    },

    updateDocument: async (id: number, data: { docname: string, doc_display: string }) => {
        const repo = AppDataSource.getRepository(DocName);
        const doc = await repo.findOne({ where: { slno: id } });
        if (!doc) throw new Error("Document not found");
        doc.docname = data.docname;
        doc.doc_display = data.doc_display;
        return await repo.save(doc);
    },

    updateReservationCategory: async (id: number, data: { category: string, office_id?: number | string }) => {
        const repo = AppDataSource.getRepository(RCategory);
        let cat: RCategory | null = null;
        if (data.office_id !== undefined && Number(data.office_id) > 0) {
            cat = await repo.findOne({ where: { id: id, office_id: Number(data.office_id) } });
        }
        if (!cat) {
            cat = await repo.findOne({ where: { id: id } });
        }
        if (!cat) throw new Error("Reservation category not found");
        cat.category = data.category;
        return await repo.save(cat);
    },

    updateRejectionGround: async (id: number, data: { ground: string, post_code: string | number, office_id?: number | string }) => {
        const repo = AppDataSource.getRepository(RejectionGround);
        let ground: RejectionGround | null = null;
        if (data.office_id !== undefined && Number(data.office_id) > 0) {
            ground = await repo.findOne({ where: { g_id: id, office_id: Number(data.office_id) } });
        }
        if (!ground) {
            ground = await repo.findOne({ where: { g_id: id } });
        }
        if (!ground) throw new Error("Rejection ground not found");
        ground.ground = data.ground;
        ground.post_code = Number(data.post_code);
        return await repo.save(ground);
    },

    /**
     * Get global option values for a field from dropdown_master
     */
    getFieldOptions: async (id: number) => {
        const repo = AppDataSource.getRepository(AllFields);
        const field = await repo.findOne({ where: { slno: id } });
        if (!field) throw new Error("Field not found");

        const rows = await AppDataSource.query(
            `SELECT dropdown_id, field_name, dropdown_text, dropdown_value
             FROM dropdown_master
             WHERE field_name = ?
             ORDER BY dropdown_id ASC`,
            [field.fieldname]
        );

        return {
            slno: field.slno,
            fieldname: field.fieldname,
            dropdown_src: field.dropdown_src || "",
            options: (rows || []).map((r: any) => ({
                dropdown_id: Number(r.dropdown_id),
                dropdown_text: String(r.dropdown_text ?? ""),
                dropdown_value: String(r.dropdown_value ?? ""),
            })),
        };
    },

    /**
     * Atomically replace global option values in dropdown_master for a field.
     * Optionally syncs the updated options to existing unpublished (draft) recruitments' posts.
     */
    saveFieldOptions: async (
        id: number,
        options: Array<{ dropdown_text: string; dropdown_value: string }>,
        syncToDrafts = false
    ) => {
        const repo = AppDataSource.getRepository(AllFields);
        const field = await repo.findOne({ where: { slno: id } });
        if (!field) throw new Error("Field not found");

        const fieldName = String(field.fieldname || "").trim();
        if (!fieldName) throw new Error("Invalid field name");

        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            await queryRunner.query(
                `DELETE FROM dropdown_master WHERE field_name = ?`,
                [fieldName]
            );

            for (let i = 0; i < options.length; i++) {
                const text = String(options[i].dropdown_text || "").trim().slice(0, 50);
                const value = String(options[i].dropdown_value || "").trim().slice(0, 30);
                await queryRunner.query(
                    `INSERT INTO dropdown_master (dropdown_id, field_name, dropdown_text, dropdown_value)
                     VALUES (?, ?, ?, ?)`,
                    [i + 1, fieldName, text, value]
                );
            }

            let syncedPosts = 0;
            if (syncToDrafts) {
                const draftPosts = await queryRunner.query(
                    `SELECT DISTINCT p.office_id, p.post_code
                     FROM post p
                     INNER JOIN office_recruitments r
                        ON r.office_id = p.office_id AND r.rec_id = p.rec_id
                     WHERE COALESCE(r.published, 0) = 0`
                );

                for (const dp of draftPosts || []) {
                    await queryRunner.query(
                        `DELETE FROM dropdown_maping
                         WHERE office_id = ? AND post_code = ? AND field_name = ?`,
                        [dp.office_id, dp.post_code, fieldName]
                    );
                    for (let i = 0; i < options.length; i++) {
                        const text = String(options[i].dropdown_text || "").trim().slice(0, 50);
                        const value = String(options[i].dropdown_value || "").trim().slice(0, 30);
                        await queryRunner.query(
                            `INSERT INTO dropdown_maping (office_id, post_code, field_name, dropdown_id, dropdown_text, dropdown_value)
                             VALUES (?, ?, ?, ?, ?, ?)`,
                            [dp.office_id, dp.post_code, fieldName, i + 1, text, value]
                        );
                    }
                    syncedPosts++;
                }
            }

            await queryRunner.commitTransaction();

            return {
                slno: field.slno,
                fieldname: fieldName,
                syncedPosts,
                options: options.map((o, idx) => ({
                    dropdown_id: idx + 1,
                    dropdown_text: o.dropdown_text.trim().slice(0, 50),
                    dropdown_value: o.dropdown_value.trim().slice(0, 30),
                })),
            };
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }
};
