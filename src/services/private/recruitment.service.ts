import { AppDataSource } from "../../config/data-source";
import { OfficeRecruitment } from "../../models/OfficeRecruitment";
import { OfficeMaster } from "../../models/OfficeMaster";
import { Post } from "../../models/Post";
import * as fs from "fs";
import * as path from "path";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");
const ALLOWED_LINK_EXTENSIONS = new Set(["jpg", "jpeg", "png", "pdf"]);
const MIN_FILE_SIZE_BYTES = 50;
const MAX_FILE_SIZE_BYTES = 5000 * 1024; // 5000 KB (~5 MB) matching CodeIgniter config

/**
 * Builds a unique public path for a recruitment so no two recruitments share the same URL.
 * Always preserves legacy full http(s) URLs without double-prefixing.
 */
const buildUniqueRecruitmentPath = (
    rid: string,
    publicUrlGenerated?: string | null,
    publicUrlUserdefined?: string | null
): string => {
    const cleanRid = String(rid || "").trim().replace(/^\/+|\/+$/g, "");
    const rawUser = String(publicUrlUserdefined || "").trim();
    const rawGen = String(publicUrlGenerated || "").trim();

    // Legacy full URLs already contain host + rid (e.g. http://localhost/niyukti/R00028)
    if (/^https?:\/\//i.test(rawGen) && (!rawUser || /^https?:\/\//i.test(rawUser))) {
        return rawGen;
    }

    const rawSlug = /^https?:\/\//i.test(rawUser) ? "" : rawUser.replace(/^\/+|\/+$/g, "");
    const slug = rawSlug ? rawSlug.slice(0, 80) : "recruitment";

    if (cleanRid) {
        // Avoid duplicating rid if the user already typed it at the end of their custom slug
        if (slug.toLowerCase() === cleanRid.toLowerCase()) {
            return `/recruitment/${cleanRid}`;
        }
        if (slug.toLowerCase().endsWith(`/${cleanRid.toLowerCase()}`)) {
            return `/${slug}`;
        }
        return `/${slug}/${cleanRid}`;
    }

    return rawGen || `/${slug}`;
};

const isSafeLinkUrl = (url: string): boolean => {
    const trimmed = url.trim();
    if (!trimmed) return false;
    // Block dangerous protocols
    if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return false;
    // Allow http(s) URLs or relative app paths without leading //
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (/^\/(?!\/)/.test(trimmed)) return true;
    if (/^[a-zA-Z0-9][a-zA-Z0-9._\-/?=&%#]*$/.test(trimmed)) return true;
    return false;
};

const detectMagicMime = (buffer: Buffer, ext: string): string | null => {
    if (ext === "pdf") {
        if (buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-") {
            return "application/pdf";
        }
        return null;
    }
    if (ext === "jpg" || ext === "jpeg") {
        if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
            return "image/jpeg";
        }
        return null;
    }
    if (ext === "png") {
        if (
            buffer.length >= 8 &&
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47 &&
            buffer[4] === 0x0d &&
            buffer[5] === 0x0a &&
            buffer[6] === 0x1a &&
            buffer[7] === 0x0a
        ) {
            return "image/png";
        }
        return null;
    }
    return null;
};

const saveDashboardLinkFile = (
    officeId: number,
    recId: number,
    sl: number,
    fileName: string,
    fileData: string
): string => {
    const ext = path.extname(fileName || "").replace(".", "").toLowerCase();
    if (!ALLOWED_LINK_EXTENSIONS.has(ext)) {
        const err: any = new Error("Invalid file type. Allowed types: jpg, png, jpeg, pdf.");
        err.statusCode = 400;
        throw err;
    }

    const base64Payload = fileData.includes(",") ? fileData.split(",")[1] : fileData;
    const buffer = Buffer.from(base64Payload, "base64");

    if (buffer.length < MIN_FILE_SIZE_BYTES) {
        const err: any = new Error("Uploaded file is too small or empty (minimum 50 bytes).");
        err.statusCode = 400;
        throw err;
    }
    if (buffer.length > MAX_FILE_SIZE_BYTES) {
        const err: any = new Error("Uploaded file exceeds the maximum allowed size of 5000 KB (~5 MB).");
        err.statusCode = 400;
        throw err;
    }
    if (!detectMagicMime(buffer, ext)) {
        const err: any = new Error("Uploaded file content does not match its declared file extension.");
        err.statusCode = 400;
        throw err;
    }

    const officeFilesDir = path.resolve(UPLOADS_ROOT, String(officeId), "files");
    if (!officeFilesDir.startsWith(UPLOADS_ROOT + path.sep)) {
        const err: any = new Error("Invalid storage path.");
        err.statusCode = 400;
        throw err;
    }
    fs.mkdirSync(officeFilesDir, { recursive: true });

    const storedFileName = `file_${recId}_${sl}.${ext}`;
    const targetPath = path.join(officeFilesDir, storedFileName);
    fs.writeFileSync(targetPath, buffer);

    return `${officeId}/files/${storedFileName}`;
};

const removeDashboardLinkFileIfOwned = (officeId: number, relPath?: string | null) => {
    if (!relPath) return;
    try {
        const officeRoot = path.resolve(UPLOADS_ROOT, String(officeId));
        const resolved = path.resolve(UPLOADS_ROOT, relPath);
        if (resolved.startsWith(officeRoot + path.sep) && fs.existsSync(resolved)) {
            fs.unlinkSync(resolved);
        }
    } catch {
        // Ignore cleanup errors
    }
};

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
                publicUrlGenerated = buildUniqueRecruitmentPath(rid, null, data.public_url_userdefined);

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
                    publicUrlGenerated = buildUniqueRecruitmentPath(
                        rid,
                        existing[0].public_url_generated,
                        data.public_url_userdefined
                    );
                }

                await queryRunner.query(
                    `UPDATE office_recruitments SET
                        rec_number = ?,
                        rec_date = ?,
                        rec_details = ?,
                        public_url_generated = ?,
                        public_url_userdefined = ?,
                        start_date = ?,
                        end_date = ?,
                        current_step = GREATEST(COALESCE(current_step, 1), 2)
                     WHERE office_id = ? AND rec_id = ?`,
                    [
                        data.rec_number,
                        formattedRecDate,
                        data.rec_details,
                        publicUrlGenerated,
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

                    // Note: Do NOT copy dropdown_master into dropdown_maping here.
                    // dropdown_master serves as live global defaults everywhere, while
                    // dropdown_maping stores ONLY office/post-specific overrides edited in Step 2.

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
            public_url_generated: buildUniqueRecruitmentPath(row.rid, row.public_url_generated, row.public_url_userdefined),
            public_url_userdefined: row.public_url_userdefined,
            url: buildUniqueRecruitmentPath(row.rid, row.public_url_generated, row.public_url_userdefined),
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
                try {
                    await AppDataSource.query(
                        `UPDATE instruction_page SET ack_page = NULL WHERE rec_id = ? AND post_code = ?`,
                        [recId, postCode]
                    );
                } catch { /* ignore */ }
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
                try {
                    await AppDataSource.query(
                        `UPDATE instruction_page SET ack_page = NULL WHERE rec_id = ? AND post_code = ?`,
                        [recId, postCode]
                    );
                } catch { /* ignore */ }
            }

            return { success: true, message: "Document upload mappings updated successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Helper to ensure step5_configured_posts column exists in office_recruitments
     */
    ensureStep5ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step5_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step5_configured_posts JSON NULL");
            }
        } catch (e: any) {
            console.warn("Could not check/add step5_configured_posts column:", e.message);
        }
    },

    /**
     * Get list of post_codes configured for Step 5
     */
    getConfiguredPostsStep5: async (recId: number) => {
        await RecruitmentService.ensureStep5ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step5_configured_posts FROM office_recruitments WHERE rec_id = ?`,
            [recId]
        );
        let configuredPostCodes: number[] = [];
        if (rows && rows.length > 0 && rows[0].step5_configured_posts) {
            try {
                const parsed = typeof rows[0].step5_configured_posts === 'string' 
                    ? JSON.parse(rows[0].step5_configured_posts) 
                    : rows[0].step5_configured_posts;
                if (Array.isArray(parsed)) {
                    configuredPostCodes = parsed.map(Number);
                }
            } catch { /* fallback empty */ }
        }
        return { configuredPostCodes };
    },

    /**
     * Mark a post_code as configured for Step 5
     */
    markPostAsConfiguredStep5: async (officeId: number, recId: number, postCode: number) => {
        await RecruitmentService.ensureStep5ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step5_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step5_configured_posts) {
            try {
                const parsed = typeof rows[0].step5_configured_posts === 'string'
                    ? JSON.parse(rows[0].step5_configured_posts)
                    : rows[0].step5_configured_posts;
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step5_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get post experience mapping for all posts or a specific post_code (Step 5)
     * Matches query: SELECT * FROM post_experience WHERE office_id = ? AND rec_id = ? AND post_code = ?
     */
    getPostExperience: async (officeId: number, recId: number, postCode?: number) => {
        let query = `
            SELECT 
                office_id,
                rec_id,
                post_code,
                CASE WHEN experience = 1 OR experience = true THEN 1 ELSE 0 END AS experience,
                CASE WHEN mandetory = 1 OR mandetory = true THEN 1 ELSE 0 END AS mandetory
            FROM post_experience
            WHERE office_id = ? AND rec_id = ?
        `;
        const params: any[] = [officeId, recId];

        if (postCode && postCode > 0) {
            query += ` AND post_code = ?`;
            params.push(postCode);
        }

        const rows = await AppDataSource.query(query, params);

        return {
            success: true,
            data: rows.map((r: any) => ({
                office_id: Number(r.office_id),
                rec_id: Number(r.rec_id),
                post_code: Number(r.post_code),
                experience: Number(r.experience) === 1,
                mandetory: Number(r.mandetory) === 1
            }))
        };
    },

    /**
     * Save post experience mapping for all posts or a specific post_code (Step 5)
     */
    updatePostExperience: async (
        officeId: number,
        recId: number,
        postsData: Array<{
            post_code: number | string;
            experience?: boolean | number;
            mandetory?: boolean | number;
        }>
    ) => {
        const configuredList: number[] = [];

        for (const item of postsData) {
            const pCode = Number(item.post_code);
            if (isNaN(pCode) || pCode <= 0) continue;

            const expFlag = item.experience ? 1 : 0;
            const mandFlag = item.mandetory ? 1 : 0;

            const existing = await AppDataSource.query(
                `SELECT office_id FROM post_experience WHERE office_id = ? AND rec_id = ? AND post_code = ?`,
                [officeId, recId, pCode]
            );

            if (existing && existing.length > 0) {
                await AppDataSource.query(
                    `UPDATE post_experience SET experience = ?, mandetory = ? WHERE office_id = ? AND rec_id = ? AND post_code = ?`,
                    [expFlag, mandFlag, officeId, recId, pCode]
                );
            } else {
                await AppDataSource.query(
                    `INSERT INTO post_experience (office_id, rec_id, post_code, experience, mandetory) VALUES (?, ?, ?, ?, ?)`,
                    [officeId, recId, pCode, expFlag, mandFlag]
                );
            }

            configuredList.push(pCode);
        }

        // Update configured posts in office_recruitments
        await RecruitmentService.ensureStep5ConfiguredPostsColumn();
        await AppDataSource.query(
            `UPDATE office_recruitments SET step5_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(configuredList), officeId, recId]
        );

        return { success: true, message: "Experience configuration saved for all posts." };
    },

    /**
     * Finalize Step 5 (advance current_step to 6)
     */
    finalizeStep5: async (recId: number) => {
        await AppDataSource.query(
            `UPDATE office_recruitments 
             SET current_step = GREATEST(COALESCE(current_step, 1), 6) 
             WHERE rec_id = ?`,
            [recId]
        );
        return { success: true, message: "Step 5 finalized successfully." };
    },

    /**
     * Helper to ensure step6_configured_posts column exists in office_recruitments
     */
    ensureStep6ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step6_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step6_configured_posts JSON NULL");
            }
        } catch (e: any) {
            console.warn("Could not check/add step6_configured_posts column:", e.message);
        }
    },

    /**
     * Get list of post_codes configured for Step 6
     */
    getConfiguredPostsStep6: async (recId: number) => {
        await RecruitmentService.ensureStep6ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step6_configured_posts FROM office_recruitments WHERE rec_id = ?`,
            [recId]
        );
        let configuredPostCodes: number[] = [];
        if (rows && rows.length > 0 && rows[0].step6_configured_posts) {
            try {
                const parsed = typeof rows[0].step6_configured_posts === 'string' 
                    ? JSON.parse(rows[0].step6_configured_posts) 
                    : rows[0].step6_configured_posts;
                if (Array.isArray(parsed)) {
                    configuredPostCodes = parsed.map(Number);
                }
            } catch { /* fallback empty */ }
        }
        return { configuredPostCodes };
    },

    /**
     * Mark a post_code as configured for Step 6
     */
    markPostAsConfiguredStep6: async (officeId: number, recId: number, postCode: number) => {
        await RecruitmentService.ensureStep6ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step6_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step6_configured_posts) {
            try {
                const parsed = typeof rows[0].step6_configured_posts === 'string'
                    ? JSON.parse(rows[0].step6_configured_posts)
                    : rows[0].step6_configured_posts;
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step6_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get reservation age relaxation & fee criteria for a post_code (Step 6)
     * Queries: RIGHT JOIN rcategory ON post_category_age.category = rcategory.category
     */
    getPostCategoryAge: async (officeId: number, postCode: number) => {
        // Default standard reservation categories
        const defaultCategories = [
            { category: 'UR / General', age_min: 18, age_max: 38, fee: 500, enabled: true },
            { category: 'OBC (Non-Creamy)', age_min: 18, age_max: 41, fee: 500, enabled: true },
            { category: 'SC', age_min: 18, age_max: 43, fee: 250, enabled: true },
            { category: 'ST', age_min: 18, age_max: 43, fee: 250, enabled: true },
            { category: 'EWS', age_min: 18, age_max: 38, fee: 500, enabled: true },
            { category: 'PWD (Divyangjan)', age_min: 18, age_max: 48, fee: 0, enabled: true },
            { category: 'Ex-Serviceman', age_min: 18, age_max: 45, fee: 0, enabled: true },
        ];

        // 1. Fetch master categories list from rcategory (if exists) or fallback to defaultCategories
        let masterList: Array<{ pc_id: number; category: string; age_min: number; age_max: number; fee: number }> = [];
        try {
            const rcRows = await AppDataSource.query(
                `SELECT DISTINCT id as pc_id, category, COALESCE(age_min, 18) as age_min, COALESCE(age_max, 38) as age_max FROM rcategory ORDER BY id ASC`
            );
            if (rcRows && rcRows.length > 0) {
                masterList = rcRows.map((r: any, idx: number) => ({
                    pc_id: Number(r.pc_id || idx + 1),
                    category: String(r.category),
                    age_min: Number(r.age_min || 18),
                    age_max: Number(r.age_max || 38),
                    fee: String(r.category).toLowerCase().includes('pwd') || String(r.category).toLowerCase().includes('ex-serv') ? 0 : 500
                }));
            }
        } catch { /* ignore */ }

        if (masterList.length === 0) {
            masterList = defaultCategories.map((c, i) => ({
                pc_id: i + 1,
                category: c.category,
                age_min: c.age_min,
                age_max: c.age_max,
                fee: c.fee
            }));
        }

        // 2. Fetch saved rules for this post_code and office_id from post_category_age
        let savedRows: any[] = [];
        try {
            savedRows = await AppDataSource.query(
                `SELECT pc_id, category, age_min, age_max, fee FROM post_category_age WHERE office_id = ? AND (post_code = ? OR post_code = ?)`,
                [officeId, String(postCode), postCode]
            );
        } catch { /* ignore */ }

        // 3. Determine if this post has been saved/configured in post_category_age before
        const isPostConfigured = savedRows && savedRows.length > 0;

        // If configured before: categories present in savedRows are enabled=true, others missing are enabled=false (unchecked)!
        // If not configured before: all master categories default to enabled=true.
        const savedMap = new Map<string, any>();
        if (savedRows) {
            savedRows.forEach((r: any) => {
                if (r.category) {
                    savedMap.set(r.category.trim().toLowerCase(), r);
                }
            });
        }

        const resultCategories = masterList.map((m) => {
            const key = m.category.trim().toLowerCase();
            const savedItem = savedMap.get(key);

            if (isPostConfigured) {
                if (savedItem) {
                    return {
                        pc_id: Number(savedItem.pc_id || m.pc_id),
                        office_id: Number(officeId),
                        post_code: Number(postCode),
                        category: m.category,
                        age_min: Number(savedItem.age_min !== undefined && savedItem.age_min !== null ? savedItem.age_min : m.age_min),
                        age_max: Number(savedItem.age_max !== undefined && savedItem.age_max !== null ? savedItem.age_max : m.age_max),
                        fee: Number(savedItem.fee !== undefined && savedItem.fee !== null ? savedItem.fee : m.fee),
                        enabled: true
                    };
                } else {
                    return {
                        pc_id: m.pc_id,
                        office_id: Number(officeId),
                        post_code: Number(postCode),
                        category: m.category,
                        age_min: m.age_min,
                        age_max: m.age_max,
                        fee: m.fee,
                        enabled: false // UNCHECKED in backend!
                    };
                }
            } else {
                return {
                    pc_id: m.pc_id,
                    office_id: Number(officeId),
                    post_code: Number(postCode),
                    category: m.category,
                    age_min: m.age_min,
                    age_max: m.age_max,
                    fee: m.fee,
                    enabled: true
                };
            }
        });

        return {
            success: true,
            data: resultCategories
        };
    },

    /**
     * Save post category age relaxation & fee criteria for a specific post_code (Step 6)
     */
    updatePostCategoryAge: async (
        officeId: number,
        recId: number | undefined,
        postCode: number,
        categories: Array<{
            category: string;
            pc_id?: number | string;
            age_min?: number | string;
            age_max?: number | string;
            fee?: number | string;
            enabled?: boolean | number;
        }>
    ) => {
        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            // Delete existing category age entries for this post_code and office_id
            await queryRunner.query(
                `DELETE FROM post_category_age WHERE office_id = ? AND post_code = ?`,
                [officeId, postCode]
            );

            // Insert enabled category age rules into post_category_age
            let currentPcId = 1;
            for (const item of categories) {
                const isEnabled = item.enabled !== undefined ? Boolean(item.enabled) : true;
                if (isEnabled) {
                    const catName = item.category;
                    const pcId = item.pc_id ? Number(item.pc_id) : currentPcId;
                    const ageMin = item.age_min ? Number(item.age_min) : 18;
                    const ageMax = item.age_max ? Number(item.age_max) : 38;
                    const feeVal = item.fee !== undefined ? Number(item.fee) : 0;

                    await queryRunner.query(
                        `INSERT INTO post_category_age (office_id, pc_id, post_code, category, age_min, age_max, fee)
                         VALUES (?, ?, ?, ?, ?, ?, ?)`,
                        [officeId, pcId, String(postCode), catName, ageMin, ageMax, feeVal]
                    );
                    currentPcId++;
                }
            }

            await queryRunner.commitTransaction();

            if (recId) {
                await RecruitmentService.markPostAsConfiguredStep6(officeId, recId, postCode);
            }

            return { success: true, message: "Age reservation & category fee criteria updated successfully." };
        } catch (error: any) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Finalize Step 6 (advance current_step to 7)
     */
    finalizeStep6: async (recId: number) => {
        await AppDataSource.query(
            `UPDATE office_recruitments 
             SET current_step = GREATEST(COALESCE(current_step, 1), 7) 
             WHERE rec_id = ?`,
            [recId]
        );
        return { success: true, message: "Step 6 finalized successfully." };
    },

    /**
     * Helper to ensure step7_configured_posts column exists in office_recruitments
     */
    ensureStep7ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step7_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step7_configured_posts JSON NULL");
            }
        } catch (e: any) {
            console.warn("Could not check/add step7_configured_posts column:", e.message);
        }
    },

    /**
     * Get list of post_codes configured for Step 7
     */
    getConfiguredPostsStep7: async (recId: number) => {
        await RecruitmentService.ensureStep7ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step7_configured_posts FROM office_recruitments WHERE rec_id = ?`,
            [recId]
        );
        let configuredPostCodes: number[] = [];
        if (rows && rows.length > 0 && rows[0].step7_configured_posts) {
            try {
                const parsed = typeof rows[0].step7_configured_posts === 'string' 
                    ? JSON.parse(rows[0].step7_configured_posts) 
                    : rows[0].step7_configured_posts;
                if (Array.isArray(parsed)) {
                    configuredPostCodes = parsed.map(Number);
                }
            } catch { /* fallback empty */ }
        }
        return { configuredPostCodes };
    },

    /**
     * Mark a post_code as configured for Step 7
     */
    markPostAsConfiguredStep7: async (officeId: number, recId: number, postCode: number) => {
        await RecruitmentService.ensureStep7ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step7_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step7_configured_posts) {
            try {
                const parsed = typeof rows[0].step7_configured_posts === 'string'
                    ? JSON.parse(rows[0].step7_configured_posts)
                    : rows[0].step7_configured_posts;
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step7_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get age cut-off date for a post_code (Step 7)
     * Matches query: SELECT * FROM age_cutoffdate WHERE office_id = ? AND post_code = ?
     */
    getAgeCutoffDate: async (officeId: number, postCode: number) => {
        const query = `
            SELECT 
                office_id,
                post_code,
                id,
                cdate
            FROM age_cutoffdate
            WHERE office_id = ? AND post_code = ?
            ORDER BY id ASC
        `;

        const rows = await AppDataSource.query(query, [officeId, postCode]);

        const formatDate = (d: any) => {
            if (!d) return '';
            if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) {
                return d.slice(0, 10);
            }
            const dateObj = new Date(d);
            return isNaN(dateObj.getTime()) ? '' : dateObj.toISOString().split('T')[0];
        };

        if (rows && rows.length > 0) {
            const r = rows[0];
            return {
                success: true,
                data: {
                    office_id: Number(r.office_id),
                    post_code: Number(r.post_code),
                    id: Number(r.id || 1),
                    cdate: formatDate(r.cdate),
                    enabled: Boolean(r.cdate)
                }
            };
        }

        return {
            success: true,
            data: {
                office_id: Number(officeId),
                post_code: Number(postCode),
                id: 1,
                cdate: '',
                enabled: false
            }
        };
    },

    /**
     * Save age cut-off date for a specific post_code (Step 7)
     */
    updateAgeCutoffDate: async (
        officeId: number,
        recId: number | undefined,
        postCode: number,
        cdate: string,
        enabled: boolean | number = true
    ) => {
        const isEnabled = Boolean(enabled);
        const formattedDate = cdate ? cdate.slice(0, 10) : null;

        const existing = await AppDataSource.query(
            `SELECT office_id FROM age_cutoffdate WHERE office_id = ? AND post_code = ?`,
            [officeId, postCode]
        );

        if (isEnabled && formattedDate) {
            if (existing && existing.length > 0) {
                await AppDataSource.query(
                    `UPDATE age_cutoffdate SET cdate = ? WHERE office_id = ? AND post_code = ?`,
                    [formattedDate, officeId, postCode]
                );
            } else {
                await AppDataSource.query(
                    `INSERT INTO age_cutoffdate (office_id, post_code, id, cdate) VALUES (?, ?, ?, ?)`,
                    [officeId, postCode, 1, formattedDate]
                );
            }
        } else {
            await AppDataSource.query(
                `DELETE FROM age_cutoffdate WHERE office_id = ? AND post_code = ?`,
                [officeId, postCode]
            );
        }

        if (recId) {
            await RecruitmentService.markPostAsConfiguredStep7(officeId, recId, postCode);
        }

        return { success: true, message: "Age cut-off date configuration updated successfully." };
    },

    /**
     * Finalize Step 7 (advance current_step to 8)
     */
    finalizeStep7: async (recId: number) => {
        await AppDataSource.query(
            `UPDATE office_recruitments 
             SET current_step = GREATEST(COALESCE(current_step, 1), 8) 
             WHERE rec_id = ?`,
            [recId]
        );
        return { success: true, message: "Step 7 finalized successfully." };
    },

    /**
     * Helper to ensure step8_configured_posts column exists in office_recruitments
     */
    ensureStep8ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step8_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step8_configured_posts JSON NULL");
            }
        } catch (e: any) {
            console.warn("Could not check/add step8_configured_posts column:", e.message);
        }
    },

    /**
     * Get list of post_codes configured for Step 8
     */
    getConfiguredPostsStep8: async (recId: number) => {
        await RecruitmentService.ensureStep8ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step8_configured_posts FROM office_recruitments WHERE rec_id = ?`,
            [recId]
        );
        let configuredPostCodes: number[] = [];
        if (rows && rows.length > 0 && rows[0].step8_configured_posts) {
            try {
                const parsed = typeof rows[0].step8_configured_posts === 'string' 
                    ? JSON.parse(rows[0].step8_configured_posts) 
                    : rows[0].step8_configured_posts;
                if (Array.isArray(parsed)) {
                    configuredPostCodes = parsed.map(Number);
                }
            } catch { /* fallback empty */ }
        }
        return { configuredPostCodes };
    },

    /**
     * Mark a post_code as configured for Step 8
     */
    markPostAsConfiguredStep8: async (officeId: number, recId: number, postCode: number) => {
        await RecruitmentService.ensureStep8ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step8_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step8_configured_posts) {
            try {
                const parsed = typeof rows[0].step8_configured_posts === 'string'
                    ? JSON.parse(rows[0].step8_configured_posts)
                    : rows[0].step8_configured_posts;
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step8_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get Instruction Page template and aggregated parameters for live notice preview (Step 8)
     */
    getInstructionPage: async (officeId: number, recId: number, postCode?: number) => {
        // 1. Fetch dates & recruitment details from office_recruitments
        let advNo = '';
        let recNumber = '';
        let recTitle = '';
        let recDateStr = '';
        let fromDateStr = '';
        let toDateStr = '';
        let actualOfficeId = officeId;

        const formatDate = (d: any) => {
            if (!d) return '';
            if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
            const dateObj = new Date(d);
            return isNaN(dateObj.getTime()) ? '' : dateObj.toISOString().split('T')[0];
        };

        try {
            const recRows = await AppDataSource.query(
                `SELECT rec_id, office_id, rec_number, rec_details, rec_date, start_date, end_date FROM office_recruitments WHERE rec_id = ?`,
                [recId]
            );
            if (recRows && recRows.length > 0) {
                if (recRows[0].office_id) actualOfficeId = Number(recRows[0].office_id);
                recNumber = recRows[0].rec_number || '';
                advNo = recNumber;
                recTitle = recRows[0].rec_details || '';
                recDateStr = formatDate(recRows[0].rec_date);
                fromDateStr = formatDate(recRows[0].start_date);
                toDateStr = formatDate(recRows[0].end_date);
            }
        } catch { /* ignore */ }

        // 2. Fetch office name, code, address, district, state from office_master
        let officeName = '';
        let officeCode = '';
        let officeAddress = '';
        let stateCode = '';
        let district = '';
        let stateName = '';
        let department = '';

        try {
            const officeRows = await AppDataSource.query(
                `SELECT office_id, office_name, office_code, office_address, state_code, district FROM office_master WHERE office_id = ?`,
                [actualOfficeId]
            );
            if (officeRows && officeRows.length > 0) {
                officeName = officeRows[0].office_name || '';
                officeCode = officeRows[0].office_code || '';
                officeAddress = officeRows[0].office_address || '';
                stateCode = officeRows[0].state_code || '';
                district = officeRows[0].district || '';
            }
        } catch { /* ignore */ }

        // Fetch state name from state_master
        if (stateCode) {
            try {
                const stRows = await AppDataSource.query(
                    `SELECT st_name FROM state_master WHERE st_code = ? LIMIT 1`,
                    [stateCode]
                );
                if (stRows && stRows.length > 0) {
                    stateName = stRows[0].st_name || '';
                }
            } catch { /* ignore */ }
        }
        if (!stateName) stateName = stateCode || 'India';

        // Fetch department from recruiter_registration or derive from officeName
        try {
            const regRows = await AppDataSource.query(
                `SELECT rname, pdept FROM recruiter_registration WHERE office_id = ? LIMIT 1`,
                [actualOfficeId]
            );
            if (regRows && regRows.length > 0) {
                department = regRows[0].rname || regRows[0].pdept || '';
            }
        } catch { /* ignore */ }

        if (!department) {
            if (officeName) {
                department = officeName.toLowerCase().includes('department')
                    ? officeName
                    : `Department of ${officeName.replace(/Office\b/gi, '').trim() || officeName}`;
            } else {
                department = 'Department of Personnel & Administrative Reforms';
            }
        }

        // 3. Fetch ALL posts for this recruitment
        let posts: any[] = [];
        let totalVacanciesAll = 0;

        try {
            const postRows = await AppDataSource.query(
                `SELECT post_code, post_name, total_vacancy, pay_band, office_id FROM post WHERE rec_id = ? AND office_id = ? ORDER BY post_code ASC`,
                [recId, actualOfficeId]
            );

            const allPosts = (postRows && postRows.length > 0)
                ? postRows
                : (await AppDataSource.query(`SELECT post_code, post_name, total_vacancy, pay_band, office_id FROM post WHERE rec_id = ? ORDER BY post_code ASC`, [recId]));

            for (const p of allPosts) {
                const pCode = Number(p.post_code);
                const postOfficeId = Number(p.office_id) || actualOfficeId;
                const pVac = Number(p.total_vacancy) || 0;
                totalVacanciesAll += pVac;

                // Qualifications: ONLY qualifications enabled/selected for this specific post
                let pQuals: any[] = [];
                try {
                    const qRes = await RecruitmentService.getPostQualifications(postOfficeId, pCode);
                    if (qRes?.data) {
                        pQuals = qRes.data
                            .filter((q: any) => q.enabled)
                            .map((q: any) => ({
                                q_name: q.q_name,
                                q_displayname: q.q_displayname,
                                fieldlabel: q.q_displayname || q.q_name,
                                mendatory: Boolean(q.mendatory),
                                enabled: true
                            }));
                    }
                } catch { /* ignore */ }

                // Documents: ONLY documents enabled/selected for this specific post
                let pDocs: any[] = [];
                try {
                    const dRes = await RecruitmentService.getPostDocs(postOfficeId, pCode);
                    if (dRes?.data) {
                        pDocs = dRes.data
                            .filter((d: any) => d.enabled)
                            .map((d: any) => ({
                                docname: d.docname,
                                doc_display: d.doc_display,
                                doc_size: d.doc_size,
                                mendatory: Boolean(d.mendatory),
                                enabled: true
                            }));
                    }
                } catch { /* ignore */ }

                // Experience: for this specific post
                let pExp: any = null;
                try {
                    const eRes = await RecruitmentService.getPostExperience(postOfficeId, recId, pCode);
                    if (eRes?.data && eRes.data.length > 0) pExp = eRes.data[0];
                } catch { /* ignore */ }

                // Age & Fee
                let pAge: any[] = [];
                try {
                    const aRes = await RecruitmentService.getPostCategoryAge(postOfficeId, pCode);
                    if (aRes?.data) {
                        const enabled = aRes.data.filter((c: any) => c.enabled);
                        pAge = enabled.length > 0 ? enabled : aRes.data;
                    }
                } catch { /* ignore */ }

                // Cutoff date
                let pCutoff = '';
                try {
                    const cutRes = await RecruitmentService.getAgeCutoffDate(postOfficeId, pCode);
                    if (cutRes?.data?.cdate) pCutoff = cutRes.data.cdate;
                } catch { /* ignore */ }

                // Form fields: ONLY fields enabled for this specific post
                let pFields: string[] = [];
                try {
                    const fRows = await AppDataSource.query(
                        `SELECT COALESCE(fieldlabel, fieldname) AS flabel FROM postfieldmaping WHERE office_id = ? AND postcode = ? AND enabled = 1 ORDER BY field_order ASC, sec_id ASC`,
                        [postOfficeId, pCode]
                    );
                    if (fRows) pFields = fRows.map((r: any) => r.flabel).filter(Boolean);
                } catch { /* ignore */ }

                posts.push({
                    post_code: pCode,
                    post_name: p.post_name,
                    total_vacancy: p.total_vacancy ? String(p.total_vacancy) : '0',
                    pay_band: p.pay_band || 'Standard Govt Pay Scale',
                    qualifications: pQuals,
                    documents: pDocs,
                    experience: pExp,
                    age_categories: pAge,
                    cutoff_date: pCutoff,
                    form_fields: pFields
                });
            }
        } catch { /* ignore */ }

        // 4. Query instruction_page for existing custom instruction
        let rawInstruction = '';
        try {
            const ipageRows = await AppDataSource.query(
                `SELECT instruction FROM instruction_page WHERE rec_id = ? ORDER BY (CASE WHEN post_code = 0 THEN 0 ELSE 1 END), ipage_id DESC LIMIT 1`,
                [recId]
            );
            if (ipageRows && ipageRows.length > 0 && ipageRows[0].instruction) {
                rawInstruction = ipageRows[0].instruction;
            }
        } catch { /* ignore */ }

        let cleanCustomInstruction = rawInstruction
            .replace(/<<\$doc_list>>|&lt;&lt;\$doc_list&gt;&gt;/gi, '')
            .replace(/<<\$age_details>>|&lt;&lt;\$age_details&gt;&gt;/gi, '')
            .replace(/<<\$from_date>>|&lt;&lt;\$from_date&gt;&gt;/gi, '')
            .replace(/<<\$to_date>>|&lt;&lt;\$to_date&gt;&gt;/gi, '')
            .trim();

        const primaryPost = posts[0] || {};

        return {
            success: true,
            data: {
                office_id: Number(actualOfficeId),
                rec_id: Number(recId),
                post_code: postCode ? Number(postCode) : 0,
                adv_no: advNo,
                rec_number: recNumber,
                rec_title: recTitle,
                rec_date: recDateStr,
                from_date: fromDateStr,
                to_date: toDateStr,
                office_name: officeName,
                office_code: officeCode,
                office_address: officeAddress,
                state_code: stateCode,
                state_name: stateName,
                district: district,
                department: department,
                posts: posts,
                total_vacancies: totalVacanciesAll,
                // Primary post fields for fallback
                post_name: primaryPost.post_name || 'Posts',
                total_vacancy: String(totalVacanciesAll),
                pay_band: primaryPost.pay_band || 'Standard Govt Pay Scale',
                cutoff_date: primaryPost.cutoff_date || '',
                qualifications: primaryPost.qualifications || [],
                documents: primaryPost.documents || [],
                experience: primaryPost.experience || null,
                age_categories: primaryPost.age_categories || [],
                form_fields: primaryPost.form_fields || [],
                custom_instruction: cleanCustomInstruction,
                raw_instruction: cleanCustomInstruction,
                rendered_instruction: cleanCustomInstruction,
                doc_list_html: '',
                age_details_html: ''
            }
        };
    },

    /**
     * Save instruction page text for a recruitment / post_code (Step 8)
     */
    updateInstructionPage: async (
        officeId: number,
        recId: number,
        postCode: number = 0,
        instruction: string
    ) => {
        const targetPCode = Number(postCode) || 0;
        const existing = await AppDataSource.query(
            `SELECT ipage_id FROM instruction_page WHERE rec_id = ? AND post_code = ?`,
            [recId, targetPCode]
        );

        if (existing && existing.length > 0) {
            await AppDataSource.query(
                `UPDATE instruction_page SET instruction = ?, office_id = ? WHERE rec_id = ? AND post_code = ?`,
                [instruction, officeId, recId, targetPCode]
            );
        } else {
            const maxIpage = await AppDataSource.query(
                `SELECT COALESCE(MAX(ipage_id), 0) AS max_ipage_id FROM instruction_page WHERE rec_id = ? AND post_code = ?`,
                [recId, targetPCode]
            );
            const ipageId = Number(maxIpage[0]?.max_ipage_id || 0) + 1;

            await AppDataSource.query(
                `INSERT INTO instruction_page (office_id, rec_id, post_code, ipage_id, instruction) VALUES (?, ?, ?, ?, ?)`,
                [officeId, recId, targetPCode, ipageId, instruction]
            );
        }

        // Also update all mapped posts for this recruitment in instruction_page and mark step8 configured
        try {
            const postRows = await AppDataSource.query(
                `SELECT post_code FROM post WHERE rec_id = ?`,
                [recId]
            );
            if (postRows && postRows.length > 0) {
                const allPCodes: number[] = postRows.map((r: any) => Number(r.post_code)).filter(Boolean);
                for (const p of allPCodes) {
                    await AppDataSource.query(
                        `UPDATE instruction_page SET instruction = ?, office_id = ? WHERE rec_id = ? AND post_code = ?`,
                        [instruction, officeId, recId, p]
                    );
                }
                await AppDataSource.query(
                    `UPDATE office_recruitments SET step8_configured_posts = ? WHERE rec_id = ?`,
                    [JSON.stringify(allPCodes), recId]
                );
            }
        } catch { /* ignore */ }

        return { success: true, message: "Instruction page updated successfully." };
    },

    /**
     * Finalize Step 8 (advance current_step to 9)
     */
    finalizeStep8: async (recId: number) => {
        await AppDataSource.query(
            `UPDATE office_recruitments 
             SET current_step = GREATEST(COALESCE(current_step, 1), 9) 
             WHERE rec_id = ?`,
            [recId]
        );
        return { success: true, message: "Step 8 finalized successfully." };
    },

    /**
     * Helper to ensure step9_configured_posts column exists in office_recruitments
     */
    ensureStep9ConfiguredPostsColumn: async () => {
        try {
            const cols = await AppDataSource.query("SHOW COLUMNS FROM office_recruitments LIKE 'step9_configured_posts'");
            if (!cols || cols.length === 0) {
                await AppDataSource.query("ALTER TABLE office_recruitments ADD COLUMN step9_configured_posts JSON NULL");
            }
        } catch (e: any) {
            console.warn("Could not check/add step9_configured_posts column:", e.message);
        }
    },

    /**
     * Get list of post_codes configured for Step 9 (Acknowledgement)
     */
    getConfiguredPostsStep9: async (recId: number) => {
        await RecruitmentService.ensureStep9ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step9_configured_posts FROM office_recruitments WHERE rec_id = ?`,
            [recId]
        );
        let configuredPostCodes: number[] = [];
        if (rows && rows.length > 0 && rows[0].step9_configured_posts) {
            try {
                const parsed = typeof rows[0].step9_configured_posts === 'string' 
                    ? JSON.parse(rows[0].step9_configured_posts) 
                    : rows[0].step9_configured_posts;
                if (Array.isArray(parsed)) {
                    configuredPostCodes = parsed.map(Number);
                }
            } catch { /* fallback empty */ }
        }

        // Also check if instruction_page has ack_page configured for any posts
        if (configuredPostCodes.length === 0) {
            try {
                const ackRows = await AppDataSource.query(
                    `SELECT post_code FROM instruction_page WHERE rec_id = ? AND ack_page IS NOT NULL AND TRIM(ack_page) != ''`,
                    [recId]
                );
                if (ackRows && ackRows.length > 0) {
                    configuredPostCodes = ackRows.map((r: any) => Number(r.post_code)).filter(Boolean);
                }
            } catch { /* ignore */ }
        }

        return { configuredPostCodes };
    },

    /**
     * Mark a post_code as configured for Step 9
     */
    markPostAsConfiguredStep9: async (officeId: number, recId: number, postCode: number) => {
        await RecruitmentService.ensureStep9ConfiguredPostsColumn();
        const rows = await AppDataSource.query(
            `SELECT step9_configured_posts FROM office_recruitments WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        let current: number[] = [];
        if (rows && rows.length > 0 && rows[0].step9_configured_posts) {
            try {
                const parsed = typeof rows[0].step9_configured_posts === 'string'
                    ? JSON.parse(rows[0].step9_configured_posts)
                    : rows[0].step9_configured_posts;
                current = Array.isArray(parsed) ? parsed.map(Number) : [];
            } catch { /* ignore */ }
        }
        if (!current.includes(postCode)) {
            current.push(postCode);
        }
        await AppDataSource.query(
            `UPDATE office_recruitments SET step9_configured_posts = ? WHERE office_id = ? AND rec_id = ?`,
            [JSON.stringify(current), officeId, recId]
        );
    },

    /**
     * Get Acknowledgement Page template & aggregated parameters for Step 9
     */
    getAcknowledgementPage: async (officeId: number, recId: number, postCode?: number) => {
        const baseResult = await RecruitmentService.getInstructionPage(officeId, recId, postCode);
        const baseData = baseResult.data;

        let customAck = '';
        const targetPCode = postCode ? Number(postCode) : 0;
        try {
            if (targetPCode > 0) {
                const ipageRows = await AppDataSource.query(
                    `SELECT ack_page FROM instruction_page WHERE rec_id = ? AND post_code = ? ORDER BY ipage_id DESC LIMIT 1`,
                    [recId, targetPCode]
                );
                if (ipageRows && ipageRows.length > 0 && ipageRows[0].ack_page) {
                    customAck = ipageRows[0].ack_page;
                }
            }
        } catch { /* ignore */ }

        const selectedPostObj = baseData.posts?.find((p: any) => p.post_code === targetPCode) || baseData.posts?.[0] || {};

        if (customAck && selectedPostObj) {
            const currentQuals = selectedPostObj.qualifications || [];
            const currentDocs = (selectedPostObj.documents || []).filter(
                (d: any) => !['photo', 'signature'].includes((d.docname || '').toLowerCase())
            );
            const qualMatches = new Set(Array.from(customAck.matchAll(/\{\{QUAL_(\d+)_STREAM\}\}/g), (m: any) => Number(m[1])));
            const docMatches = new Set(Array.from(customAck.matchAll(/\{\{DOC_(\d+)_STATUS\}\}/g), (m: any) => Number(m[1])));

            if (qualMatches.size !== currentQuals.length || docMatches.size !== currentDocs.length) {
                customAck = '';
                try {
                    await AppDataSource.query(
                        `UPDATE instruction_page SET ack_page = NULL WHERE rec_id = ? AND post_code = ?`,
                        [recId, targetPCode]
                    );
                } catch { /* ignore */ }
            }
        }

        return {
            success: true,
            data: {
                ...baseData,
                post_code: targetPCode,
                selected_post: selectedPostObj,
                custom_ack: customAck.trim(),
                ack_page: customAck.trim()
            }
        };
    },

    /**
     * Update Acknowledgement page text for a post_code (Step 9)
     */
    updateAcknowledgementPage: async (
        officeId: number,
        recId: number,
        postCode: number,
        ackPage: string
    ) => {
        const targetPCode = Number(postCode) || 0;
        const existing = await AppDataSource.query(
            `SELECT ipage_id FROM instruction_page WHERE rec_id = ? AND post_code = ?`,
            [recId, targetPCode]
        );

        if (existing && existing.length > 0) {
            await AppDataSource.query(
                `UPDATE instruction_page SET ack_page = ?, office_id = ? WHERE rec_id = ? AND post_code = ?`,
                [ackPage, officeId, recId, targetPCode]
            );
        } else {
            const maxIpage = await AppDataSource.query(
                `SELECT COALESCE(MAX(ipage_id), 0) AS max_ipage_id FROM instruction_page WHERE rec_id = ? AND post_code = ?`,
                [recId, targetPCode]
            );
            const ipageId = Number(maxIpage[0]?.max_ipage_id || 0) + 1;

            // Fetch existing base instruction for rec_id if present to keep instruction intact
            const baseInst = await AppDataSource.query(
                `SELECT instruction FROM instruction_page WHERE rec_id = ? ORDER BY ipage_id ASC LIMIT 1`,
                [recId]
            );
            const defaultInstruction = baseInst?.[0]?.instruction || '';

            await AppDataSource.query(
                `INSERT INTO instruction_page (office_id, rec_id, post_code, ipage_id, instruction, ack_page) VALUES (?, ?, ?, ?, ?, ?)`,
                [officeId, recId, targetPCode, ipageId, defaultInstruction, ackPage]
            );
        }

        await RecruitmentService.markPostAsConfiguredStep9(officeId, recId, targetPCode);

        return { success: true, message: "Acknowledgement page updated successfully." };
    },

    /**
     * Finalize Step 9 (advance current_step to 10 so Publish Statement step is unlocked)
     */
    finalizeStep9: async (recId: number) => {
        await AppDataSource.query(
            `UPDATE office_recruitments 
             SET current_step = GREATEST(COALESCE(current_step, 1), 10) 
             WHERE rec_id = ?`,
            [recId]
        );
        return { success: true, message: "Step 9 Acknowledgement finalized. Proceeding to Publish Statement." };
    },

    // ======================== STEP 10: DASHBOARD LINKS & PUBLISH ========================

    /**
     * List all dashboard links for a recruitment + publish status + public URL metadata
     * Mirrors CodeIgniter Dashboard_links::index()
     */
    getDashboardLinks: async (officeId: number, recId: number) => {
        // Ensure recruitment belongs to this office
        const recRows = await AppDataSource.query(
            `SELECT rec_id, office_id, rid, rec_number, rec_date, rec_details,
                    public_url_generated, public_url_userdefined,
                    start_date, end_date, current_step, published
             FROM office_recruitments
             WHERE office_id = ? AND rec_id = ?
             LIMIT 1`,
            [officeId, recId]
        );

        if (!recRows || recRows.length === 0) {
            const err: any = new Error("Recruitment not found for this office.");
            err.statusCode = 404;
            throw err;
        }

        const rec = recRows[0];

        // Fetch base site URL from public_url table if present (mirrors other_model::get_publicurl())
        let siteUrl = process.env.PUBLIC_URL || process.env.FRONTEND_URL || "";
        try {
            const purlRows = await AppDataSource.query(`SELECT site_url FROM public_url LIMIT 1`);
            if (purlRows && purlRows.length > 0 && purlRows[0].site_url) {
                siteUrl = String(purlRows[0].site_url);
            }
        } catch {
            // Table may not exist in all environments; keep env fallback
        }

        // Seed dashboard_links from dash_links if missing for this recruitment
        const existingCount = await AppDataSource.query(
            `SELECT COUNT(*) AS cnt FROM dashboard_links WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        if (Number(existingCount?.[0]?.cnt || 0) === 0) {
            try {
                await AppDataSource.query(
                    `INSERT INTO dashboard_links (office_id, rec_id, sl, link_enabled)
                     SELECT ? AS office_id, ? AS rec_id, sl, COALESCE(link_enabled, 1)
                     FROM dash_links`,
                    [officeId, recId]
                );
            } catch (e: any) {
                console.warn("Could not seed dashboard_links:", e.message);
            }
        }

        // Join with dash_links so normalized rows (NULL text columns) fall back to master definitions
        const rows = await AppDataSource.query(
            `SELECT
                dl.office_id,
                dl.rec_id,
                dl.sl,
                COALESCE(dl.link_name, dm.link_name, '') AS link_name,
                COALESCE(dl.link, dm.link, '') AS link,
                COALESCE(dl.link_desc, dm.link_desc, '') AS link_desc,
                COALESCE(dl.link_enabled, dm.link_enabled, 1) AS link_enabled,
                COALESCE(dl.enable_date, dm.enable_date) AS enable_date,
                COALESCE(dl.stop_date, dm.stop_date) AS stop_date,
                COALESCE(dl.link_icon, dm.link_icon, 'fa fa-bullhorn') AS link_icon,
                COALESCE(dl.is_file, 0) AS is_file
             FROM dashboard_links dl
             LEFT JOIN dash_links dm ON dl.sl = dm.sl
             WHERE dl.office_id = ?
               AND dl.rec_id = ?
               AND COALESCE(dl.link, dm.link, '') != 'home/check_admit'
             ORDER BY dl.sl ASC`,
            [officeId, recId]
        );

        const isPublished = rec.published === 1 || rec.published === true;
        const normalizedBase = siteUrl ? siteUrl.replace(/\/+$/, "") : "";

        return {
            success: true,
            data: {
                links: rows.map((r: any) => ({
                    office_id: Number(r.office_id),
                    rec_id: Number(r.rec_id),
                    sl: Number(r.sl),
                    link_name: r.link_name || "",
                    link: r.link || "",
                    link_desc: r.link_desc || "",
                    link_enabled: Number(r.link_enabled) === 1,
                    enable_date: r.enable_date || null,
                    stop_date: r.stop_date || null,
                    link_icon: r.link_icon || "fa fa-bullhorn",
                    is_file: Number(r.is_file) === 1,
                })),
                is_published: isPublished,
                public_url: normalizedBase ? `${normalizedBase}/user/preview/${rec.rid}` : "",
                site_url: normalizedBase,
                recruitment: {
                    rec_id: Number(rec.rec_id),
                    office_id: Number(rec.office_id),
                    rid: rec.rid,
                    rec_number: rec.rec_number,
                    rec_date: rec.rec_date,
                    rec_details: rec.rec_details,
                    public_url_generated: buildUniqueRecruitmentPath(
                        rec.rid,
                        rec.public_url_generated,
                        rec.public_url_userdefined
                    ),
                    public_url_userdefined: rec.public_url_userdefined || null,
                    start_date: rec.start_date || null,
                    end_date: rec.end_date || null,
                    current_step: Number(rec.current_step) || 1,
                    published: isPublished ? 1 : 0,
                },
            },
        };
    },

    /**
     * Add a new dashboard link (manual URL or uploaded document)
     * Mirrors CodeIgniter Dashboard_links::add()
     */
    createDashboardLink: async (
        officeId: number,
        payload: {
            rec_id: number;
            link_name: string;
            link_desc: string;
            link_enabled: number;
            enable_date?: string | null;
            stop_date?: string | null;
            link_icon: string;
            link_type?: "url" | "file";
            manual_link?: string | null;
            file_name?: string | null;
            file_data?: string | null;
        }
    ) => {
        const recId = Number(payload.rec_id);

        // Verify recruitment ownership
        const recRows = await AppDataSource.query(
            `SELECT rec_id FROM office_recruitments WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [officeId, recId]
        );
        if (!recRows || recRows.length === 0) {
            const err: any = new Error("Recruitment not found for this office.");
            err.statusCode = 404;
            throw err;
        }

        // Compute next serial number for this office + recruitment
        const maxSlRows = await AppDataSource.query(
            `SELECT COALESCE(MAX(sl), 0) AS max_sl FROM dashboard_links WHERE office_id = ? AND rec_id = ?`,
            [officeId, recId]
        );
        const nextSl = Number(maxSlRows?.[0]?.max_sl || 0) + 1;

        let linkValue = "";
        let isFile = 0;

        if (payload.link_type === "file" && payload.file_data && payload.file_name) {
            linkValue = saveDashboardLinkFile(officeId, recId, nextSl, payload.file_name, payload.file_data);
            isFile = 1;
        } else if (payload.manual_link && payload.manual_link.trim() !== "") {
            if (!isSafeLinkUrl(payload.manual_link)) {
                const err: any = new Error("Please enter a valid URL (e.g., https://example.com).");
                err.statusCode = 400;
                throw err;
            }
            linkValue = payload.manual_link.trim();
            isFile = 0;
        } else {
            const err: any = new Error("Either a manual link URL or a document upload is required.");
            err.statusCode = 400;
            throw err;
        }

        const enableDate = payload.enable_date ? new Date(payload.enable_date) : null;
        const stopDate = payload.stop_date ? new Date(payload.stop_date) : null;

        await AppDataSource.query(
            `INSERT INTO dashboard_links
                (office_id, rec_id, sl, link_name, link, link_desc, link_enabled, enable_date, stop_date, link_icon, is_file)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                officeId,
                recId,
                nextSl,
                payload.link_name.trim(),
                linkValue,
                payload.link_desc.trim(),
                payload.link_enabled ? 1 : 0,
                enableDate && !isNaN(enableDate.getTime()) ? enableDate : null,
                stopDate && !isNaN(stopDate.getTime()) ? stopDate : null,
                payload.link_icon,
                isFile,
            ]
        );

        return {
            success: true,
            message: "Dashboard link added successfully.",
            data: {
                office_id: officeId,
                rec_id: recId,
                sl: nextSl,
                link_name: payload.link_name.trim(),
                link: linkValue,
                link_desc: payload.link_desc.trim(),
                link_enabled: Boolean(payload.link_enabled),
                enable_date: enableDate && !isNaN(enableDate.getTime()) ? enableDate : null,
                stop_date: stopDate && !isNaN(stopDate.getTime()) ? stopDate : null,
                link_icon: payload.link_icon,
                is_file: Boolean(isFile),
            },
        };
    },

    /**
     * Edit an existing dashboard link
     * Mirrors CodeIgniter Dashboard_links::edit()
     */
    updateDashboardLink: async (
        officeId: number,
        targetSl: number,
        payload: {
            rec_id: number;
            sl?: number;
            link_name: string;
            link_desc: string;
            link_enabled: number;
            enable_date?: string | null;
            stop_date?: string | null;
            link_icon: string;
            link_type?: "url" | "file";
            manual_link?: string | null;
            file_name?: string | null;
            file_data?: string | null;
        }
    ) => {
        const recId = Number(payload.rec_id);

        const existingRows = await AppDataSource.query(
            `SELECT dl.*, dm.link AS master_link
             FROM dashboard_links dl
             LEFT JOIN dash_links dm ON dl.sl = dm.sl
             WHERE dl.office_id = ? AND dl.rec_id = ? AND dl.sl = ?
             LIMIT 1`,
            [officeId, recId, targetSl]
        );

        if (!existingRows || existingRows.length === 0) {
            const err: any = new Error("Dashboard link not found.");
            err.statusCode = 404;
            throw err;
        }

        const existing = existingRows[0];
        let linkValue: string = existing.link ?? existing.master_link ?? "";
        let isFile: number = Number(existing.is_file) === 1 ? 1 : 0;

        if (payload.link_type === "file" && payload.file_data && payload.file_name) {
            const newRelPath = saveDashboardLinkFile(officeId, recId, targetSl, payload.file_name, payload.file_data);
            if (isFile === 1 && existing.link && existing.link !== newRelPath) {
                removeDashboardLinkFileIfOwned(officeId, existing.link);
            }
            linkValue = newRelPath;
            isFile = 1;
        } else if (payload.link_type === "url") {
            if (payload.manual_link && payload.manual_link.trim() !== "") {
                if (!isSafeLinkUrl(payload.manual_link)) {
                    const err: any = new Error("Please enter a valid URL (e.g., https://example.com).");
                    err.statusCode = 400;
                    throw err;
                }
                if (isFile === 1 && existing.link) {
                    removeDashboardLinkFileIfOwned(officeId, existing.link);
                }
                linkValue = payload.manual_link.trim();
                isFile = 0;
            } else if (!linkValue) {
                const err: any = new Error("Link URL is required.");
                err.statusCode = 400;
                throw err;
            }
        } else if (payload.link_type === "file" && isFile === 0 && (!payload.file_data || !payload.file_name)) {
            const err: any = new Error("Please upload a document (jpg, png, jpeg, or pdf).");
            err.statusCode = 400;
            throw err;
        }

        const enableDate = payload.enable_date ? new Date(payload.enable_date) : null;
        const stopDate = payload.stop_date ? new Date(payload.stop_date) : null;

        await AppDataSource.query(
            `UPDATE dashboard_links
             SET link_name = ?,
                 link = ?,
                 link_desc = ?,
                 link_enabled = ?,
                 enable_date = ?,
                 stop_date = ?,
                 link_icon = ?,
                 is_file = ?
             WHERE office_id = ? AND rec_id = ? AND sl = ?`,
            [
                payload.link_name.trim(),
                linkValue,
                payload.link_desc.trim(),
                payload.link_enabled ? 1 : 0,
                enableDate && !isNaN(enableDate.getTime()) ? enableDate : null,
                stopDate && !isNaN(stopDate.getTime()) ? stopDate : null,
                payload.link_icon,
                isFile,
                officeId,
                recId,
                targetSl,
            ]
        );

        return {
            success: true,
            message: "Dashboard link updated successfully.",
        };
    },

    /**
     * Delete a custom dashboard link (sl > 5 only, mirroring CodeIgniter manage_dashboard_links_view.php)
     * Mirrors CodeIgniter Dashboard_links::delete()
     */
    deleteDashboardLink: async (officeId: number, recId: number, sl: number) => {
        if (sl <= 5) {
            const err: any = new Error("Default system dashboard links (display order 1–5) cannot be deleted.");
            err.statusCode = 400;
            throw err;
        }

        const existingRows = await AppDataSource.query(
            `SELECT link, is_file FROM dashboard_links WHERE office_id = ? AND rec_id = ? AND sl = ? LIMIT 1`,
            [officeId, recId, sl]
        );

        if (!existingRows || existingRows.length === 0) {
            const err: any = new Error("Dashboard link not found.");
            err.statusCode = 404;
            throw err;
        }

        await AppDataSource.query(
            `DELETE FROM dashboard_links WHERE office_id = ? AND rec_id = ? AND sl = ?`,
            [officeId, recId, sl]
        );

        if (Number(existingRows[0].is_file) === 1 && existingRows[0].link) {
            removeDashboardLinkFileIfOwned(officeId, existingRows[0].link);
        }

        return {
            success: true,
            message: "Dashboard link deleted successfully.",
        };
    },

    /**
     * Resolve an uploaded dashboard link file safely for preview/download
     * Mirrors CodeIgniter Varification::file_display1()
     */
    resolveDashboardLinkFile: (officeId: number, filepath: string) => {
        const cleaned = String(filepath || "").replace(/\\/g, "/").replace(/^\/+/, "");
        if (!cleaned || cleaned.includes("..")) {
            const err: any = new Error("Invalid file path.");
            err.statusCode = 400;
            throw err;
        }

        const officeRoot = path.resolve(UPLOADS_ROOT, String(officeId));
        const fullPath = path.resolve(UPLOADS_ROOT, cleaned);

        if (!fullPath.startsWith(officeRoot + path.sep)) {
            const err: any = new Error("Access denied for requested file.");
            err.statusCode = 403;
            throw err;
        }

        if (!fs.existsSync(fullPath)) {
            const err: any = new Error("File not found.");
            err.statusCode = 404;
            throw err;
        }

        const ext = path.extname(fullPath).replace(".", "").toLowerCase();
        const mimeMap: Record<string, string> = {
            pdf: "application/pdf",
            jpg: "image/jpeg",
            jpeg: "image/jpeg",
            png: "image/png",
        };

        return {
            fullPath,
            fileName: path.basename(fullPath),
            mimeType: mimeMap[ext] || "application/octet-stream",
        };
    },

    /**
     * Publish or unpublish a recruitment
     * Mirrors CodeIgniter Dashboard_links::publish_recruitment() / unpublish_recruitment()
     */
    setRecruitmentPublishStatus: async (officeId: number, recId: number, publish: boolean) => {
        const recRows = await AppDataSource.query(
            `SELECT rec_id, rid, public_url_generated, public_url_userdefined, start_date, end_date, published
             FROM office_recruitments
             WHERE office_id = ? AND rec_id = ?
             LIMIT 1`,
            [officeId, recId]
        );

        if (!recRows || recRows.length === 0) {
            const err: any = new Error("Recruitment not found for this office.");
            err.statusCode = 404;
            throw err;
        }

        await AppDataSource.query(
            `UPDATE office_recruitments
             SET published = ?,
                 current_step = GREATEST(COALESCE(current_step, 1), 10)
             WHERE office_id = ? AND rec_id = ?`,
            [publish ? 1 : 0, officeId, recId]
        );

        return {
            success: true,
            message: publish ? "Recruitment published successfully." : "Recruitment unpublished successfully.",
            data: {
                rec_id: recId,
                published: publish ? 1 : 0,
                is_published: publish,
            },
        };
    },

    /**
     * Get full dynamic candidate application form preview data for a recruitment & post
     * Mirrors CodeIgniter User::preview() -> Cand_info::load_cand_info_perview(),
     * Cand_qualification::load_qualification_perview(), Cand_experience::add_preview(),
     * and Cand_upload::upload_preview().
     */
    getApplicationPreview: async (officeId: number, recId: number, requestedPostCode?: number) => {
        // 1. Recruitment details
        const recRows = await AppDataSource.query(
            `SELECT rec_id, office_id, rid, rec_number, rec_date, rec_details,
                    public_url_generated, public_url_userdefined, start_date, end_date, published
             FROM office_recruitments
             WHERE office_id = ? AND rec_id = ?
             LIMIT 1`,
            [officeId, recId]
        );
        if (!recRows || recRows.length === 0) {
            const err: any = new Error("Recruitment not found for this office.");
            err.statusCode = 404;
            throw err;
        }
        const recruitment = recRows[0];

        // 2. Office details
        let officeName = "";
        let headerText = "";
        try {
            const officeRows = await AppDataSource.query(
                `SELECT office_name FROM office_master WHERE office_id = ? LIMIT 1`,
                [officeId]
            );
            if (officeRows?.length) officeName = officeRows[0].office_name || "";
        } catch { /* ignore */ }
        try {
            const mdRows = await AppDataSource.query(
                `SELECT header_text FROM master_data WHERE office_id = ? LIMIT 1`,
                [officeId]
            );
            const rawHeader = String(mdRows?.[0]?.header_text || "").trim();
            if (rawHeader && rawHeader.toLowerCase() !== "please update your text") {
                headerText = rawHeader;
            }
        } catch { /* ignore */ }

        // 3. Posts for this recruitment
        const posts = await AppDataSource.query(
            `SELECT post_code, post_name, total_vacancy, pay_band
             FROM post
             WHERE office_id = ? AND rec_id = ?
             ORDER BY post_code ASC`,
            [officeId, recId]
        );

        const activePost =
            (requestedPostCode && posts.find((p: any) => Number(p.post_code) === Number(requestedPostCode))) ||
            posts[0] ||
            null;

        const postCode = activePost ? Number(activePost.post_code) : 0;

        // 4. Active sections that have at least one enabled field for this post
        // Note: seeded rows in postfieldmaping default sec_id to 0 (not NULL), so fall back to all_fields.sec_id when pf.sec_id <= 0.
        let sections: any[] = [];
        let fields: any[] = [];
        if (postCode > 0) {
            try {
                sections = await AppDataSource.query(
                    `SELECT DISTINCT
                        s.sec_id,
                        COALESCE(NULLIF(s.sec_name, ''), sm.sec_name, '') AS sec_name,
                        COALESCE(NULLIF(s.sec_label, ''), sm.sec_label, '') AS sec_label,
                        CASE WHEN s.sec_poition IS NOT NULL AND s.sec_poition > 0
                             THEN s.sec_poition
                             ELSE COALESCE(sm.sec_poition, s.sec_id)
                        END AS sec_poition,
                        COALESCE(s.sec_active, sm.sec_active, 1) AS sec_active,
                        COALESCE(s.copy_checkbox, sm.copy_checkbox, 0) AS copy_checkbox
                     FROM section s
                     LEFT JOIN section_master sm ON s.sec_id = sm.sec_id
                     INNER JOIN postfieldmaping pf
                        ON pf.office_id = s.office_id
                        AND pf.postcode = ?
                        AND pf.enabled = 1
                        AND pf.fieldname NOT IN ('post_code', 'cand_id', 'reg_no')
                     INNER JOIN all_fields af ON pf.fieldname = af.fieldname
                     WHERE s.office_id = ? AND s.rec_id = ?
                       AND COALESCE(s.sec_active, sm.sec_active, 1) = 1
                       AND s.sec_id = (
                           CASE WHEN pf.sec_id IS NOT NULL AND pf.sec_id > 0
                                THEN pf.sec_id
                                ELSE COALESCE(af.sec_id, 0)
                           END
                       )
                     ORDER BY sec_poition ASC, s.sec_id ASC`,
                    [postCode, officeId, recId]
                );
            } catch { /* ignore */ }

            // 5. Enabled fields (mirrors other_model::find_fieldmaping1)
            try {
                fields = await AppDataSource.query(
                    `SELECT
                        pf.fieldname,
                        CASE WHEN pf.sec_id IS NOT NULL AND pf.sec_id > 0
                             THEN pf.sec_id
                             ELSE COALESCE(af.sec_id, 0)
                        END AS sec_id,
                        COALESCE(NULLIF(pf.fieldlabel, ''), NULLIF(af.fieldlabel, ''), pf.fieldname) AS fieldlabel,
                        COALESCE(NULLIF(pf.field_placeholder, ''), af.field_placeholder, '') AS field_placeholder,
                        COALESCE(af.fieldlength, 100) AS fieldlength,
                        COALESCE(NULLIF(pf.input_type, ''), NULLIF(af.input_type, ''), 'textbox') AS input_type,
                        COALESCE(pf.is_date, af.is_date, 0) AS is_date,
                        COALESCE(NULLIF(pf.div_size, ''), NULLIF(af.div_size, ''), 'col-sm-6') AS div_size,
                        COALESCE(NULLIF(pf.dropdown_src, ''), af.dropdown_src, '') AS dropdown_src,
                        COALESCE(NULLIF(pf.field_dependancy, ''), af.field_dependancy, '') AS field_dependancy,
                        pf.enabled,
                        pf.mendatory,
                        COALESCE(pf.field_order, af.slno, 0) AS field_order
                     FROM postfieldmaping pf
                     INNER JOIN all_fields af ON pf.fieldname = af.fieldname
                     WHERE pf.office_id = ?
                       AND pf.postcode = ?
                       AND pf.enabled = 1
                       AND pf.fieldname NOT IN ('post_code', 'cand_id', 'reg_no')
                     ORDER BY COALESCE(pf.field_order, 0) ASC, af.slno ASC`,
                    [officeId, postCode]
                );
            } catch { /* ignore */ }
        }

        // 6. Dropdown option sources:
        //    Load live global defaults from dropdown_master first, then overlay ONLY
        //    office/post-specific overrides from dropdown_maping.
        const dropdowns: Record<string, Array<{ value: string; label: string }>> = {};
        try {
            const masterRows = await AppDataSource.query(
                `SELECT field_name, dropdown_value, dropdown_text
                 FROM dropdown_master
                 ORDER BY field_name ASC, dropdown_id ASC`
            );
            for (const row of masterRows || []) {
                const key = String(row.field_name);
                if (!dropdowns[key]) dropdowns[key] = [];
                dropdowns[key].push({
                    value: String(row.dropdown_value ?? ""),
                    label: String(row.dropdown_text ?? row.dropdown_value ?? ""),
                });
            }
        } catch { /* ignore */ }

        if (postCode > 0) {
            try {
                const dmRows = await AppDataSource.query(
                    `SELECT field_name, dropdown_value, dropdown_text
                     FROM dropdown_maping
                     WHERE office_id = ? AND post_code = ?
                     ORDER BY field_name ASC, dropdown_id ASC`,
                    [officeId, postCode]
                );
                const overrides: Record<string, Array<{ value: string; label: string }>> = {};
                for (const row of dmRows || []) {
                    const key = String(row.field_name);
                    if (!overrides[key]) overrides[key] = [];
                    overrides[key].push({
                        value: String(row.dropdown_value ?? ""),
                        label: String(row.dropdown_text ?? row.dropdown_value ?? ""),
                    });
                }
                for (const [key, list] of Object.entries(overrides)) {
                    if (list.length > 0) {
                        dropdowns[key] = list;
                    }
                }
            } catch { /* ignore */ }
        }

        let rcategoryOptions: Array<{ value: string; label: string }> = [];
        try {
            const rcRows = await AppDataSource.query(`SELECT category FROM rcategory ORDER BY id ASC`);
            rcategoryOptions = (rcRows || []).map((r: any) => ({
                value: String(r.category),
                label: String(r.category),
            }));
        } catch { /* ignore */ }

        let langOptions: Array<{ value: string; label: string }> = [];
        try {
            let langRows: any[] = [];
            if (postCode > 0) {
                langRows = await AppDataSource.query(
                    `SELECT lang_name FROM exam_language WHERE office_id = ? AND post_code = ? GROUP BY lang_name ORDER BY MIN(id) ASC`,
                    [officeId, postCode]
                );
            }
            if (!langRows || langRows.length === 0) {
                langRows = await AppDataSource.query(
                    `SELECT DISTINCT lang_name FROM exam_language WHERE office_id = ? ORDER BY lang_name ASC`,
                    [officeId]
                );
            }
            // Fall back to all configured default languages if this office has none of its own
            if (!langRows || langRows.length === 0) {
                langRows = await AppDataSource.query(
                    `SELECT DISTINCT lang_name FROM exam_language WHERE lang_name IS NOT NULL AND TRIM(lang_name) != '' ORDER BY lang_name ASC`
                );
            }
            langOptions = (langRows || []).map((r: any) => ({
                value: String(r.lang_name),
                label: String(r.lang_name),
            }));
        } catch { /* ignore */ }

        let centerOptions: Array<{ value: string; label: string }> = [];
        if (postCode > 0) {
            try {
                const ctrRows = await AppDataSource.query(
                    `SELECT center_id, center_name FROM exam_center WHERE office_id = ? AND post_code = ?`,
                    [officeId, postCode]
                );
                centerOptions = (ctrRows || []).map((r: any) => ({
                    value: String(r.center_id),
                    label: String(r.center_name),
                }));
            } catch { /* ignore */ }
        }

        // 7. Educational qualifications (mirrors cand_qualification_view_preview.php)
        let qualifications: any[] = [];
        if (postCode > 0) {
            try {
                qualifications = await AppDataSource.query(
                    `SELECT pq.q_name, COALESCE(qn.q_displayname, pq.q_name) AS q_displayname,
                            pq.slno, pq.mendatory
                     FROM postqualification_maping pq
                     LEFT JOIN qualification_name qn ON pq.q_name = qn.q_name
                     WHERE pq.office_id = ? AND pq.post_code = ?
                     ORDER BY pq.slno ASC`,
                    [officeId, postCode]
                );
            } catch { /* ignore */ }
        }

        // 8. Experience step config (mirrors perview_menu.php & cand_experience_view_preview.php)
        let experienceStep = false;
        let experienceMandatory = false;
        if (postCode > 0) {
            try {
                const expRows = await AppDataSource.query(
                    `SELECT experience, mandetory FROM post_experience
                     WHERE office_id = ? AND rec_id = ? AND post_code = ?
                     LIMIT 1`,
                    [officeId, recId, postCode]
                );
                if (expRows && expRows.length > 0) {
                    experienceStep = Number(expRows[0].experience) === 1 || expRows[0].experience === true;
                    experienceMandatory = Number(expRows[0].mandetory) === 1 || expRows[0].mandetory === true;
                }
            } catch { /* ignore */ }
        }

        // 9. Document uploads (mirrors docupload_view_preview.php)
        let documents: any[] = [];
        if (postCode > 0) {
            try {
                documents = await AppDataSource.query(
                    `SELECT pd.slno, pd.docname, COALESCE(pd.docdisplay, dn.doc_display, pd.docname) AS doc_display,
                            pd.mendatory, pd.doc_size
                     FROM postdoc_maping pd
                     LEFT JOIN doc_name dn ON pd.docname = dn.docname
                     WHERE pd.office_id = ? AND pd.post_code = ?
                     ORDER BY pd.slno ASC`,
                    [officeId, postCode]
                );
            } catch { /* ignore */ }
        }

        return {
            success: true,
            data: {
                office_name: officeName,
                header_text: headerText,
                recruitment: {
                    rec_id: Number(recruitment.rec_id),
                    rid: recruitment.rid,
                    rec_number: recruitment.rec_number,
                    rec_details: recruitment.rec_details,
                    start_date: recruitment.start_date || null,
                    end_date: recruitment.end_date || null,
                    published: recruitment.published === 1 || recruitment.published === true ? 1 : 0,
                },
                posts: posts.map((p: any) => ({
                    post_code: Number(p.post_code),
                    post_name: p.post_name,
                    total_vacancy: Number(p.total_vacancy || 0),
                    pay_band: p.pay_band || "",
                })),
                selected_post: activePost
                    ? {
                          post_code: Number(activePost.post_code),
                          post_name: activePost.post_name,
                          total_vacancy: Number(activePost.total_vacancy || 0),
                          pay_band: activePost.pay_band || "",
                      }
                    : null,
                sections: sections.map((s: any) => ({
                    sec_id: Number(s.sec_id),
                    sec_name: s.sec_name || "",
                    sec_label: s.sec_label || "",
                    sec_poition: Number(s.sec_poition || 0),
                    copy_checkbox: Number(s.copy_checkbox) === 1 || s.copy_checkbox === true,
                })),
                fields: fields.map((f: any) => ({
                    fieldname: f.fieldname,
                    sec_id: Number(f.sec_id || 0),
                    fieldlabel: f.fieldlabel || f.fieldname,
                    field_placeholder: f.field_placeholder || "",
                    fieldlength: Number(f.fieldlength || 100),
                    input_type: f.input_type || "textbox",
                    is_date: Number(f.is_date) === 1 || f.is_date === true,
                    div_size: f.div_size || "col-sm-6",
                    dropdown_src: f.dropdown_src || "",
                    field_dependancy: f.field_dependancy || "",
                    mendatory: Number(f.mendatory) === 1 || f.mendatory === true,
                    field_order: Number(f.field_order || 0),
                })),
                dropdowns,
                rcategory_options: rcategoryOptions,
                lang_options: langOptions,
                center_options: centerOptions,
                qualifications: qualifications.map((q: any) => ({
                    q_name: q.q_name,
                    q_displayname: q.q_displayname || q.q_name,
                    slno: Number(q.slno || 0),
                    mendatory: Number(q.mendatory) === 1 || q.mendatory === true,
                })),
                experience_step: experienceStep,
                experience_mandetory: experienceMandatory,
                documents: documents.map((d: any) => ({
                    slno: Number(d.slno || 0),
                    docname: d.docname,
                    doc_display: d.doc_display || d.docname,
                    mendatory: Number(d.mendatory) === 1 || d.mendatory === true,
                    doc_size: Number(d.doc_size || 0),
                })),
            },
        };
    },

    /**
     * Get option choices for a field scoped to an office & post (Step 2 Personal Info)
     * Supports regular dropdown/radio/checkbox choices, Exam Languages, Exam Centers, and read-only Reservation Categories.
     */
    getPostFieldOptions: async (officeId: number, postCode: number, fieldname: string, useDefaults = false) => {
        const cleanField = String(fieldname || "").trim();
        if (!cleanField) {
            const err: any = new Error("Field name is required.");
            err.statusCode = 400;
            throw err;
        }

        const metaRows = await AppDataSource.query(
            `SELECT
                af.fieldname,
                COALESCE(pf.fieldlabel, af.fieldlabel, af.fieldname) AS fieldlabel,
                COALESCE(pf.input_type, af.input_type, '') AS input_type,
                COALESCE(NULLIF(pf.dropdown_src, ''), af.dropdown_src, '') AS dropdown_src
             FROM all_fields af
             LEFT JOIN postfieldmaping pf
                ON pf.fieldname = af.fieldname AND pf.office_id = ? AND pf.postcode = ?
             WHERE af.fieldname = ?
             LIMIT 1`,
            [officeId, postCode, cleanField]
        );

        if (!metaRows || metaRows.length === 0) {
            const err: any = new Error("Field not found.");
            err.statusCode = 404;
            throw err;
        }

        const meta = metaRows[0];
        const source = String(meta.dropdown_src || "").trim().toLowerCase();

        // Exam Languages (per office & post, fallback to office, then global defaults)
        if (source === "exam_language") {
            let rows: any[] = [];
            let isDefault = false;
            if (!useDefaults) {
                rows = await AppDataSource.query(
                    `SELECT id, lang_name FROM exam_language WHERE office_id = ? AND post_code = ? ORDER BY id ASC`,
                    [officeId, postCode]
                );
                if (!rows || rows.length === 0) {
                    rows = await AppDataSource.query(
                        `SELECT MIN(id) AS id, lang_name FROM exam_language WHERE office_id = ? GROUP BY lang_name ORDER BY MIN(id) ASC`,
                        [officeId]
                    );
                    isDefault = rows.length > 0;
                }
            }
            if (useDefaults || !rows || rows.length === 0) {
                rows = await AppDataSource.query(
                    `SELECT MIN(id) AS id, lang_name FROM exam_language WHERE lang_name IS NOT NULL AND TRIM(lang_name) != '' GROUP BY lang_name ORDER BY lang_name ASC`
                );
                isDefault = true;
            }
            return {
                success: true,
                data: {
                    fieldname: cleanField,
                    fieldlabel: String(meta.fieldlabel || cleanField),
                    input_type: String(meta.input_type || "select"),
                    mode: "single" as const,
                    sourceKind: "exam_language" as const,
                    readOnly: false,
                    isDefault,
                    maxLength: 30,
                    itemLabel: "Language Name",
                    options: (rows || []).map((r: any, idx: number) => ({
                        dropdown_id: Number(r.id ?? idx + 1),
                        dropdown_text: String(r.lang_name ?? ""),
                        dropdown_value: String(r.lang_name ?? ""),
                    })),
                },
            };
        }

        // Exam Centers (per office & post)
        if (source === "exam_center") {
            const rows = await AppDataSource.query(
                `SELECT center_id, center_name FROM exam_center WHERE office_id = ? AND post_code = ? ORDER BY center_id ASC`,
                [officeId, postCode]
            );
            return {
                success: true,
                data: {
                    fieldname: cleanField,
                    fieldlabel: String(meta.fieldlabel || cleanField),
                    input_type: String(meta.input_type || "select"),
                    mode: "single" as const,
                    sourceKind: "exam_center" as const,
                    readOnly: false,
                    isDefault: false,
                    maxLength: 100,
                    itemLabel: "Center Name",
                    options: (rows || []).map((r: any) => ({
                        dropdown_id: Number(r.center_id),
                        dropdown_text: String(r.center_name ?? ""),
                        dropdown_value: String(r.center_name ?? ""),
                    })),
                },
            };
        }

        // Reservation Categories (managed globally in Reservation Categories)
        if (source === "rcategory") {
            const rows = await AppDataSource.query(
                `SELECT id, category FROM rcategory ORDER BY id ASC`
            );
            return {
                success: true,
                data: {
                    fieldname: cleanField,
                    fieldlabel: String(meta.fieldlabel || cleanField),
                    input_type: String(meta.input_type || "select"),
                    mode: "single" as const,
                    sourceKind: "rcategory" as const,
                    readOnly: true,
                    isDefault: false,
                    maxLength: 50,
                    itemLabel: "Category",
                    options: (rows || []).map((r: any) => ({
                        dropdown_id: Number(r.id),
                        dropdown_text: String(r.category ?? ""),
                        dropdown_value: String(r.category ?? ""),
                    })),
                },
            };
        }

        // Standard dropdown / radio / checkbox choices (per office & post, fallback to global defaults)
        let rows: any[] = [];
        let isDefault = false;
        if (!useDefaults) {
            rows = await AppDataSource.query(
                `SELECT dropdown_id, dropdown_text, dropdown_value
                 FROM dropdown_maping
                 WHERE office_id = ? AND post_code = ? AND field_name = ?
                 ORDER BY dropdown_id ASC`,
                [officeId, postCode, cleanField]
            );
        }
        if (useDefaults || !rows || rows.length === 0) {
            rows = await AppDataSource.query(
                `SELECT dropdown_id, dropdown_text, dropdown_value
                 FROM dropdown_master
                 WHERE field_name = ?
                 ORDER BY dropdown_id ASC`,
                [cleanField]
            );
            isDefault = (rows || []).length > 0;
        }

        return {
            success: true,
            data: {
                fieldname: cleanField,
                fieldlabel: String(meta.fieldlabel || cleanField),
                input_type: String(meta.input_type || "select"),
                mode: "pair" as const,
                sourceKind: "custom" as const,
                readOnly: false,
                isDefault,
                maxLength: 50,
                itemLabel: "Choice Label",
                options: (rows || []).map((r: any) => ({
                    dropdown_id: Number(r.dropdown_id),
                    dropdown_text: String(r.dropdown_text ?? ""),
                    dropdown_value: String(r.dropdown_value ?? r.dropdown_text ?? ""),
                })),
            },
        };
    },

    /**
     * Save option choices scoped strictly to this office & post (Step 2 Personal Info)
     */
    savePostFieldOptions: async (
        officeId: number,
        postCode: number,
        fieldname: string,
        options: Array<{ dropdown_text: string; dropdown_value?: string }>,
        resetToDefault = false
    ) => {
        const cleanField = String(fieldname || "").trim();
        const metaRows = await AppDataSource.query(
            `SELECT
                af.fieldname,
                COALESCE(NULLIF(pf.dropdown_src, ''), af.dropdown_src, '') AS dropdown_src
             FROM all_fields af
             LEFT JOIN postfieldmaping pf
                ON pf.fieldname = af.fieldname AND pf.office_id = ? AND pf.postcode = ?
             WHERE af.fieldname = ?
             LIMIT 1`,
            [officeId, postCode, cleanField]
        );

        if (!metaRows || metaRows.length === 0) {
            const err: any = new Error("Field not found.");
            err.statusCode = 404;
            throw err;
        }

        const source = String(metaRows[0].dropdown_src || "").trim().toLowerCase();

        if (source === "rcategory") {
            const err: any = new Error("Reservation categories are managed from the Reservation Categories page.");
            err.statusCode = 400;
            throw err;
        }

        // Revert to live global defaults by removing this office/post's custom override rows
        if (resetToDefault) {
            if (source === "exam_language") {
                await AppDataSource.query(
                    `DELETE FROM exam_language WHERE office_id = ? AND post_code = ?`,
                    [officeId, postCode]
                );
            } else if (source === "exam_center") {
                await AppDataSource.query(
                    `DELETE FROM exam_center WHERE office_id = ? AND post_code = ?`,
                    [officeId, postCode]
                );
            } else {
                await AppDataSource.query(
                    `DELETE FROM dropdown_maping WHERE office_id = ? AND post_code = ? AND field_name = ?`,
                    [officeId, postCode, cleanField]
                );
            }
            return {
                success: true,
                message: "Reset to default choices for this office and post.",
                count: 0,
            };
        }

        // Deduplicate & validate
        const seen = new Set<string>();
        const cleaned: Array<{ text: string; value: string }> = [];
        for (let i = 0; i < options.length; i++) {
            const text = String(options[i].dropdown_text || "").trim();
            const value = String(options[i].dropdown_value || text).trim();
            if (!text) {
                const err: any = new Error(`Option #${i + 1}: label cannot be empty.`);
                err.statusCode = 400;
                throw err;
            }
            const dedupeKey = (source === "exam_language" || source === "exam_center" ? text : value).toLowerCase();
            if (seen.has(dedupeKey)) {
                const err: any = new Error(`Duplicate option "${source === "exam_language" || source === "exam_center" ? text : value}" is not allowed.`);
                err.statusCode = 400;
                throw err;
            }
            seen.add(dedupeKey);
            cleaned.push({ text, value });
        }

        const queryRunner = AppDataSource.createQueryRunner();
        await queryRunner.connect();
        await queryRunner.startTransaction();

        try {
            if (source === "exam_language") {
                await queryRunner.query(
                    `DELETE FROM exam_language WHERE office_id = ? AND post_code = ?`,
                    [officeId, postCode]
                );
                const maxRows = await queryRunner.query(`SELECT COALESCE(MAX(id), 0) AS max_id FROM exam_language`);
                let nextId = Number(maxRows?.[0]?.max_id || 0) + 1;
                for (const item of cleaned) {
                    await queryRunner.query(
                        `INSERT INTO exam_language (office_id, post_code, id, lang_name) VALUES (?, ?, ?, ?)`,
                        [officeId, postCode, nextId++, item.text.slice(0, 30)]
                    );
                }
            } else if (source === "exam_center") {
                await queryRunner.query(
                    `DELETE FROM exam_center WHERE office_id = ? AND post_code = ?`,
                    [officeId, postCode]
                );
                for (let i = 0; i < cleaned.length; i++) {
                    await queryRunner.query(
                        `INSERT INTO exam_center (office_id, post_code, center_id, center_name) VALUES (?, ?, ?, ?)`,
                        [officeId, postCode, i + 1, cleaned[i].text.slice(0, 100)]
                    );
                }
            } else {
                await queryRunner.query(
                    `DELETE FROM dropdown_maping WHERE office_id = ? AND post_code = ? AND field_name = ?`,
                    [officeId, postCode, cleanField]
                );
                for (let i = 0; i < cleaned.length; i++) {
                    await queryRunner.query(
                        `INSERT INTO dropdown_maping (office_id, post_code, field_name, dropdown_id, dropdown_text, dropdown_value)
                         VALUES (?, ?, ?, ?, ?, ?)`,
                        [officeId, postCode, cleanField, i + 1, cleaned[i].text.slice(0, 50), cleaned[i].value.slice(0, 50)]
                    );
                }
            }

            await queryRunner.commitTransaction();

            return {
                success: true,
                message: "Options saved successfully for this office and post.",
                count: cleaned.length,
            };
        } catch (error) {
            await queryRunner.rollbackTransaction();
            throw error;
        } finally {
            await queryRunner.release();
        }
    },

    /**
     * Public listing of published recruitments for the portal index page (/).
     * Supports search, department/state/qualification/status filtering, sorting, and pagination.
     */
    getPublicRecruitments: async (params: {
        page?: number;
        limit?: number;
        search?: string;
        department?: string;
        state?: string;
        qualification?: string;
        status?: string;
        sortBy?: string;
    } = {}) => {
        const page = Math.max(1, Number(params.page) || 1);
        const limit = Math.min(50, Math.max(1, Number(params.limit) || 6));
        const search = String(params.search || "").trim().toLowerCase();
        const department = String(params.department || "").trim();
        const state = String(params.state || "").trim();
        const qualification = String(params.qualification || "").trim().toLowerCase();
        const sortBy = String(params.sortBy || "latest").trim();
        const statusFilters = String(params.status || "")
            .split(",")
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);

        // 1. Fetch all published recruitments with office, state, and aggregated post details
        const rows = await AppDataSource.query(
            `SELECT
                r.rec_id,
                r.office_id,
                r.slno,
                r.rid,
                r.rec_number,
                r.rec_date,
                r.rec_details,
                r.public_url_generated,
                r.public_url_userdefined,
                r.start_date,
                r.end_date,
                r.published,
                COALESCE(o.office_name, '') AS office_name,
                COALESCE(o.office_address, '') AS office_address,
                COALESCE(o.district, '') AS district,
                COALESCE(o.state_code, '') AS state_code,
                COALESCE(s.st_name, '') AS state_name,
                COALESCE(p_agg.total_vacancies, 0) AS total_vacancies,
                COALESCE(p_agg.post_count, 0) AS post_count,
                COALESCE(p_agg.post_names, '') AS post_names
             FROM office_recruitments r
             LEFT JOIN office_master o ON o.office_id = r.office_id
             LEFT JOIN state_master s ON s.st_code = o.state_code
             LEFT JOIN (
                SELECT
                    office_id,
                    rec_id,
                    SUM(COALESCE(total_vacancy, 0)) AS total_vacancies,
                    COUNT(post_code) AS post_count,
                    GROUP_CONCAT(post_name ORDER BY post_code ASC SEPARATOR ', ') AS post_names
                FROM post
                GROUP BY office_id, rec_id
             ) p_agg ON p_agg.office_id = r.office_id AND p_agg.rec_id = r.rec_id
             WHERE r.published = 1`
        );

        // 2. Fetch qualifications mapped to published recruitments
        const qualRows = await AppDataSource.query(
            `SELECT DISTINCT
                r.office_id,
                r.rec_id,
                LOWER(TRIM(pq.q_name)) AS q_key,
                TRIM(pq.q_name) AS q_name
             FROM postqualification_maping pq
             INNER JOIN post p ON p.office_id = pq.office_id AND p.post_code = pq.post_code
             INNER JOIN office_recruitments r ON r.office_id = p.office_id AND r.rec_id = p.rec_id
             WHERE r.published = 1 AND pq.q_name IS NOT NULL AND TRIM(pq.q_name) != ''`
        );

        // Lookup friendly display names from qualification_name (case-insensitive)
        const qDisplayRows = await AppDataSource.query(
            `SELECT LOWER(TRIM(q_name)) AS q_key, MAX(NULLIF(TRIM(q_displayname), '')) AS q_displayname
             FROM qualification_name
             WHERE q_name IS NOT NULL AND TRIM(q_name) != ''
             GROUP BY LOWER(TRIM(q_name))`
        );
        const qualLabelMap = new Map<string, string>();
        for (const qd of qDisplayRows || []) {
            if (qd.q_key && qd.q_displayname) {
                qualLabelMap.set(qd.q_key, qd.q_displayname);
            }
        }

        const recQualMap = new Map<string, { keys: Set<string>; labels: string[] }>();
        for (const qr of qualRows || []) {
            const key = `${qr.office_id}:${qr.rec_id}`;
            if (!recQualMap.has(key)) {
                recQualMap.set(key, { keys: new Set<string>(), labels: [] });
            }
            const entry = recQualMap.get(key)!;
            if (!entry.keys.has(qr.q_key)) {
                entry.keys.add(qr.q_key);
                entry.labels.push(qualLabelMap.get(qr.q_key) || qr.q_name);
            }
        }

        // 3. Fetch uploaded advertisement PDFs (only enabled rows with is_file = 1)
        const fileRows = await AppDataSource.query(
            `SELECT
                dl.office_id,
                dl.rec_id,
                dl.sl,
                COALESCE(NULLIF(dl.link_name, ''), dm.link_name, '') AS link_name,
                COALESCE(NULLIF(dl.link, ''), dm.link, '') AS link
             FROM dashboard_links dl
             LEFT JOIN dash_links dm ON dl.sl = dm.sl
             INNER JOIN office_recruitments r ON r.office_id = dl.office_id AND r.rec_id = dl.rec_id
             WHERE r.published = 1
               AND COALESCE(dl.is_file, 0) = 1
               AND COALESCE(dl.link_enabled, dm.link_enabled, 1) = 1
               AND COALESCE(NULLIF(dl.link, ''), dm.link, '') != ''
             ORDER BY
               CASE WHEN LOWER(COALESCE(NULLIF(dl.link_name, ''), dm.link_name, '')) LIKE '%advert%' THEN 0 ELSE 1 END,
               dl.sl ASC`
        );
        const adFileMap = new Map<string, string>();
        for (const fr of fileRows || []) {
            const key = `${fr.office_id}:${fr.rec_id}`;
            if (!adFileMap.has(key) && fr.link) {
                adFileMap.set(key, String(fr.link));
            }
        }

        // 4. Normalize items & compute dynamic status and safe relative React path
        const now = Date.now();
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

        const allItems = (rows || []).map((r: any) => {
            const startMs = r.start_date ? new Date(r.start_date).getTime() : null;
            const endMs = r.end_date ? new Date(r.end_date).getTime() : null;

            let status: "Active" | "Closing Soon" | "Upcoming" | "Closed" = "Active";
            if (startMs && now < startMs) {
                status = "Upcoming";
            } else if (endMs && now > endMs) {
                status = "Closed";
            } else if (endMs && endMs - now <= sevenDaysMs) {
                status = "Closing Soon";
            }

            const compositeKey = `${r.office_id}:${r.rec_id}`;
            const qualInfo = recQualMap.get(compositeKey);
            const rawDetails = String(r.rec_details || "").trim();
            const postNames = String(r.post_names || "").trim();
            const title = rawDetails || postNames || r.rec_number || r.rid;

            // Keep in-app navigation relative to the React router even for legacy localhost/niyukti URLs
            const rawGenerated = buildUniqueRecruitmentPath(
                r.rid,
                r.public_url_generated,
                r.public_url_userdefined
            );
            const publicPath = /^https?:\/\//i.test(rawGenerated)
                ? `/recruitment/${String(r.rid || "").trim()}`
                : rawGenerated;

            const locationParts = [String(r.district || "").trim(), String(r.state_name || "").trim()].filter(Boolean);
            const location = locationParts.length > 0
                ? locationParts.join(", ")
                : String(r.office_address || "").trim() || "-";

            return {
                id: `${r.office_id}-${r.rec_id}`,
                recId: Number(r.rec_id),
                officeId: Number(r.office_id),
                rid: String(r.rid || ""),
                recNumber: String(r.rec_number || ""),
                title,
                postNames,
                postCount: Number(r.post_count || 0),
                department: String(r.office_name || "Department"),
                stateCode: String(r.state_code || ""),
                stateName: String(r.state_name || ""),
                district: String(r.district || ""),
                location,
                postedOn: r.rec_date ? new Date(r.rec_date).toISOString() : null,
                startDate: r.start_date ? new Date(r.start_date).toISOString() : null,
                lastDate: r.end_date ? new Date(r.end_date).toISOString() : null,
                vacancies: Number(r.total_vacancies || 0),
                status,
                publicPath,
                adFilePath: adFileMap.get(compositeKey) || null,
                qualificationKeys: qualInfo ? Array.from(qualInfo.keys) : [],
                qualifications: qualInfo ? qualInfo.labels : [],
                _slno: Number(r.slno || 0),
                _recDateMs: r.rec_date ? new Date(r.rec_date).getTime() : 0,
                _endDateMs: endMs ?? Number.MAX_SAFE_INTEGER,
            };
        });

        // 5. Build dynamic filter options from actual published DB records
        const deptMap = new Map<string, string>();
        const stateMap = new Map<string, string>();
        const qualOptionMap = new Map<string, string>();
        for (const item of allItems) {
            if (item.officeId && item.department) {
                deptMap.set(String(item.officeId), item.department);
            }
            if (item.stateCode && item.stateName) {
                stateMap.set(item.stateCode, item.stateName);
            }
            item.qualificationKeys.forEach((qk: string, idx: number) => {
                if (!qualOptionMap.has(qk)) {
                    qualOptionMap.set(qk, item.qualifications[idx] || qk);
                }
            });
        }

        const filters = {
            departments: Array.from(deptMap.entries())
                .map(([value, label]) => ({ value, label }))
                .sort((a, b) => a.label.localeCompare(b.label)),
            states: Array.from(stateMap.entries())
                .map(([value, label]) => ({ value, label }))
                .sort((a, b) => a.label.localeCompare(b.label)),
            qualifications: Array.from(qualOptionMap.entries())
                .map(([value, label]) => ({ value, label }))
                .sort((a, b) => a.label.localeCompare(b.label)),
        };

        // 6. Apply filtering
        const filtered = allItems.filter((item: any) => {
            if (search) {
                const haystack = [
                    item.title,
                    item.postNames,
                    item.recNumber,
                    item.rid,
                    item.department,
                    item.location,
                ]
                    .join(" ")
                    .toLowerCase();
                if (!haystack.includes(search)) return false;
            }
            if (department && department !== "all") {
                if (String(item.officeId) !== department && item.department.toLowerCase() !== department.toLowerCase()) {
                    return false;
                }
            }
            if (state && state !== "all") {
                if (item.stateCode.toLowerCase() !== state.toLowerCase() && item.stateName.toLowerCase() !== state.toLowerCase()) {
                    return false;
                }
            }
            if (qualification && qualification !== "all") {
                if (!item.qualificationKeys.includes(qualification)) return false;
            }
            if (statusFilters.length > 0) {
                if (!statusFilters.includes(item.status.toLowerCase())) return false;
            }
            return true;
        });

        // 7. Sort
        filtered.sort((a: any, b: any) => {
            if (sortBy === "oldest") {
                return a._recDateMs - b._recDateMs || a._slno - b._slno;
            }
            if (sortBy === "lastDate") {
                return a._endDateMs - b._endDateMs;
            }
            if (sortBy === "vacancies") {
                return b.vacancies - a.vacancies || b._recDateMs - a._recDateMs;
            }
            // default: latest first
            return b._recDateMs - a._recDateMs || b._slno - a._slno;
        });

        // 8. Paginate
        const totalItems = filtered.length;
        const totalPages = Math.max(1, Math.ceil(totalItems / limit));
        const offset = (page - 1) * limit;
        const paged = filtered
            .slice(offset, offset + limit)
            .map(({ _slno, _recDateMs, _endDateMs, qualificationKeys, ...clean }: any) => clean);

        return {
            success: true,
            data: paged,
            meta: {
                totalItems,
                itemCount: paged.length,
                itemsPerPage: limit,
                totalPages,
                currentPage: page,
            },
            filters,
        };
    },

    /**
     * Public recruitment landing page data by rid or custom slug.
     * Mirrors CodeIgniter User::index($pr) -> home_view.php.
     */
    getPublicRecruitment: async (identifier: string) => {
        const cleanId = String(identifier || "").trim();
        if (!cleanId) {
            const err: any = new Error("Recruitment identifier is required.");
            err.statusCode = 400;
            throw err;
        }

        const recRows = await AppDataSource.query(
            `SELECT rec_id, office_id, rid, rec_number, rec_date, rec_details,
                    public_url_generated, public_url_userdefined, start_date, end_date, published
             FROM office_recruitments
             WHERE rid = ? OR public_url_userdefined = ?
             ORDER BY (CASE WHEN rid = ? THEN 0 ELSE 1 END)
             LIMIT 1`,
            [cleanId, cleanId, cleanId]
        );

        if (!recRows || recRows.length === 0) {
            const err: any = new Error("Recruitment not found.");
            err.statusCode = 404;
            throw err;
        }

        const rec = recRows[0];
        const officeId = Number(rec.office_id);
        const recId = Number(rec.rec_id);
        const isPublished = rec.published === 1 || rec.published === true;

        let officeName = "";
        let headerText = "";
        try {
            const officeRows = await AppDataSource.query(
                `SELECT office_name FROM office_master WHERE office_id = ? LIMIT 1`,
                [officeId]
            );
            if (officeRows?.length) officeName = officeRows[0].office_name || "";
        } catch { /* ignore */ }
        try {
            const mdRows = await AppDataSource.query(
                `SELECT header_text FROM master_data WHERE office_id = ? LIMIT 1`,
                [officeId]
            );
            const rawHeader = String(mdRows?.[0]?.header_text || "").trim();
            if (rawHeader && rawHeader.toLowerCase() !== "please update your text") {
                headerText = rawHeader;
            }
        } catch { /* ignore */ }

        const posts = await AppDataSource.query(
            `SELECT post_code, post_name, total_vacancy, pay_band
             FROM post
             WHERE office_id = ? AND rec_id = ?
             ORDER BY post_code ASC`,
            [officeId, recId]
        );

        let links: any[] = [];
        if (isPublished) {
            const rawLinks = await AppDataSource.query(
                `SELECT
                    dl.sl,
                    COALESCE(NULLIF(dl.link_name, ''), dm.link_name, '') AS link_name,
                    COALESCE(NULLIF(dl.link, ''), dm.link, '') AS link,
                    COALESCE(NULLIF(dl.link_desc, ''), dm.link_desc, '') AS link_desc,
                    COALESCE(dl.link_enabled, dm.link_enabled, 1) AS link_enabled,
                    COALESCE(dl.enable_date, dm.enable_date) AS enable_date,
                    COALESCE(dl.stop_date, dm.stop_date) AS stop_date,
                    COALESCE(NULLIF(dl.link_icon, ''), dm.link_icon, 'fa fa-bullhorn') AS link_icon,
                    COALESCE(dl.is_file, 0) AS is_file
                 FROM dashboard_links dl
                 LEFT JOIN dash_links dm ON dl.sl = dm.sl
                 WHERE dl.office_id = ?
                   AND dl.rec_id = ?
                   AND COALESCE(dl.link_enabled, dm.link_enabled, 1) = 1
                 ORDER BY dl.sl ASC`,
                [officeId, recId]
            );

            // Filter by enable_date/stop_date window (mirrors home_view.php $is_active)
            const now = Date.now();
            links = (rawLinks || [])
                .filter((l: any) => {
                    const hasStart = Boolean(l.enable_date);
                    const hasStop = Boolean(l.stop_date);
                    if (!hasStart && !hasStop) return true;
                    const startOk = !hasStart || now >= new Date(l.enable_date).getTime();
                    const stopOk = !hasStop || now <= new Date(l.stop_date).getTime();
                    return startOk && stopOk;
                })
                .map((l: any) => ({
                    sl: Number(l.sl),
                    link_name: l.link_name || "",
                    link: l.link || "",
                    link_desc: l.link_desc || "",
                    link_icon: l.link_icon || "fa fa-bullhorn",
                    is_file: Number(l.is_file) === 1,
                }));
        }

        return {
            success: true,
            data: {
                office_name: officeName,
                header_text: headerText,
                is_published: isPublished,
                recruitment: {
                    rec_id: recId,
                    rid: rec.rid,
                    rec_number: rec.rec_number,
                    rec_date: rec.rec_date,
                    rec_details: rec.rec_details,
                    public_url_generated: buildUniqueRecruitmentPath(
                        rec.rid,
                        rec.public_url_generated,
                        rec.public_url_userdefined
                    ),
                    start_date: rec.start_date || null,
                    end_date: rec.end_date || null,
                    published: isPublished ? 1 : 0,
                },
                posts: (posts || []).map((p: any) => ({
                    post_code: Number(p.post_code),
                    post_name: p.post_name,
                    total_vacancy: Number(p.total_vacancy || 0),
                    pay_band: p.pay_band || "",
                })),
                links,
            },
        };
    },

    /**
     * Safely resolve a public dashboard link document ONLY if it belongs to a published recruitment
     * and an enabled dashboard_links row with is_file = 1.
     */
    resolvePublicDashboardLinkFile: async (identifier: string, filepath: string) => {
        const cleanId = String(identifier || "").trim();
        const cleanedPath = String(filepath || "").replace(/\\/g, "/").replace(/^\/+/, "");
        if (!cleanId || !cleanedPath || cleanedPath.includes("..")) {
            const err: any = new Error("Invalid file request.");
            err.statusCode = 400;
            throw err;
        }

        const rows = await AppDataSource.query(
            `SELECT r.office_id
             FROM office_recruitments r
             INNER JOIN dashboard_links dl
                ON dl.office_id = r.office_id
                AND dl.rec_id = r.rec_id
             WHERE (r.rid = ? OR r.public_url_userdefined = ?)
               AND r.published = 1
               AND dl.is_file = 1
               AND dl.link_enabled = 1
               AND dl.link = ?
             LIMIT 1`,
            [cleanId, cleanId, cleanedPath]
        );

        if (!rows || rows.length === 0) {
            const err: any = new Error("File not found or not publicly available.");
            err.statusCode = 404;
            throw err;
        }

        return RecruitmentService.resolveDashboardLinkFile(Number(rows[0].office_id), cleanedPath);
    }
};


