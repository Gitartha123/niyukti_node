import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("age_cutoffdate")
export class AgeCutoffDate {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "bigint" })
    id!: number;

    @Column({ type: "date", nullable: true })
    cdate!: Date;
}
