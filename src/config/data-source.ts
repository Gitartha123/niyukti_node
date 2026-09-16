import "reflect-metadata";
import { DataSource } from "typeorm";
import * as dotenv from "dotenv";
import { UserMaster } from "../models/UserMaster";
import { OfficeRecruitment } from "../models/OfficeRecruitment";
import { OfficeMaster } from "../models/OfficeMaster";
import { RecruiterRegistration } from "../models/RecruiterRegistration";
import { AllFields } from "../models/AllFields";
import { QualificationName } from "../models/QualificationName";
import { DocName } from "../models/DocName";
import { RCategory } from "../models/RCategory";
import { RejectionGround } from "../models/RejectionGround";
import { StateMaster } from "../models/StateMaster";
import { MasterData } from "../models/MasterData";
import { Post } from "../models/Post";
import { UserTable } from "../models/UserTable";
import { AccessLog } from "../models/AccessLog";
import { UserLevel } from "../models/UserLevel";
import { AuthMenu } from "../models/AuthMenu";
import { AuthMenuItem } from "../models/AuthMenuItem";
import { AuthRoute } from "../models/AuthRoute";
import { AuthRoutePermission } from "../models/AuthRoutePermission";
import { DashboardLink } from "../models/DashboardLink";
import { Section } from "../models/Section";
import { InstructionPage } from "../models/InstructionPage";
import { PostExperience } from "../models/PostExperience";
import { PostCategoryAge } from "../models/PostCategoryAge";
import { PostFieldMapping } from "../models/PostFieldMapping";
import { DropdownMapping } from "../models/DropdownMapping";
import { PostQualificationMapping } from "../models/PostQualificationMapping";
import { PostDocMapping } from "../models/PostDocMapping";
import { DrpValue } from "../models/DrpValue";
import { AgeCutoffDate } from "../models/AgeCutoffDate";
import { SectionMaster } from "../models/SectionMaster";
import { DashLink } from "../models/DashLink";

dotenv.config();

export const AppDataSource = new DataSource({
    type: "mysql",
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "3306"),
    username: process.env.DB_USERNAME || "root",
    password: process.env.DB_PASSWORD || "root",
    database: process.env.DB_DATABASE || "niyukti",
    synchronize: false,
    logging: false,
    entities: [
        UserMaster,
        OfficeRecruitment,
        OfficeMaster,
        RecruiterRegistration,
        AllFields,
        QualificationName,
        DocName,
        RCategory,
        RejectionGround,
        UserTable,
        AccessLog,
        UserLevel,
        StateMaster,
        MasterData,
        Post,
        AuthMenu,
        AuthMenuItem,
        AuthRoute,
        AuthRoutePermission,
        DashboardLink,
        Section,
        InstructionPage,
        PostExperience,
        PostCategoryAge,
        PostFieldMapping,
        DropdownMapping,
        PostQualificationMapping,
        PostDocMapping,
        DrpValue,
        AgeCutoffDate,
        SectionMaster,
        DashLink
    ],
    migrations: [],
    subscribers: [],
});
