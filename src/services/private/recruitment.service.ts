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
     * Ensure step2_configured_posts column exists in office_recruitments.
     */
    ensureStep2ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step2_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step2_configured_posts TEXT NULL DEFAULT NULL");
            }
        } catch (e: any) {
            console.warn('Could not check/add step2_configured_posts column:', e.message);
        }
    },

    /**
     * Get which post_codes the user has explicitly saved in Step 2.
     * Reads from the step2_configured_posts JSON column in office_recruitments.
     */
    getConfiguredPosts: async (officeId: number, recId: number): Promise<{ configuredPostCodes: number[] }> => {
        await RecruitmentService.ensureStep2ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step2_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        if (!rows || rows.length === 0 || !rows[0].step2_configured_posts) {
            return { configuredPostCodes: [] };
        }
        try {
            const parsed = JSON.parse(rows[0].step2_configured_posts);
            return { configuredPostCodes: Array.isArray(parsed) ? parsed.map(Number) : [] };
        } catch {
            return { configuredPostCodes: [] };
        }
    },

    /**
     * Mark a post_code as configured for Step 2 (called when user saves a post's section layout).
     */
    markPostAsConfigured: async (officeId: number, recId: number, postCode: number): Promise<void> => {
        await RecruitmentService.ensureStep2ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step2_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step2_configured_posts) {
            try {
                const parsed = JSON.parse(rows[0].step2_configured_posts);
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore parse errors */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step2_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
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
     * Reorder sections (update sec_poition & sec_active).
     * Optionally marks the given post_code as configured in step2_configured_posts.
     */
    reorderSections: async (
        officeId: number,
        recId: number,
        sections: { sec_id: number; sec_poition: number; sec_active?: boolean | number }[],
        postCode?: number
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

            // After committing section order, mark this post as explicitly configured
            if (postCode) {
                await RecruitmentService.markPostAsConfigured(officeId, recId, postCode);
            }

            return { success: true, message: "Sections reordered successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Helper to ensure field_order column exists in postfieldmaping
     */
    ensureFieldOrderColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM postfieldmaping LIKE 'field_order'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE postfieldmaping ADD COLUMN field_order INT DEFAULT 0");
            }
        } catch (e: any) {
            console.warn("Could not check/add field_order column:", e.message);
        }
    },

    /**
     * Get post field mappings for a specific post_code and sec_id
     * Joined with all_fields to guarantee all section fields are returned
     */
    getPostFields: async (officeId: number, postCode: number, secId: number) => {
        await RecruitmentService.ensureFieldOrderColumn();

        const query = `
            SELECT 
                ? AS office_id,
                ? AS postcode,
                COALESCE(pf.sec_id, af.sec_id) AS sec_id,
                af.fieldname,
                COALESCE(pf.fieldlabel, af.fieldlabel, af.fieldname) AS fieldlabel,
                af.fieldlabel AS fieldlabel1,
                COALESCE(pf.field_placeholder, af.field_placeholder, '') AS field_placeholder,
                af.field_placeholder AS field_placeholder1,
                af.fieldlength,
                CASE 
                    WHEN pf.enabled IS NOT NULL THEN (CASE WHEN pf.enabled = 1 OR pf.enabled = true THEN 1 ELSE 0 END)
                    ELSE 1
                END AS enabled,
                CASE 
                    WHEN pf.mendatory IS NOT NULL THEN (CASE WHEN pf.mendatory = 1 OR pf.mendatory = true THEN 1 ELSE 0 END)
                    ELSE 0
                END AS mendatory,
                COALESCE(pf.field_order, 0) AS field_order,
                COALESCE(pf.input_type, af.input_type) AS input_type,
                COALESCE(pf.is_date, af.is_date) AS is_date,
                COALESCE(pf.div_size, af.div_size) AS div_size,
                COALESCE(pf.validation_rules, af.validation_rules) AS validation_rules,
                COALESCE(pf.dropdown_src, af.dropdown_src) AS dropdown_src,
                COALESCE(pf.field_dependancy, af.field_dependancy) AS field_dependancy,
                COALESCE(pf.dependancy_value, af.dependancy_value) AS dependancy_value
            FROM all_fields af
            LEFT JOIN postfieldmaping pf 
                ON af.fieldname = pf.fieldname 
               AND pf.office_id = ? 
               AND pf.postcode = ?
            WHERE (af.sec_id = ? OR pf.sec_id = ?)
            ORDER BY COALESCE(pf.field_order, 0) ASC, af.fieldname ASC
        `;

        const rows = await AppDataSource.query(query, [officeId, postCode, officeId, postCode, secId, secId]);

        return {
            success: true,
            data: rows.map((r: any) => ({
                office_id: Number(r.office_id),
                postcode: Number(r.postcode),
                sec_id: Number(r.sec_id),
                fieldname: r.fieldname,
                fieldlabel: r.fieldlabel,
                fieldlabel1: r.fieldlabel1,
                fieldlength: Number(r.fieldlength || 0),
                field_placeholder: r.field_placeholder,
                field_placeholder1: r.field_placeholder1,
                enabled: Number(r.enabled) === 1,
                mendatory: Number(r.mendatory) === 1,
                field_order: Number(r.field_order),
                input_type: r.input_type || "text",
                is_date: Boolean(r.is_date),
                div_size: r.div_size || "",
                validation_rules: r.validation_rules || "",
                dropdown_src: r.dropdown_src || "",
                field_dependancy: r.field_dependancy || "",
                dependancy_value: r.dependancy_value || ""
            }))
        };
    },

    /**
     * Get all active Step 2 mapped fields for a specific post_code
     */
    getStep2MappedFields: async (officeId: number, postCode: number) => {
        await RecruitmentService.ensureFieldOrderColumn();

        const query = `
            SELECT DISTINCT
                af.fieldname,
                COALESCE(pf.fieldlabel, af.fieldlabel, af.fieldname) AS fieldlabel,
                af.sec_id,
                CASE 
                    WHEN pf.enabled IS NOT NULL THEN (CASE WHEN pf.enabled = 1 OR pf.enabled = true THEN 1 ELSE 0 END)
                    ELSE 1
                END AS enabled
            FROM all_fields af
            LEFT JOIN postfieldmaping pf 
                ON af.fieldname = pf.fieldname 
               AND pf.office_id = ? 
               AND pf.postcode = ?
            WHERE (pf.enabled IS NULL OR pf.enabled = 1 OR pf.enabled = true)
            ORDER BY af.sec_id ASC, fieldlabel ASC
        `;

        const rows = await AppDataSource.query(query, [officeId, postCode]);

        return {
            success: true,
            data: rows.map((r: any) => ({
                fieldname: r.fieldname,
                fieldlabel: r.fieldlabel,
                sec_id: Number(r.sec_id),
                enabled: Number(r.enabled) === 1
            }))
        };
    },

    /**
     * Update post field mappings (label, placeholder, enabled, mendatory, field_order)
     * Inserts into postfieldmaping if missing or updates if existing
     */
    updatePostFields: async (
        officeId: number,
        postCode: number,
        secId: number,
        fields: Array<{
            fieldname: string;
            fieldlabel?: string;
            field_placeholder?: string;
            enabled?: boolean | number;
            mendatory?: boolean | number;
            field_order?: number;
        }>
    ) => {
        await RecruitmentService.ensureFieldOrderColumn();
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            for (const item of fields) {
                const fname = item.fieldname;
                const flabel = item.fieldlabel !== undefined ? item.fieldlabel : null;
                const fplace = item.field_placeholder !== undefined ? item.field_placeholder : null;
                const enab = item.enabled !== undefined ? (item.enabled ? 1 : 0) : 1;
                const mend = item.mendatory !== undefined ? (item.mendatory ? 1 : 0) : 0;
                const order = item.field_order !== undefined ? Number(item.field_order) : 0;

                await queryRunner.query(
                    `INSERT INTO postfieldmaping (office_id, postcode, fieldname, sec_id, fieldlabel, field_placeholder, enabled, mendatory, field_order)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE
                        sec_id = VALUES(sec_id),
                        fieldlabel = COALESCE(VALUES(fieldlabel), fieldlabel),
                        field_placeholder = COALESCE(VALUES(field_placeholder), field_placeholder),
                        enabled = VALUES(enabled),
                        mendatory = VALUES(mendatory),
                        field_order = VALUES(field_order)`,
                    [officeId, postCode, fname, secId, flabel, fplace, enab, mend, order]
                );
            }

            await queryRunner.commitTransaction();
            return { success: true, message: "Post fields updated successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Ensure step3_configured_posts column exists in office_recruitments.
     */
    ensureStep3ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step3_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step3_configured_posts TEXT NULL DEFAULT NULL");
            }
        } catch (e: any) {
            console.warn('Could not check/add step3_configured_posts column:', e.message);
        }
    },

    /**
     * Get which post_codes the user has explicitly saved in Step 3.
     */
    getConfiguredPostsStep3: async (officeId: number, recId: number): Promise<{ configuredPostCodes: number[] }> => {
        await RecruitmentService.ensureStep3ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step3_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        if (!rows || rows.length === 0 || !rows[0].step3_configured_posts) {
            return { configuredPostCodes: [] };
        }
        try {
            const parsed = JSON.parse(rows[0].step3_configured_posts);
            return { configuredPostCodes: Array.isArray(parsed) ? parsed.map(Number) : [] };
        } catch {
            return { configuredPostCodes: [] };
        }
    },

    /**
     * Mark a post_code as configured for Step 3.
     */
    markPostAsConfiguredStep3: async (officeId: number, recId: number, postCode: number): Promise<void> => {
        await RecruitmentService.ensureStep3ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step3_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step3_configured_posts) {
            try {
                const parsed = JSON.parse(rows[0].step3_configured_posts);
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step3_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get educational qualification mapping for a post_code
     * LEFT JOIN qualification_name and postqualification_maping
     */
    getPostQualifications: async (officeId: number, postCode: number) => {
        const query = `
            SELECT 
                q.q_name,
                q.q_displayname, 
                pq.post_code,
                COALESCE(pq.slno, q.q_id) AS slno,
                pq.q_name AS qn,
                CASE 
                    WHEN pq.mendatory IS NOT NULL THEN (CASE WHEN pq.mendatory = 1 OR pq.mendatory = true THEN 1 ELSE 0 END)
                    ELSE 0
                END AS mendatory
            FROM qualification_name q
            LEFT JOIN postqualification_maping pq 
                ON q.q_name = pq.q_name 
               AND pq.post_code = ? 
               AND pq.office_id = ?
            ORDER BY COALESCE(pq.slno, q.q_id) ASC, q.q_id ASC
        `;

        const rows = await AppDataSource.query(query, [postCode, officeId]);

        return {
            success: true,
            data: rows.map((r: any) => ({
                q_name: r.q_name,
                q_displayname: r.q_displayname,
                post_code: Number(postCode),
                slno: Number(r.slno),
                qn: r.qn || null,
                enabled: Boolean(r.qn),
                mendatory: Number(r.mendatory) === 1
            }))
        };
    },

    /**
     * Save post qualification mappings for a specific post_code
     */
    updatePostQualifications: async (
        officeId: number,
        recId: number | undefined,
        postCode: number,
        qualifications: Array<{
            q_name: string;
            enabled?: boolean | number;
            mendatory?: boolean | number;
            slno?: number;
        }>
    ) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Delete existing mappings for this post_code and office_id
            await queryRunner.query(
                `DELETE FROM postqualification_maping WHERE office_id = ? AND post_code = ?`,
                [officeId, postCode]
            );

            // Filter enabled ones and insert into postqualification_maping
            let currentSlno = 1;
            for (const item of qualifications) {
                const isEnabled = item.enabled !== undefined ? Boolean(item.enabled) : true;
                if (isEnabled) {
                    const qName = item.q_name;
                    const mend = item.mendatory ? 1 : 0;
                    const slno = item.slno ? Number(item.slno) : currentSlno;

                    await queryRunner.query(
                        `INSERT INTO postqualification_maping (office_id, post_code, slno, q_name, mendatory)
                         VALUES (?, ?, ?, ?, ?)`,
                        [officeId, postCode, slno, qName, mend]
                    );
                    currentSlno++;
                }
            }

            await queryRunner.commitTransaction();

            if (recId) {
                await RecruitmentService.markPostAsConfiguredStep3(officeId, recId, postCode);
            }

            return { success: true, message: "Educational qualifications updated successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Ensure step4_configured_posts column exists in office_recruitments.
     */
    ensureStep4ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step4_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step4_configured_posts TEXT NULL DEFAULT NULL");
            }
        } catch (e: any) {
            console.warn('Could not check/add step4_configured_posts column:', e.message);
        }
    },

    /**
     * Get which post_codes the user has explicitly saved in Step 4.
     */
    getConfiguredPostsStep4: async (officeId: number, recId: number): Promise<{ configuredPostCodes: number[] }> => {
        await RecruitmentService.ensureStep4ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step4_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        if (!rows || rows.length === 0 || !rows[0].step4_configured_posts) {
            return { configuredPostCodes: [] };
        }
        try {
            const parsed = JSON.parse(rows[0].step4_configured_posts);
            return { configuredPostCodes: Array.isArray(parsed) ? parsed.map(Number) : [] };
        } catch {
            return { configuredPostCodes: [] };
        }
    },

    /**
     * Mark a post_code as configured for Step 4.
     */
    markPostAsConfiguredStep4: async (officeId: number, recId: number, postCode: number): Promise<void> => {
        await RecruitmentService.ensureStep4ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step4_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step4_configured_posts) {
            try {
                const parsed = JSON.parse(rows[0].step4_configured_posts);
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step4_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get document upload mapping for a post_code (Step 4)
     * LEFT JOIN doc_name and postdoc_maping
     */
    getPostDocs: async (officeId: number, postCode: number) => {
        const query = `
            SELECT 
                d.slno,
                d.docname,
                d.doc_display, 
                pd.post_code,
                pd.docname AS dn,
                CASE 
                    WHEN pd.mendatory IS NOT NULL THEN (CASE WHEN pd.mendatory = 1 OR pd.mendatory = true THEN 1 ELSE 0 END)
                    ELSE 0
                END AS mendatory,
                COALESCE(pd.tab_dependancy, '') AS tab_dependancy,
                COALESCE(pd.field_dependancy, '') AS field_dependancy,
                COALESCE(pd.doc_size, d.doc_size, 100) AS doc_size
            FROM doc_name d
            LEFT JOIN postdoc_maping pd 
                ON d.docname = pd.docname 
               AND pd.post_code = ? 
               AND pd.office_id = ?
            ORDER BY COALESCE(pd.slno, d.slno) ASC, d.slno ASC
        `;

        const rows = await AppDataSource.query(query, [postCode, officeId]);

        return {
            success: true,
            data: rows.map((r: any) => ({
                slno: Number(r.slno),
                docname: r.docname,
                doc_display: r.doc_display,
                post_code: Number(postCode),
                dn: r.dn || null,
                enabled: Boolean(r.dn),
                mendatory: Number(r.mendatory) === 1,
                tab_dependancy: r.tab_dependancy || '',
                field_dependancy: r.field_dependancy || '',
                doc_size: Number(r.doc_size) || 100,
            }))
        };
    },

    /**
     * Save post document upload mappings for a specific post_code
     */
    updatePostDocs: async (
        officeId: number,
        recId: number | undefined,
        postCode: number,
        documents: Array<{
            docname: string;
            doc_display?: string;
            enabled?: boolean | number;
            mendatory?: boolean | number;
            slno?: number;
            tab_dependancy?: string;
            field_dependancy?: string;
            doc_size?: number | string;
        }>
    ) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Delete existing document mappings for this post_code and office_id
            await queryRunner.query(
                `DELETE FROM postdoc_maping WHERE office_id = ? AND post_code = ?`,
                [officeId, postCode]
            );

            // Filter enabled ones and insert into postdoc_maping
            let currentSlno = 1;
            for (const item of documents) {
                const isEnabled = item.enabled !== undefined ? Boolean(item.enabled) : true;
                if (isEnabled) {
                    const docname = item.docname;
                    const docdisplay = item.doc_display || docname;
                    const mend = item.mendatory ? 1 : 0;
                    const slno = item.slno ? Number(item.slno) : currentSlno;
                    const tabDep = item.tab_dependancy || '';
                    const fieldDep = item.field_dependancy || '';
                    const docSize = item.doc_size ? Number(item.doc_size) : 100;

                    await queryRunner.query(
                        `INSERT INTO postdoc_maping (office_id, post_code, slno, docname, docdisplay, mendatory, tab_dependancy, field_dependancy, doc_size)
                         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                        [officeId, postCode, slno, docname, docdisplay, mend, tabDep, fieldDep, docSize]
                    );
                    currentSlno++;
                }
            }

            await queryRunner.commitTransaction();

            if (recId) {
                await RecruitmentService.markPostAsConfiguredStep4(officeId, recId, postCode);
            }

            return { success: true, message: "Document upload mappings updated successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    }
};

