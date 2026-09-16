import { AppDataSource } from "../../config/data-source";
import { OfficeRecruitment } from "../../models/OfficeRecruitment";
import { OfficeMaster } from "../../models/OfficeMaster";
import { Post } from "../../models/Post";

export interface PostDetailDto {
    post_code?: number | string;
    post_name: string;
    total_vacancy: number | string;
    pay_band: string;
}

export interface SaveStep1DraftDto {
    rec_id?: number;
    rec_number: string;
    rec_date: string;
    rec_details: string;
    public_url_userdefined?: string;
    start_date?: string;
    end_date?: string;
    postDetails: PostDetailDto[];
}

export const RecruitmentService = {
    /**
     * Saves Step 1 draft (inserts or updates recruitment + posts and seeds configuration tables)
     */
    saveStep1Draft: async (officeId: number, data: SaveStep1DraftDto) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            let recId = data.rec_id ? Number(data.rec_id) : 0;
            let rid = "";
            let publicUrlGenerated = "";

            // Check uniqueness of rec_number (must be unique across all recruitments)
            const existingRecNumber = await queryRunner.query(
                "SELECT rec_id FROM office_recruitments WHERE rec_number = ? AND rec_id != ?",
                [data.rec_number.trim(), recId]
            );
            
            if (existingRecNumber.length > 0) {
                const err: any = new Error(`Recruitment number '${data.rec_number.trim()}' is already in use. Please enter a unique recruitment number.`);
                err.statusCode = 400;
                err.field = 'rec_number';
                throw err;
            }

            // Check uniqueness of public_url_userdefined if provided
            if (data.public_url_userdefined && data.public_url_userdefined.trim() !== '') {
                const urlToCheck = data.public_url_userdefined.trim();
                const existingUrl = await queryRunner.query(
                    "SELECT rec_id FROM office_recruitments WHERE (public_url_userdefined = ? OR public_url_generated = ?) AND rec_id != ?",
                    [urlToCheck, urlToCheck, recId]
                );
                if (existingUrl.length > 0) {
                    const err: any = new Error(`Custom URL '${urlToCheck}' is already in use. Please choose a different URL.`);
                    err.statusCode = 400;
                    err.field = 'public_url_userdefined';
                    throw err;
                }
            }

            // 1. Fetch Office Details for state code prefix
            const officeRepo = queryRunner.manager.getRepository(OfficeMaster);
            const office = await officeRepo.findOne({ where: { office_id: officeId } });
            const stateCode = office?.state_code || "REC";

            // Format dates
            const formattedRecDate = data.rec_date ? new Date(data.rec_date) : new Date();
            const formattedStartDate = data.start_date ? new Date(data.start_date) : null;
            const formattedEndDate = data.end_date ? new Date(data.end_date) : null;

            if (recId === 0) {
                // New Recruitment Creation
                const maxRecIdResult = await queryRunner.query(
                    "SELECT COALESCE(MAX(rec_id), 0) AS max_rec_id FROM office_recruitments"
                );
                recId = Number(maxRecIdResult[0]?.max_rec_id || 0) + 1;

                const maxSlnoResult = await queryRunner.query(
                    "SELECT COALESCE(MAX(slno), 0) AS max_slno FROM office_recruitments"
                );
                const slno = Number(maxSlnoResult[0]?.max_slno || 0) + 1;

                // Format RID e.g., AS00001
                const suffix = (100000 + slno).toString().slice(-5);
                rid = `${stateCode}${suffix}`;
                publicUrlGenerated = `/${rid}`;

                // Insert into office_recruitments
                await queryRunner.query(
                    `INSERT INTO office_recruitments (
                        office_id, rec_id, slno, rec_number, rec_date, rec_details,
                        rid, public_url_generated, public_url_userdefined,
                        start_date, end_date, current_step, published
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        officeId,
                        recId,
                        slno,
                        data.rec_number,
                        formattedRecDate,
                        data.rec_details,
                        rid,
                        publicUrlGenerated,
                        data.public_url_userdefined || null,
                        formattedStartDate,
                        formattedEndDate,
                        2,
                        0
                    ]
                );

                // Seed dashboard_links from dash_links (foreign key + enabled state only)
                try {
                    await queryRunner.query(
                        `INSERT INTO dashboard_links (office_id, rec_id, sl, link_enabled)
                         SELECT ? as office_id, ? as rec_id, sl, link_enabled
                         FROM dash_links`,
                        [officeId, recId]
                    );
                } catch (e: any) {
                    console.warn("Could not seed dashboard_links:", e.message);
                }

                // Seed section from section_master (foreign key + active state only)
                try {
                    await queryRunner.query(
                        `INSERT INTO section (office_id, rec_id, sec_id, sec_active)
                         SELECT ? as office_id, ? as rec_id, sec_id, sec_active
                         FROM section_master`,
                        [officeId, recId]
                    );
                } catch (e: any) {
                    console.warn("Could not seed section:", e.message);
                }
            } else {
                // Update Existing Recruitment
                const existing = await queryRunner.query(
                    "SELECT rid, public_url_generated FROM office_recruitments WHERE office_id = ? AND rec_id = ?",
                    [officeId, recId]
                );
                if (existing && existing.length > 0) {
                    rid = existing[0].rid;
                    publicUrlGenerated = existing[0].public_url_generated;
                }

                await queryRunner.query(
                    `UPDATE office_recruitments SET
                        rec_number = ?,
                        rec_date = ?,
                        rec_details = ?,
                        public_url_userdefined = ?,
                        start_date = ?,
                        end_date = ?,
                        current_step = GREATEST(COALESCE(current_step, 1), 2)
                     WHERE office_id = ? AND rec_id = ?`,
                    [
                        data.rec_number,
                        formattedRecDate,
                        data.rec_details,
                        data.public_url_userdefined || null,
                        formattedStartDate,
                        formattedEndDate,
                        officeId,
                        recId
                    ]
                );
            }

            // 2. Process Posts
            const savedPosts: any[] = [];
            const cutoffDate = `${new Date().getFullYear()}-01-01`;

            for (const post of data.postDetails || []) {
                let pCode = post.post_code ? Number(post.post_code) : 0;
                const totalVacancy = Number(post.total_vacancy) || 0;
                const payBand = post.pay_band || "";
                const postName = post.post_name || "";

                if (pCode > 0) {
                    // Update existing post
                    await queryRunner.query(
                        `UPDATE post SET
                            post_name = ?,
                            total_vacancy = ?,
                            pay_band = ?
                         WHERE office_id = ? AND post_code = ?`,
                        [postName, totalVacancy, payBand, officeId, pCode]
                    );

                    savedPosts.push({
                        post_code: pCode,
                        post_name: postName,
                        total_vacancy: totalVacancy,
                        pay_band: payBand
                    });
                } else {
                    // New Post Insert
                    const maxPostResult = await queryRunner.query(
                        "SELECT COALESCE(MAX(post_code), 0) AS max_post_code FROM post"
                    );

                    pCode = Number(maxPostResult[0]?.max_post_code || 0) + 1;

                    await queryRunner.query(
                        `INSERT INTO post (office_id, post_code, post_name, total_vacancy, pay_band, rec_id)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [officeId, pCode, postName, totalVacancy, payBand, recId]
                    );

                    // Instruction Page Template
                    const template = `<h4 style="text-align:center"><span style="color:#000000"><strong>Application for the post of ${postName}</strong></span></h4>
<hr />
<h4 style="text-align:justify"><span style="color:#e74c3c"><strong>Applicant should read the following instructions before applying</strong></span></h4>
<hr />
<p style="text-align:justify">1. Scan your <strong>Passport Size color Photograph</strong> and make it ready for uploading. The image size should be minimum <strong>20 KB</strong> and should not exceed <strong>50 KB</strong>.</p>
<p style="text-align:justify">2. Scan your <strong>Specimen signature</strong>. Size should be minimum <strong>10 KB</strong> and should not exceed <strong>30 KB</strong>.</p>
<p style="text-align:justify">3. Scan your documents. Size should not exceed <strong>200 KB</strong>.</p>
<<$doc_list>>
<hr />
<p style="text-align:justify">4. Age limit details are as follows:\n<<$age_details>></p>
<p style="text-align:justify">5. Online applications will be accepted from <strong><<$from_date>> till <<$to_date>>.</strong></p>`;

                    try {
                        const maxIpage = await queryRunner.query(
                            "SELECT COALESCE(MAX(ipage_id), 0) AS max_ipage_id FROM instruction_page WHERE post_code = ?",
                            [pCode]
                        );
                        const ipageId = Number(maxIpage[0]?.max_ipage_id || 0) + 1;

                        await queryRunner.query(
                            `INSERT INTO instruction_page (office_id, post_code, ipage_id, rec_id, instruction)
                             VALUES (?, ?, ?, ?, ?)`,
                            [officeId, pCode, ipageId, recId, template]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed instruction_page:", e.message);
                    }

                    // Seed post_experience
                    try {
                        await queryRunner.query(
                            `INSERT INTO post_experience (office_id, rec_id, post_code, experience, mandetory)
                             VALUES (?, ?, ?, 0, 0)`,
                            [officeId, recId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed post_experience:", e.message);
                    }

                    // Seed post_category_age
                    try {
                        await queryRunner.query(
                            `INSERT INTO post_category_age (office_id, post_code, pc_id, category, age_min, age_max)
                             SELECT ? as office_id, ? as post_code, id, category, age_min, age_max FROM rcategory`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed post_category_age:", e.message);
                    }

                    // Seed postfieldmaping (foreign keys + enabled/mandatory flags only)
                    try {
                        await queryRunner.query(
                            `INSERT INTO postfieldmaping (office_id, postcode, fieldname, enabled, mendatory)
                             SELECT ? as office_id, ? as post_code, fieldname, IF(slno < 29, 1, 0) as enabled, IF(slno < 29, 1, 0) as mendatory
                             FROM all_fields`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed postfieldmaping:", e.message);
                    }

                    // Seed dropdown_maping
                    try {
                        await queryRunner.query(
                            `INSERT INTO dropdown_maping (office_id, post_code, field_name, dropdown_id, dropdown_text, dropdown_value)
                             SELECT ? as office_id, ? as post_code, field_name, dropdown_id, dropdown_text, dropdown_value
                             FROM dropdown_master`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed dropdown_maping:", e.message);
                    }

                    // Seed postqualification_maping
                    try {
                        await queryRunner.query(
                            `INSERT INTO postqualification_maping (office_id, post_code, slno, q_name, mendatory)
                             SELECT ? as office_id, ? as post_code, q_id, q_name, IF(q_id < 4, 1, 0) as mendatory
                             FROM qualification_name`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed postqualification_maping:", e.message);
                    }

                    // Seed postdoc_maping
                    try {
                        await queryRunner.query(
                            `INSERT INTO postdoc_maping (office_id, post_code, slno, docname, docdisplay, mendatory, tab_dependancy, field_dependancy, doc_size)
                             SELECT ? as office_id, ? as post_code, slno, docname, doc_display, IF(slno < 11 OR slno = 15, 1, 0) as mendatory, '' as tab_dependancy, IF(slno = 15, 'community', '') as field_dependancy, doc_size
                             FROM doc_name WHERE slno < 11 OR slno = 15`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed postdoc_maping:", e.message);
                    }

                    // Seed drp_values
                    try {
                        await queryRunner.query(
                            `INSERT INTO drp_values (office_id, post_code, doc_name, slno, dependent_field, dependent_value)
                             SELECT ? as office_id, ? as post_code, 'caste_certificate' as doc_name, id - 1 as slno, 'community' as dependent_field, category
                             FROM rcategory WHERE id > 1`,
                            [officeId, pCode]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed drp_values:", e.message);
                    }

                    // Seed age_cutoffdate
                    try {
                        await queryRunner.query(
                            `INSERT INTO age_cutoffdate (office_id, post_code, id, cdate)
                             VALUES (?, ?, 1, ?)`,
                            [officeId, pCode, cutoffDate]
                        );
                    } catch (e: any) {
                        console.warn("Could not seed age_cutoffdate:", e.message);
                    }

                    savedPosts.push({
                        post_code: pCode,
                        post_name: postName,
                        total_vacancy: totalVacancy,
                        pay_band: payBand
                    });
                }
            }

            await queryRunner.commitTransaction();

            return {
                success: true,
                rec_id: recId,
                rid,
                public_url_generated: publicUrlGenerated,
                current_step: 2,
                postDetails: savedPosts
            };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            console.error("Error in saveStep1Draft transaction:", error);
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Fetch draft by rec_id
     */
    getRecruitmentDraft: async (officeId: number, recId: number) => {
        const recruitmentRepo = AppDataSource.getRepository(OfficeRecruitment);
        const postRepo = AppDataSource.getRepository(Post);

        const recruitment = await recruitmentRepo.findOne({
            where: { office_id: officeId, rec_id: recId }
        });

        if (!recruitment) {
            return null;
        }

        const posts = await postRepo.find({
            where: { office_id: officeId, rec_id: recId }
        });

        return {
            recruitment,
            postDetails: posts.map((p) => ({
                post_code: p.post_code,
                post_name: p.post_name,
                total_vacancy: p.total_vacancy,
                pay_band: p.pay_band
            }))
        };
    },

    /**
     * Check if a recruitment number or custom URL is already used
     */
    checkUniqueness: async (params: {
        rec_number?: string;
        public_url_userdefined?: string;
        current_rec_id?: number;
    }) => {
        const currentRecId = params.current_rec_id ? Number(params.current_rec_id) : 0;

        if (params.rec_number && params.rec_number.trim()) {
            const trimmedNumber = params.rec_number.trim();
            const res = await AppDataSource.query(
                "SELECT rec_id FROM office_recruitments WHERE rec_number = ? AND rec_id != ?",
                [trimmedNumber, currentRecId]
            );
            if (res.length > 0) {
                return {
                    isUnique: false,
                    field: "rec_number",
                    message: `Recruitment number '${trimmedNumber}' is already in use. Please enter a unique number.`
                };
            }
        }

        if (params.public_url_userdefined && params.public_url_userdefined.trim()) {
            const trimmedUrl = params.public_url_userdefined.trim();
            const res = await AppDataSource.query(
                "SELECT rec_id FROM office_recruitments WHERE (public_url_userdefined = ? OR public_url_generated = ?) AND rec_id != ?",
                [trimmedUrl, trimmedUrl, currentRecId]
            );
            if (res.length > 0) {
                return {
                    isUnique: false,
                    field: "public_url_userdefined",
                    message: `Custom URL '${trimmedUrl}' is already taken. Please choose a different URL.`
                };
            }
        }

        return { isUnique: true };
    },

    /**
     * Get all recruitments for an office with post names aggregated and status
     */
    getOfficeRecruitments: async (officeId: number, options?: {
        page?: number;
        limit?: number;
        search?: string;
        sortBy?: string;
        sortOrder?: 'asc' | 'desc';
    }) => {
        const page = options?.page && options.page > 0 ? Number(options.page) : 1;
        const limit = options?.limit && options.limit > 0 ? Number(options.limit) : 10;
        const offset = (page - 1) * limit;

        const search = options?.search?.trim() || "";
        const sortFieldMap: Record<string, string> = {
            rec_id: "r.rec_id",
            rec_number: "r.rec_number",
            rec_date: "r.rec_date",
            published: "r.published",
            url: "r.public_url_userdefined"
        };
        const sortBy = (options?.sortBy && sortFieldMap[options.sortBy]) || "r.rec_id";
        const sortOrder = options?.sortOrder?.toUpperCase() === "ASC" ? "ASC" : "DESC";

        let whereClause = "WHERE r.office_id = ?";
        const queryParams: any[] = [officeId];

        if (search) {
            whereClause += ` AND (
                r.rec_number LIKE ? OR 
                r.rec_details LIKE ? OR 
                r.rid LIKE ? OR 
                r.public_url_userdefined LIKE ? OR 
                p_agg.post_names LIKE ?
            )`;
            const searchParam = `%${search}%`;
            queryParams.push(searchParam, searchParam, searchParam, searchParam, searchParam);
        }

        const countQuery = `
            SELECT COUNT(DISTINCT r.rec_id) AS total
            FROM office_recruitments r
            LEFT JOIN (
                SELECT rec_id, office_id, GROUP_CONCAT(post_name SEPARATOR ', ') AS post_names
                FROM post
                GROUP BY rec_id, office_id
            ) p_agg ON p_agg.rec_id = r.rec_id AND p_agg.office_id = r.office_id
            ${whereClause}
        `;

        const totalResult = await AppDataSource.query(countQuery, queryParams);
        const totalItems = Number(totalResult[0]?.total || 0);

        const dataQuery = `
            SELECT 
                r.rec_id,
                r.office_id,
                r.slno,
                r.rec_number,
                r.rec_date,
                r.rec_details,
                r.rid,
                r.public_url_generated,
                r.public_url_userdefined,
                r.start_date,
                r.end_date,
                r.current_step,
                r.published,
                COALESCE(p_agg.post_names, '') AS post_names,
                COALESCE(p_agg.post_count, 0) AS post_count
            FROM office_recruitments r
            LEFT JOIN (
                SELECT 
                    rec_id, 
                    office_id, 
                    GROUP_CONCAT(post_name ORDER BY post_code ASC SEPARATOR ', ') AS post_names,
                    COUNT(post_code) AS post_count
                FROM post
                GROUP BY rec_id, office_id
            ) p_agg ON p_agg.rec_id = r.rec_id AND p_agg.office_id = r.office_id
            ${whereClause}
            ORDER BY ${sortBy} ${sortOrder}
            LIMIT ? OFFSET ?
        `;

        const queryParamsWithPaging = [...queryParams, limit, offset];
        const rows = await AppDataSource.query(dataQuery, queryParamsWithPaging);

        const formattedData = rows.map((row: any) => ({
            rec_id: row.rec_id,
            office_id: row.office_id,
            rec_number: row.rec_number,
            rec_date: row.rec_date,
            rec_details: row.rec_details,
            rid: row.rid,
            public_url_generated: row.public_url_generated,
            public_url_userdefined: row.public_url_userdefined,
            url: row.public_url_userdefined || row.public_url_generated,
            start_date: row.start_date,
            end_date: row.end_date,
            published: row.published === 1 || row.published === true ? 1 : 0,
            status: (row.published === 1 || row.published === true) ? "Ongoing" : "Application Not Complete",
            post_names: row.post_names,
            post_count: Number(row.post_count)
        }));

        return {
            data: formattedData,
            meta: {
                totalItems,
                itemCount: formattedData.length,
                itemsPerPage: limit,
                totalPages: Math.ceil(totalItems / limit) || 1,
                currentPage: page
            }
        };
    },

    /**
     * Get sections joined with section_master for a recruitment
     */
    getSections: async (officeId: number, recId: number, _postCode?: number) => {
        // Ensure section records exist for this recruitment
        const existingSections = await AppDataSource.query(
            "SELECT sec_id FROM section WHERE office_id = ? AND rec_id = ?",
            [officeId, recId]
        );

        if (existingSections.length === 0) {
            // Seed section table from section_master if missing
            await AppDataSource.query(
                `INSERT INTO section (office_id, rec_id, sec_id, sec_active, sec_poition)
                 SELECT ? as office_id, ? as rec_id, sec_id, sec_active, sec_poition
                 FROM section_master`,
                [officeId, recId]
            );
        }

        const query = `
            SELECT 
                s.sec_id,
                s.office_id,
                s.rec_id,
                COALESCE(s.sec_poition, sm.sec_poition, s.sec_id) AS sec_poition,
                COALESCE(s.sec_active, sm.sec_active, 1) AS sec_active,
                sm.sec_name,
                sm.sec_label,
                sm.sec_icon,
                sm.copy_checkbox
            FROM section s
            INNER JOIN section_master sm ON s.sec_id = sm.sec_id
            WHERE s.office_id = ? AND s.rec_id = ?
            ORDER BY COALESCE(s.sec_poition, sm.sec_poition, s.sec_id) ASC
        `;

        const rows = await AppDataSource.query(query, [officeId, recId]);

        return {
            success: true,
            data: rows.map((r: any) => ({
                sec_id: Number(r.sec_id),
                office_id: Number(r.office_id),
                rec_id: Number(r.rec_id),
                sec_poition: Number(r.sec_poition),
                sec_active: Number(r.sec_active) === 1,
                sec_name: r.sec_name,
                sec_label: r.sec_label,
                sec_icon: r.sec_icon,
                copy_checkbox: Number(r.copy_checkbox) === 1
            }))
        };
    },

    /**
     * Reorder sections (update sec_poition & sec_active)
     */
    reorderSections: async (
        officeId: number,
        recId: number,
        sections: { sec_id: number; sec_poition: number; sec_active?: boolean | number }[]
    ) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            for (const item of sections) {
                const secId = Number(item.sec_id);
                const pos = Number(item.sec_poition);
                const active = item.sec_active !== undefined ? (item.sec_active ? 1 : 0) : undefined;

                if (active !== undefined) {
                    await queryRunner.query(
                        `UPDATE section SET sec_poition = ?, sec_active = ? WHERE office_id = ? AND rec_id = ? AND sec_id = ?`,
                        [pos, active, officeId, recId, secId]
                    );
                } else {
                    await queryRunner.query(
                        `UPDATE section SET sec_poition = ? WHERE office_id = ? AND rec_id = ? AND sec_id = ?`,
                        [pos, officeId, recId, secId]
                    );
                }
            }

            await queryRunner.commitTransaction();
            return { success: true, message: "Sections reordered successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }
};
