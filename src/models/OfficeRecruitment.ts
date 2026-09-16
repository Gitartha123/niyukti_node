import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("office_recruitments")
export class OfficeRecruitment {
    @Column({ type: "int", nullable: false })
    slno!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    office_id!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    rec_id!: number;

    @Column({ type: "varchar", length: 100, nullable: false })
    rec_number!: string;

    @Column({ type: "date", nullable: false })
    rec_date!: Date;

    @Column({ type: "text", nullable: false })
    rec_details!: string;

    @Column({ type: "varchar", length: 10, nullable: false })
    rid!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    public_url_generated!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    public_url_userdefined!: string;

    @Column({ type: "datetime", nullable: true })
    start_date!: Date | null;

    @Column({ type: "datetime", nullable: true })
    end_date!: Date | null;

    @Column({ type: "int", default: 1, nullable: false })
    current_step!: number;

    @Column({ type: "boolean", default: false, nullable: false })
    published!: boolean;
}
