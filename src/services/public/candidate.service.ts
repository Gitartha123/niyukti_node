import * as fs from "fs";
import * as path from "path";
import * as jwt from "jsonwebtoken";
import { AppDataSource } from "../../config/data-source";
import { RecruitmentService } from "../private/recruitment.service";

const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");
const CANDIDATE_JWT_SECRET =
    process.env.CANDIDATE_JWT_SECRET ||
    process.env.JWT_SECRET ||
    "niyukti-candidate-session-secret";

export interface CandidateTokenPayload {
    office_id: number;
    rec_id: number;
    post_code: number;
    reg_no: number;
    rid: string;
    scope: "candidate";
}

const signCandidateToken = (payload: Omit<CandidateTokenPayload, "scope">): string => {
    return jwt.sign({ ...payload, scope: "candidate" }, CANDIDATE_JWT_SECRET, {
        expiresIn: "4h",
    });
};

export const verifyCandidateToken = (token: string): CandidateTokenPayload => {
    const decoded = jwt.verify(token, CANDIDATE_JWT_SECRET) as CandidateTokenPayload;
    if (!decoded || decoded.scope !== "candidate" || !decoded.reg_no || !decoded.rec_id) {
        const err: any = new Error("Invalid candidate session token.");
        err.statusCode = 401;
        throw err;
    }
    return decoded;
};

// Cache cand_info column metadata so every NOT NULL column gets a safe default
let candInfoColumnsCache: Array<{ COLUMN_NAME: string; DATA_TYPE: string; IS_NULLABLE: string }> | null = null;
const getCandInfoColumns = async () => {
    if (!candInfoColumnsCache) {
        candInfoColumnsCache = await AppDataSource.query(
            `SELECT COLUMN_NAME, DATA_TYPE, IS_NULLABLE
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'cand_info'
             ORDER BY ORDINAL_POSITION`
        );
    }
    return candInfoColumnsCache!;
};

const isNumericSqlType = (t: string) =>
    ["int", "bigint", "smallint", "mediumint", "tinyint", "decimal", "float", "double"].includes(
        t.toLowerCase()
    );

const detectFileMime = (buffer: Buffer, ext: string): string | null => {
    if (ext === "pdf") {
        return buffer.length >= 5 && buffer.subarray(0, 5).toString("ascii") === "%PDF-"
            ? "application/pdf"
            : null;
    }
    if (ext === "jpg" || ext === "jpeg") {
        return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
            ? "image/jpeg"
            : null;
    }
    if (ext === "png") {
        return buffer.length >= 8 &&
            buffer[0] === 0x89 &&
            buffer[1] === 0x50 &&
            buffer[2] === 0x4e &&
            buffer[3] === 0x47
            ? "image/png"
            : null;
    }
    return null;
};

const calculateAgeYears = (dobStr: string, refDateStr: string): number | null => {
    const dob = new Date(dobStr);
    const ref = new Date(refDateStr);
    if (isNaN(dob.getTime()) || isNaN(ref.getTime())) return null;
    let age = ref.getFullYear() - dob.getFullYear();
    const m = ref.getMonth() - dob.getMonth();
    if (m < 0 || (m === 0 && ref.getDate() < dob.getDate())) {
        age--;
    }
    return age;
};

const formatDateOnly = (val: any): string => {
    if (!val) return "";
    if (typeof val === "string" && /^\d{4}-\d{2}-\d{2}/.test(val)) return val.slice(0, 10);
    const d = new Date(val);
    return isNaN(d.getTime()) ? "" : d.toISOString().split("T")[0];
};

const formatDateTimeReadable = (val: any): string => {
    if (!val) return "";
    const d = new Date(val);
    if (isNaN(d.getTime())) return String(val);
    return d.toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

export const CandidateService = {
    /**
     * Resolve recruitment by rid or custom slug and optionally enforce published + active date window.
     */
    resolveRecruitment: async (identifier: string, requireOpenWindow = false) => {
        const cleanId = String(identifier || "").trim();
        const rows = await AppDataSource.query(
            `SELECT rec_id, office_id, rid, rec_number, rec_date, rec_details,
                    start_date, end_date, published
             FROM office_recruitments
             WHERE rid = ? OR public_url_userdefined = ?
             ORDER BY (CASE WHEN rid = ? THEN 0 ELSE 1 END)
             LIMIT 1`,
            [cleanId, cleanId, cleanId]
        );
        if (!rows || rows.length === 0) {
            const err: any = new Error("Recruitment not found.");
            err.statusCode = 404;
            throw err;
        }
        const rec = rows[0];
        const isPublished = rec.published === 1 || rec.published === true;
        if (requireOpenWindow) {
            if (!isPublished) {
                const err: any = new Error("This recruitment is not published yet.");
                err.statusCode = 403;
                throw err;
            }
            const now = Date.now();
            if (rec.start_date && now < new Date(rec.start_date).getTime()) {
                const err: any = new Error(
                    `Online application has not started yet. Opens on ${formatDateTimeReadable(rec.start_date)}.`
                );
                err.statusCode = 403;
                throw err;
            }
            if (rec.end_date && now > new Date(rec.end_date).getTime()) {
                const err: any = new Error(
                    `Online application window closed on ${formatDateTimeReadable(rec.end_date)}.`
                );
                err.statusCode = 403;
                throw err;
            }
        }
        return {
            rec_id: Number(rec.rec_id),
            office_id: Number(rec.office_id),
            rid: String(rec.rid),
            rec_number: rec.rec_number,
            rec_details: rec.rec_details,
            start_date: rec.start_date,
            end_date: rec.end_date,
            published: isPublished ? 1 : 0,
        };
    },

    /**
     * Step 1 (Candidate): List posts for a recruitment (mirrors Cand_info::post_select)
     */
    getPosts: async (identifier: string) => {
        const rec = await CandidateService.resolveRecruitment(identifier, true);
        let officeName = "";
        try {
            const oRows = await AppDataSource.query(
                `SELECT office_name FROM office_master WHERE office_id = ? LIMIT 1`,
                [rec.office_id]
            );
            officeName = oRows?.[0]?.office_name || "";
        } catch { /* ignore */ }

        const posts = await AppDataSource.query(
            `SELECT post_code, post_name, total_vacancy, pay_band
             FROM post
             WHERE office_id = ? AND rec_id = ?
             ORDER BY post_code ASC`,
            [rec.office_id, rec.rec_id]
        );

        return {
            success: true,
            data: {
                office_name: officeName,
                recruitment: rec,
                posts: (posts || []).map((p: any) => ({
                    post_code: Number(p.post_code),
                    post_name: p.post_name,
                    total_vacancy: Number(p.total_vacancy || 0),
                    pay_band: p.pay_band || "",
                })),
            },
        };
    },

    /**
     * Step 2 (Candidate): Instruction page for selected post (mirrors Cand_info::instruction)
     */
    getInstructions: async (identifier: string, postCode: number) => {
        const rec = await CandidateService.resolveRecruitment(identifier, true);
        const instRows = await AppDataSource.query(
            `SELECT instruction FROM instruction_page
             WHERE office_id = ? AND rec_id = ? AND (post_code = ? OR post_code = 0)
             ORDER BY (CASE WHEN post_code = ? THEN 0 ELSE 1 END), ipage_id DESC
             LIMIT 1`,
            [rec.office_id, rec.rec_id, postCode, postCode]
        );

        let html = String(instRows?.[0]?.instruction || "");

        // Build replacement tokens matching Cand_info::instruction()
        const docs = await AppDataSource.query(
            `SELECT COALESCE(pd.docdisplay, dn.doc_display, pd.docname) AS doc_display
             FROM postdoc_maping pd
             LEFT JOIN doc_name dn ON pd.docname = dn.docname
             WHERE pd.office_id = ? AND pd.post_code = ?
             ORDER BY pd.slno ASC`,
            [rec.office_id, postCode]
        );
        const docListHtml =
            "<ul>" +
            (docs || []).map((d: any) => `<li>${d.doc_display}</li>`).join("") +
            "</ul>";

        const ages = await AppDataSource.query(
            `SELECT category, age_min, age_max, fee FROM post_category_age
             WHERE office_id = ? AND post_code = ?
             ORDER BY pc_id ASC`,
            [rec.office_id, postCode]
        );
        const ageDetailsHtml =
            `<table border="1" cellpadding="6" cellspacing="0" style="width:100%;border-collapse:collapse;">` +
            `<thead><tr><th>Category</th><th>Min Age</th><th>Max Age</th><th>Fee</th></tr></thead><tbody>` +
            (ages || [])
                .map(
                    (a: any) =>
                        `<tr><td>${a.category}</td><td>${a.age_min}</td><td>${a.age_max}</td><td>₹${a.fee ?? 0}</td></tr>`
                )
                .join("") +
            `</tbody></table>`;

        html = html
            .replace(/<<\$doc_list>>|&lt;&lt;\$doc_list&gt;&gt;/gi, docListHtml)
            .replace(/<<\$age_details>>|&lt;&lt;\$age_details&gt;&gt;/gi, ageDetailsHtml)
            .replace(/<<\$from_date>>|&lt;&lt;\$from_date&gt;&gt;/gi, formatDateTimeReadable(rec.start_date))
            .replace(/<<\$to_date>>|&lt;&lt;\$to_date&gt;&gt;/gi, formatDateTimeReadable(rec.end_date));

        const postRows = await AppDataSource.query(
            `SELECT post_code, post_name, total_vacancy, pay_band FROM post
             WHERE office_id = ? AND rec_id = ? AND post_code = ? LIMIT 1`,
            [rec.office_id, rec.rec_id, postCode]
        );

        return {
            success: true,
            data: {
                recruitment: rec,
                post: postRows?.[0] || null,
                instruction_html: html,
                documents: docs || [],
                age_categories: ages || [],
            },
        };
    },

    /**
     * Reuse existing dynamic form schema builder (sections, fields, dropdowns, qualifications, experience, documents)
     */
    getFormSchema: async (identifier: string, postCode: number) => {
        const rec = await CandidateService.resolveRecruitment(identifier, true);
        return RecruitmentService.getApplicationPreview(rec.office_id, rec.rec_id, postCode);
    },

    /**
     * Helper to filter documents by field_dependancy (mirrors Cand_upload::getdoclist)
     */
    getApplicableDocuments: async (officeId: number, postCode: number, candInfo: Record<string, any>) => {
        const docs = await AppDataSource.query(
            `SELECT pd.slno, pd.docname, COALESCE(pd.docdisplay, dn.doc_display, pd.docname) AS doc_display,
                    pd.mendatory, pd.doc_size, pd.field_dependancy
             FROM postdoc_maping pd
             LEFT JOIN doc_name dn ON pd.docname = dn.docname
             WHERE pd.office_id = ? AND pd.post_code = ?
             ORDER BY pd.slno ASC`,
            [officeId, postCode]
        );

        const filtered: any[] = [];
        for (const doc of docs || []) {
            const depField = String(doc.field_dependancy || "").trim();
            if (!depField) {
                filtered.push(doc);
                continue;
            }
            const candVal = candInfo?.[depField];
            if (candVal === undefined || candVal === null || String(candVal).trim() === "") {
                continue;
            }
            // Check drp_values table if field is a dropdown dependency
            const drpRows = await AppDataSource.query(
                `SELECT dependent_value FROM drp_values
                 WHERE office_id = ? AND post_code = ? AND doc_name = ? AND dependent_field = ?`,
                [officeId, postCode, doc.docname, depField]
            );
            if (drpRows && drpRows.length > 0) {
                const allowed = drpRows.map((r: any) => String(r.dependent_value).toLowerCase());
                if (!allowed.includes(String(candVal).toLowerCase())) {
                    continue;
                }
            }
            filtered.push(doc);
        }
        return filtered;
    },

    /**
     * Step 3 (Candidate): Save Basic Info -> generate unique 6-digit reg_no & issue candidate JWT
     * Mirrors Cand_info::add()
     */
    saveBasicInfo: async (
        identifier: string,
        postCode: number,
        inputFields: Record<string, any>,
        mobileConfirm?: string,
        emailConfirm?: string,
        existingToken?: CandidateTokenPayload
    ) => {
        const rec = await CandidateService.resolveRecruitment(identifier, true);

        // Fetch configured enabled fields for this post
        const schemaRes = await RecruitmentService.getApplicationPreview(rec.office_id, rec.rec_id, postCode);
        const configuredFields = schemaRes.data.fields || [];

        if (!schemaRes.data.selected_post || schemaRes.data.selected_post.post_code !== postCode) {
            const err: any = new Error("Selected post does not belong to this recruitment.");
            err.statusCode = 400;
            throw err;
        }

        // Check if updating an already completed application
        let regNo = existingToken && existingToken.rec_id === rec.rec_id && existingToken.office_id === rec.office_id
            ? existingToken.reg_no
            : 0;
        if (regNo > 0) {
            const cpRows = await AppDataSource.query(
                `SELECT application_completed FROM cand_payment
                 WHERE office_id = ? AND rec_id = ? AND reg_no = ? LIMIT 1`,
                [rec.office_id, rec.rec_id, regNo]
            );
            if (cpRows?.length && Number(cpRows[0].application_completed) === 1) {
                const err: any = new Error("Application is already submitted and cannot be modified.");
                err.statusCode = 400;
                throw err;
            }
        }

        // Validate mandatory fields
        const fieldErrors: Record<string, string> = {};
        for (const f of configuredFields) {
            const val = inputFields[f.fieldname];
            const strVal = val === undefined || val === null ? "" : String(val).trim();
            if (f.mendatory) {
                if (!f.field_dependancy) {
                    if (!strVal) fieldErrors[f.fieldname] = `${f.fieldlabel} is required.`;
                } else {
                    const depVal = String(inputFields[f.field_dependancy] || "").trim();
                    if (depVal && depVal.toUpperCase() !== "N" && depVal !== "0" && !strVal) {
                        fieldErrors[f.fieldname] = `${f.fieldlabel} is required.`;
                    }
                }
            }
            if (f.fieldname === "mobile" && strVal) {
                if (!/^\d{10}$/.test(strVal)) {
                    fieldErrors.mobile = "Mobile number must be 10 digits.";
                } else if (mobileConfirm !== undefined && mobileConfirm.trim() !== strVal) {
                    fieldErrors.mobile_confirm = "Mobile numbers do not match.";
                }
            }
            if (f.fieldname === "email" && strVal) {
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(strVal)) {
                    fieldErrors.email = "Please enter a valid email address.";
                } else if (emailConfirm !== undefined && emailConfirm.trim().toLowerCase() !== strVal.toLowerCase()) {
                    fieldErrors.email_confirm = "Email addresses do not match.";
                }
            }
        }

        // Age cutoff check matching Cand_info::age_chk / post_category_age
        if (inputFields.dob && inputFields.community) {
            const cutRows = await AppDataSource.query(
                `SELECT cdate FROM age_cutoffdate WHERE office_id = ? AND post_code = ? LIMIT 1`,
                [rec.office_id, postCode]
            );
            const ageRows = await AppDataSource.query(
                `SELECT age_min, age_max FROM post_category_age
                 WHERE office_id = ? AND post_code = ? AND category = ? LIMIT 1`,
                [rec.office_id, postCode, String(inputFields.community)]
            );
            if (cutRows?.length && cutRows[0].cdate && ageRows?.length) {
                const age = calculateAgeYears(String(inputFields.dob), formatDateOnly(cutRows[0].cdate));
                const minAge = Number(ageRows[0].age_min);
                const maxAge = Number(ageRows[0].age_max);
                if (age !== null && (age < minAge || age > maxAge)) {
                    fieldErrors.dob = `As of ${formatDateOnly(cutRows[0].cdate)}, your age (${age} yrs) must be between ${minAge} and ${maxAge} years for category ${inputFields.community}.`;
                }
            }
        }

        // Duplicate mobile check for same post (mirrors Cand_info::mbchk)
        if (inputFields.mobile && !fieldErrors.mobile) {
            const dupRows = await AppDataSource.query(
                `SELECT reg_no FROM cand_info
                 WHERE office_id = ? AND rec_id = ? AND post_code = ? AND mobile = ? AND reg_no != ?
                 LIMIT 1`,
                [rec.office_id, rec.rec_id, postCode, String(inputFields.mobile).trim(), regNo]
            );
            if (dupRows && dupRows.length > 0) {
                fieldErrors.mobile = "An application with this mobile number already exists for this post.";
            }
        }

        if (Object.keys(fieldErrors).length > 0) {
            const err: any = new Error("Please fix the highlighted validation errors.");
            err.statusCode = 400;
            err.fieldErrors = fieldErrors;
            throw err;
        }

        // Generate unique 6-digit reg_no (mirrors Cand_info.php mt_rand(100001, 999999))
        let isNew = false;
        if (!regNo) {
            isNew = true;
            for (let attempt = 0; attempt < 30; attempt++) {
                const candidateRn = Math.floor(100001 + Math.random() * 899999);
                const exists = await AppDataSource.query(
                    `SELECT reg_no FROM cand_info WHERE reg_no = ? LIMIT 1`,
                    [candidateRn]
                );
                if (!exists || exists.length === 0) {
                    regNo = candidateRn;
                    break;
                }
            }
            if (!regNo) {
                const err: any = new Error("Unable to generate a unique Registration No. Please retry.");
                err.statusCode = 500;
                throw err;
            }
        }

        const columns = await getCandInfoColumns();
        const colNames = new Set(columns.map((c) => c.COLUMN_NAME));
        const rowData: Record<string, any> = {};

        if (isNew) {
            const maxCidRows = await AppDataSource.query(
                `SELECT COALESCE(MAX(cand_id), 0) AS max_id FROM cand_info`
            );
            const nextCandId = Number(maxCidRows?.[0]?.max_id || 0) + 1;
            rowData.cand_id = nextCandId;
        }

        for (const col of columns) {
            const name = col.COLUMN_NAME;
            if (name === "cand_id") continue;
            if (name === "office_id") {
                rowData[name] = rec.office_id;
            } else if (name === "rec_id") {
                rowData[name] = rec.rec_id;
            } else if (name === "post_code") {
                rowData[name] = postCode;
            } else if (name === "reg_no") {
                rowData[name] = regNo;
            } else if (name === "entry_time") {
                rowData[name] = new Date();
            } else if (name === "payment_done") {
                if (isNew) rowData[name] = 0;
            } else if (Object.prototype.hasOwnProperty.call(inputFields, name)) {
                const raw = inputFields[name];
                if (col.DATA_TYPE === "date") {
                    rowData[name] = raw ? formatDateOnly(raw) : (col.IS_NULLABLE === "YES" ? null : "1970-01-01");
                } else if (isNumericSqlType(col.DATA_TYPE)) {
                    const num = raw === "" || raw === null || raw === undefined ? 0 : Number(raw);
                    rowData[name] = isNaN(num) ? 0 : num;
                } else {
                    const s = raw === null || raw === undefined ? "" : String(raw).trim();
                    rowData[name] = s;
                }
            } else if (isNew) {
                if (col.IS_NULLABLE === "YES") {
                    rowData[name] = null;
                } else if (col.DATA_TYPE === "date") {
                    rowData[name] = "1970-01-01";
                } else if (isNumericSqlType(col.DATA_TYPE)) {
                    rowData[name] = 0;
                } else {
                    rowData[name] = "";
                }
            }
        }

        if (isNew) {
            const keys = Object.keys(rowData).filter((k) => colNames.has(k));
            const placeholders = keys.map(() => "?").join(", ");
            await AppDataSource.query(
                `INSERT INTO cand_info (${keys.join(", ")}) VALUES (${placeholders})`,
                keys.map((k) => rowData[k])
            );
        } else {
            const keys = Object.keys(rowData).filter(
                (k) => colNames.has(k) && !["cand_id", "reg_no", "office_id", "rec_id"].includes(k)
            );
            const setClause = keys.map((k) => `${k} = ?`).join(", ");
            await AppDataSource.query(
                `UPDATE cand_info SET ${setClause} WHERE office_id = ? AND rec_id = ? AND reg_no = ?`,
                [...keys.map((k) => rowData[k]), rec.office_id, rec.rec_id, regNo]
            );
        }

        const token = signCandidateToken({
            office_id: rec.office_id,
            rec_id: rec.rec_id,
            post_code: postCode,
            reg_no: regNo,
            rid: rec.rid,
        });

        return {
            success: true,
            message: isNew
                ? `Basic info saved. Your Registration No. is ${regNo}.`
                : "Basic info updated successfully.",
            data: {
                reg_no: regNo,
                post_code: postCode,
                candidate_token: token,
                experience_step: schemaRes.data.experience_step,
                experience_mandetory: schemaRes.data.experience_mandetory,
            },
        };
    },

    /**
     * Load full saved application state for an authenticated candidate session
     */
    getApplicationState: async (token: CandidateTokenPayload) => {
        const candRows = await AppDataSource.query(
            `SELECT * FROM cand_info WHERE office_id = ? AND rec_id = ? AND reg_no = ? LIMIT 1`,
            [token.office_id, token.rec_id, token.reg_no]
        );
        if (!candRows || candRows.length === 0) {
            const err: any = new Error("Candidate application not found.");
            err.statusCode = 404;
            throw err;
        }
        const candInfo = candRows[0];
        if (candInfo.dob) candInfo.dob = formatDateOnly(candInfo.dob);

        const quals = await AppDataSource.query(
            `SELECT * FROM cand_qualification WHERE office_id = ? AND reg_no = ? ORDER BY sl_no ASC`,
            [token.office_id, token.reg_no]
        );

        const exps = await AppDataSource.query(
            `SELECT * FROM cand_experience WHERE office_id = ? AND reg_no = ? ORDER BY sl_no ASC`,
            [token.office_id, token.reg_no]
        );

        const uploads = await AppDataSource.query(
            `SELECT field_name, file_path, c_date FROM doc_uploads WHERE office_id = ? AND reg_no = ?`,
            [token.office_id, token.reg_no]
        );

        const payRows = await AppDataSource.query(
            `SELECT application_completed, challan_amount, c_date FROM cand_payment
             WHERE office_id = ? AND rec_id = ? AND reg_no = ? LIMIT 1`,
            [token.office_id, token.rec_id, token.reg_no]
        );

        const applicableDocs = await CandidateService.getApplicableDocuments(
            token.office_id,
            token.post_code,
            candInfo
        );

        return {
            success: true,
            data: {
                reg_no: token.reg_no,
                post_code: Number(candInfo.post_code),
                cand_info: candInfo,
                qualifications: quals || [],
                experiences: exps || [],
                uploads: uploads || [],
                applicable_documents: applicableDocs.map((d: any) => ({
                    slno: Number(d.slno),
                    docname: d.docname,
                    doc_display: d.doc_display || d.docname,
                    mendatory: Number(d.mendatory) === 1 || d.mendatory === true,
                    doc_size: Number(d.doc_size || 0),
                })),
                application_completed: Number(payRows?.[0]?.application_completed || 0) === 1,
                fee_amount: payRows?.[0]?.challan_amount ?? null,
                submitted_at: payRows?.[0]?.c_date || null,
            },
        };
    },

    /**
     * Step 4 (Candidate): Save Educational Qualifications (mirrors Cand_qualification::add)
     */
    saveQualifications: async (
        token: CandidateTokenPayload,
        qualifications: Array<{
            q_name: string;
            board?: string;
            institution_name?: string;
            subjects?: string;
            yr_passing?: string | number;
            class?: string | number;
            percent?: string | number;
            duration?: string | number;
        }>
    ) => {
        await CandidateService.resolveRecruitment(token.rid, true);

        const configured = await AppDataSource.query(
            `SELECT pq.q_name, COALESCE(qn.q_displayname, pq.q_name) AS q_displayname, pq.slno, pq.mendatory
             FROM postqualification_maping pq
             LEFT JOIN qualification_name qn ON pq.q_name = qn.q_name
             WHERE pq.office_id = ? AND pq.post_code = ?
             ORDER BY pq.slno ASC`,
            [token.office_id, token.post_code]
        );

        const inputMap = new Map(qualifications.map((q) => [q.q_name.toLowerCase(), q]));
        const fieldErrors: Record<string, string> = {};
        const toInsert: any[] = [];

        for (let i = 0; i < (configured || []).length; i++) {
            const cfg = configured[i];
            const isMand = Number(cfg.mendatory) === 1 || cfg.mendatory === true;
            const isDiploma = String(cfg.q_name).toLowerCase() === "diploma";
            const item = inputMap.get(String(cfg.q_name).toLowerCase());

            if (isDiploma) {
                const inst = String(item?.institution_name || "").trim();
                const dur = String(item?.duration || "").trim();
                const yr = String(item?.yr_passing || "").trim();
                const hasAny = Boolean(inst || dur || yr);
                if (isMand || hasAny) {
                    if (!inst) fieldErrors[`${cfg.q_name}_institution_name`] = `${cfg.q_displayname}: Institution name is required.`;
                    if (!dur || isNaN(Number(dur)) || Number(dur) <= 0)
                        fieldErrors[`${cfg.q_name}_duration`] = `${cfg.q_displayname}: Valid duration (months) is required.`;
                    if (!/^\d{4}$/.test(yr))
                        fieldErrors[`${cfg.q_name}_yr_passing`] = `${cfg.q_displayname}: 4-digit passing year is required.`;
                    else {
                        toInsert.push({
                            sl_no: i + 1,
                            course_name: cfg.q_name,
                            board: "",
                            institution_name: inst.slice(0, 50),
                            subjects: "",
                            yr_passing: Number(yr),
                            class: 0,
                            percent: 0,
                            duration: Number(dur),
                        });
                    }
                }
            } else {
                const board = String(item?.board || "").trim();
                const yr = String(item?.yr_passing || "").trim();
                const cls = String(item?.class || "").trim();
                const pct = String(item?.percent || "").trim();
                const hasAny = Boolean(board || yr || cls || pct);
                if (isMand || hasAny) {
                    if (!board) fieldErrors[`${cfg.q_name}_board`] = `${cfg.q_displayname}: Board/University is required.`;
                    if (!/^\d{4}$/.test(yr)) fieldErrors[`${cfg.q_name}_yr_passing`] = `${cfg.q_displayname}: 4-digit passing year is required.`;
                    if (!["1", "2", "3"].includes(cls)) fieldErrors[`${cfg.q_name}_class`] = `${cfg.q_displayname}: Division/Class is required.`;
                    if (!pct || isNaN(Number(pct)) || Number(pct) < 1 || Number(pct) > 100)
                        fieldErrors[`${cfg.q_name}_percent`] = `${cfg.q_displayname}: Percentage must be between 1 and 100.`;
                    else {
                        toInsert.push({
                            sl_no: i + 1,
                            course_name: cfg.q_name,
                            board: board.slice(0, 50),
                            institution_name: "",
                            subjects: String(item?.subjects || "").slice(0, 100),
                            yr_passing: Number(yr),
                            class: Number(cls),
                            percent: Number(pct),
                            duration: 0,
                        });
                    }
                }
            }
        }

        if (Object.keys(fieldErrors).length > 0) {
            const err: any = new Error("Please complete all required qualification fields.");
            err.statusCode = 400;
            err.fieldErrors = fieldErrors;
            throw err;
        }

        await AppDataSource.query(
            `DELETE FROM cand_qualification WHERE office_id = ? AND reg_no = ?`,
            [token.office_id, token.reg_no]
        );

        for (const row of toInsert) {
            await AppDataSource.query(
                `INSERT INTO cand_qualification
                    (office_id, rec_id, post_code, sl_no, reg_no, board, course_name, institution_name, subjects, yr_passing, class, percent, duration, percent_original)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    token.office_id,
                    token.rec_id,
                    token.post_code,
                    row.sl_no,
                    token.reg_no,
                    row.board,
                    row.course_name,
                    row.institution_name,
                    row.subjects,
                    row.yr_passing,
                    row.class,
                    row.percent,
                    row.duration,
                    row.percent,
                ]
            );
        }

        return { success: true, message: "Qualifications saved successfully." };
    },

    /**
     * Step 5 (Candidate): Add / Update Experience row (mirrors Cand_experience::add)
     */
    saveExperience: async (
        token: CandidateTokenPayload,
        payload: { sl_no?: number; duration: number; institution: string; nature_of_work: string }
    ) => {
        await CandidateService.resolveRecruitment(token.rid, true);
        if (payload.sl_no && Number(payload.sl_no) > 0) {
            await AppDataSource.query(
                `UPDATE cand_experience
                 SET duration = ?, institution = ?, nature_of_work = ?
                 WHERE office_id = ? AND reg_no = ? AND sl_no = ?`,
                [
                    Number(payload.duration),
                    payload.institution.trim(),
                    payload.nature_of_work.trim(),
                    token.office_id,
                    token.reg_no,
                    Number(payload.sl_no),
                ]
            );
        } else {
            const maxRows = await AppDataSource.query(
                `SELECT COALESCE(MAX(sl_no), 0) AS max_sl FROM cand_experience WHERE reg_no = ?`,
                [token.reg_no]
            );
            const nextSl = Number(maxRows?.[0]?.max_sl || 0) + 1;
            await AppDataSource.query(
                `INSERT INTO cand_experience (office_id, rec_id, post_code, sl_no, reg_no, duration, institution, nature_of_work)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    token.office_id,
                    token.rec_id,
                    token.post_code,
                    nextSl,
                    token.reg_no,
                    Number(payload.duration),
                    payload.institution.trim(),
                    payload.nature_of_work.trim(),
                ]
            );
        }
        return { success: true, message: "Experience saved successfully." };
    },

    deleteExperience: async (token: CandidateTokenPayload, slNo: number) => {
        await AppDataSource.query(
            `DELETE FROM cand_experience WHERE office_id = ? AND reg_no = ? AND sl_no = ?`,
            [token.office_id, token.reg_no, slNo]
        );
        return { success: true, message: "Experience removed." };
    },

    /**
     * Step 6 (Candidate): Upload Document (mirrors Cand_upload::upload)
     */
    uploadDocument: async (
        token: CandidateTokenPayload,
        fieldName: string,
        fileName: string,
        fileData: string
    ) => {
        await CandidateService.resolveRecruitment(token.rid, true);
        const cleanField = fieldName.trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
        const ext = path.extname(fileName || "").replace(".", "").toLowerCase();

        const isPhotoOrSign = cleanField === "photo" || cleanField === "signature";
        const allowed = isPhotoOrSign ? ["jpg", "jpeg", "png"] : ["jpg", "jpeg", "png", "pdf"];
        if (!allowed.includes(ext)) {
            const err: any = new Error(
                `Invalid file type for ${cleanField}. Allowed: ${allowed.join(", ").toUpperCase()}.`
            );
            err.statusCode = 400;
            throw err;
        }

        // Lookup max size from postdoc_maping (matching docupload_view_preview.php)
        let maxKb = 200;
        if (cleanField === "photo") maxKb = 50;
        else if (cleanField === "signature") maxKb = 30;
        else {
            const docRows = await AppDataSource.query(
                `SELECT doc_size FROM postdoc_maping WHERE office_id = ? AND post_code = ? AND docname = ? LIMIT 1`,
                [token.office_id, token.post_code, cleanField]
            );
            if (docRows?.length && Number(docRows[0].doc_size) > 0) {
                maxKb = Number(docRows[0].doc_size);
            }
        }

        const base64Payload = fileData.includes(",") ? fileData.split(",")[1] : fileData;
        const buffer = Buffer.from(base64Payload, "base64");
        if (buffer.length < 50) {
            const err: any = new Error("Uploaded file is empty or too small.");
            err.statusCode = 400;
            throw err;
        }
        if (buffer.length > maxKb * 1024) {
            const err: any = new Error(`File exceeds maximum allowed size of ${maxKb} KB.`);
            err.statusCode = 400;
            throw err;
        }
        if (!detectFileMime(buffer, ext)) {
            const err: any = new Error("File content does not match its declared extension.");
            err.statusCode = 400;
            throw err;
        }

        const targetDir = path.resolve(UPLOADS_ROOT, String(token.office_id), "uploads", String(token.reg_no));
        if (!targetDir.startsWith(UPLOADS_ROOT + path.sep)) {
            const err: any = new Error("Invalid upload path.");
            err.statusCode = 400;
            throw err;
        }
        fs.mkdirSync(targetDir, { recursive: true });
        const storedName = `${cleanField}.${ext}`;
        fs.writeFileSync(path.join(targetDir, storedName), buffer);

        await AppDataSource.query(
            `INSERT INTO doc_uploads (office_id, rec_id, post_code, reg_no, field_name, file_path, reupload, profile_photo, profile_id)
             VALUES (?, ?, ?, ?, ?, ?, 0, 0, 0)
             ON DUPLICATE KEY UPDATE file_path = VALUES(file_path), c_date = CURRENT_TIMESTAMP`,
            [token.office_id, token.rec_id, token.post_code, token.reg_no, cleanField, storedName]
        );

        return {
            success: true,
            message: `${cleanField} uploaded successfully.`,
            data: { field_name: cleanField, file_path: storedName },
        };
    },

    resolveCandidateDocumentFile: async (token: CandidateTokenPayload, fieldName: string) => {
        const rows = await AppDataSource.query(
            `SELECT file_path FROM doc_uploads WHERE office_id = ? AND reg_no = ? AND field_name = ? LIMIT 1`,
            [token.office_id, token.reg_no, fieldName]
        );
        if (!rows?.length || !rows[0].file_path) {
            const err: any = new Error("Document not found.");
            err.statusCode = 404;
            throw err;
        }
        const stored = String(rows[0].file_path);
        const officeRoot = path.resolve(UPLOADS_ROOT, String(token.office_id));
        const fullPath = stored.includes("/")
            ? path.resolve(UPLOADS_ROOT, stored)
            : path.resolve(officeRoot, "uploads", String(token.reg_no), stored);

        if (!fullPath.startsWith(officeRoot + path.sep) || !fs.existsSync(fullPath)) {
            const err: any = new Error("Document file missing.");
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
     * Step 7 (Candidate): Final Submit (validates mandatory experience & docs, writes cand_payment)
     */
    submitApplication: async (token: CandidateTokenPayload) => {
        await CandidateService.resolveRecruitment(token.rid, true);

        const candRows = await AppDataSource.query(
            `SELECT * FROM cand_info WHERE office_id = ? AND rec_id = ? AND reg_no = ? LIMIT 1`,
            [token.office_id, token.rec_id, token.reg_no]
        );
        if (!candRows?.length) {
            const err: any = new Error("Candidate info not found.");
            err.statusCode = 404;
            throw err;
        }
        const cand = candRows[0];

        // Check mandatory experience if configured
        const expCfg = await AppDataSource.query(
            `SELECT experience, mandetory FROM post_experience
             WHERE office_id = ? AND rec_id = ? AND post_code = ? LIMIT 1`,
            [token.office_id, token.rec_id, token.post_code]
        );
        if (expCfg?.length && Number(expCfg[0].experience) === 1 && Number(expCfg[0].mandetory) === 1) {
            const exps = await AppDataSource.query(
                `SELECT COUNT(*) AS cnt FROM cand_experience WHERE office_id = ? AND reg_no = ?`,
                [token.office_id, token.reg_no]
            );
            if (Number(exps?.[0]?.cnt || 0) === 0) {
                const err: any = new Error("At least one work experience entry is mandatory for this post.");
                err.statusCode = 400;
                throw err;
            }
        }

        // Check mandatory documents
        const applicableDocs = await CandidateService.getApplicableDocuments(
            token.office_id,
            token.post_code,
            cand
        );
        const uploadedRows = await AppDataSource.query(
            `SELECT field_name FROM doc_uploads WHERE office_id = ? AND reg_no = ?`,
            [token.office_id, token.reg_no]
        );
        const uploadedSet = new Set((uploadedRows || []).map((r: any) => String(r.field_name).toLowerCase()));
        const missingDocs = applicableDocs
            .filter((d: any) => Number(d.mendatory) === 1 && !uploadedSet.has(String(d.docname).toLowerCase()))
            .map((d: any) => d.doc_display || d.docname);

        if (missingDocs.length > 0) {
            const err: any = new Error(`Please upload mandatory document(s): ${missingDocs.join(", ")}`);
            err.statusCode = 400;
            throw err;
        }

        // Look up fee from post_category_age
        let feeAmount = 0;
        if (cand.community) {
            const feeRows = await AppDataSource.query(
                `SELECT fee FROM post_category_age
                 WHERE office_id = ? AND post_code = ? AND category = ? LIMIT 1`,
                [token.office_id, token.post_code, String(cand.community)]
            );
            if (feeRows?.length) feeAmount = Number(feeRows[0].fee || 0);
        }

        await AppDataSource.query(
            `INSERT INTO cand_payment (office_id, rec_id, post_code, reg_no, challan_amount, application_completed, c_date)
             VALUES (?, ?, ?, ?, ?, 1, CURRENT_TIMESTAMP)
             ON DUPLICATE KEY UPDATE challan_amount = VALUES(challan_amount), application_completed = 1, c_date = CURRENT_TIMESTAMP`,
            [token.office_id, token.rec_id, token.post_code, token.reg_no, feeAmount]
        );

        await AppDataSource.query(
            `UPDATE cand_info SET payment_done = 1 WHERE office_id = ? AND rec_id = ? AND reg_no = ?`,
            [token.office_id, token.rec_id, token.reg_no]
        );

        return {
            success: true,
            message: "Application submitted successfully!",
            data: {
                reg_no: token.reg_no,
                fee_amount: feeAmount,
                application_completed: true,
            },
        };
    },

    /**
     * Candidate lookup for Resume / Re-Print / Admit Card (mirrors Home::data_complete / printapp / check_admit)
     */
    lookupCandidate: async (
        identifier: string,
        regNo: number,
        dob: string,
        mobile: string,
        purpose: "resume" | "print" | "admit"
    ) => {
        const rec = await CandidateService.resolveRecruitment(identifier, purpose === "resume");
        const formattedDob = formatDateOnly(dob);

        const rows = await AppDataSource.query(
            `SELECT * FROM cand_info
             WHERE office_id = ? AND rec_id = ? AND reg_no = ? AND mobile = ? AND dob = ?
             LIMIT 1`,
            [rec.office_id, rec.rec_id, regNo, mobile.trim(), formattedDob]
        );
        if (!rows || rows.length === 0) {
            const err: any = new Error("Information provided by you does not match our records.");
            err.statusCode = 404;
            throw err;
        }
        const cand = rows[0];
        const cpRows = await AppDataSource.query(
            `SELECT application_completed FROM cand_payment
             WHERE office_id = ? AND rec_id = ? AND reg_no = ? LIMIT 1`,
            [rec.office_id, rec.rec_id, regNo]
        );
        const completed = Number(cpRows?.[0]?.application_completed || 0) === 1;

        if (purpose === "resume" && completed) {
            const err: any = new Error("Application already completed. You can print your application instead.");
            err.statusCode = 400;
            throw err;
        }
        if (purpose === "print" && !completed) {
            const err: any = new Error("Application not completed yet. Please complete your application first.");
            err.statusCode = 400;
            throw err;
        }

        const token = signCandidateToken({
            office_id: rec.office_id,
            rec_id: rec.rec_id,
            post_code: Number(cand.post_code),
            reg_no: regNo,
            rid: rec.rid,
        });

        return {
            success: true,
            data: {
                candidate_token: token,
                reg_no: regNo,
                post_code: Number(cand.post_code),
                name: cand.name,
                application_completed: completed,
            },
        };
    },

    /**
     * Load Acknowledgement slip populated with real candidate values (mirrors Home::generate)
     */
    getAcknowledgement: async (token: CandidateTokenPayload) => {
        const state = (await CandidateService.getApplicationState(token)).data;
        const cand = state.cand_info;

        let officeName = "";
        let officeAddress = "";
        try {
            const oRows = await AppDataSource.query(
                `SELECT office_name, office_address FROM office_master WHERE office_id = ? LIMIT 1`,
                [token.office_id]
            );
            officeName = oRows?.[0]?.office_name || "";
            officeAddress = oRows?.[0]?.office_address || "";
        } catch { /* ignore */ }

        const recRows = await AppDataSource.query(
            `SELECT rid, rec_number, rec_date, rec_details FROM office_recruitments
             WHERE office_id = ? AND rec_id = ? LIMIT 1`,
            [token.office_id, token.rec_id]
        );
        const rec = recRows?.[0] || {};

        const postRows = await AppDataSource.query(
            `SELECT post_name, pay_band, total_vacancy FROM post
             WHERE office_id = ? AND post_code = ? LIMIT 1`,
            [token.office_id, token.post_code]
        );
        const post = postRows?.[0] || {};

        const quals = await AppDataSource.query(
            `SELECT cq.*, COALESCE(qn.q_displayname, cq.course_name) AS q_displayname
             FROM cand_qualification cq
             LEFT JOIN qualification_name qn ON cq.course_name = qn.q_name
             WHERE cq.office_id = ? AND cq.reg_no = ?
             ORDER BY cq.sl_no ASC`,
            [token.office_id, token.reg_no]
        );

        const toDataUrl = async (fieldName: string): Promise<string | null> => {
            try {
                const file = await CandidateService.resolveCandidateDocumentFile(token, fieldName);
                const buf = fs.readFileSync(file.fullPath);
                return `data:${file.mimeType};base64,${buf.toString("base64")}`;
            } catch {
                return null;
            }
        };

        const photoDataUrl = await toDataUrl("photo");
        const signatureDataUrl = await toDataUrl("signature");

        return {
            success: true,
            data: {
                office_name: officeName,
                office_address: officeAddress,
                recruitment: rec,
                post,
                reg_no: token.reg_no,
                cand_info: cand,
                qualifications: quals || [],
                experiences: state.experiences || [],
                uploads: state.uploads || [],
                application_completed: state.application_completed,
                fee_amount: state.fee_amount ?? 0,
                submitted_at: state.submitted_at,
                photo_data_url: photoDataUrl,
                signature_data_url: signatureDataUrl,
            },
        };
    },

    /**
     * Load Admit Card details (mirrors Home::check_admit / admit_gen_for_public)
     */
    getAdmitCard: async (token: CandidateTokenPayload) => {
        try {
            const examRows = await AppDataSource.query(
                `SELECT exam_type FROM current_exam
                 WHERE office_id = ? AND rec_id = ? AND post_code = ? LIMIT 1`,
                [token.office_id, token.rec_id, token.post_code]
            );
            if (!examRows?.length) {
                return {
                    success: true,
                    data: { available: false, message: "No examination schedule has been published yet." },
                };
            }
            const examType = examRows[0].exam_type;
            const selRows = await AppDataSource.query(
                `SELECT * FROM exam_selection
                 WHERE office_id = ? AND rec_id = ? AND post_code = ? AND reg_no = ? AND exam_type = ?
                 LIMIT 1`,
                [token.office_id, token.rec_id, token.post_code, token.reg_no, examType]
            );
            if (!selRows?.length) {
                return {
                    success: true,
                    data: { available: false, message: "You are not selected for this examination." },
                };
            }
            const admitRows = await AppDataSource.query(
                `SELECT * FROM admit_card WHERE office_id = ? AND post_code = ? LIMIT 1`,
                [token.office_id, token.post_code]
            );
            const candRows = await AppDataSource.query(
                `SELECT name, fathers_name, dob, community FROM cand_info
                 WHERE office_id = ? AND reg_no = ? LIMIT 1`,
                [token.office_id, token.reg_no]
            );
            return {
                success: true,
                data: {
                    available: true,
                    selection: selRows[0],
                    admit: admitRows?.[0] || null,
                    candidate: candRows?.[0] || null,
                    reg_no: token.reg_no,
                },
            };
        } catch {
            return {
                success: true,
                data: { available: false, message: "Admit card is not available for this recruitment yet." },
            };
        }
    },
};
