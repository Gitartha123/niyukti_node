import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("master_data")
export class MasterData {
    @PrimaryColumn({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "varchar", length: 20, nullable: false })
    office_code!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    office_name!: string;

    @Column({ type: "varchar", length: 300, nullable: false })
    r_provider!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    district!: string;

    @Column({ type: "varchar", length: 400, nullable: false })
    r_details!: string;

    @Column({ type: "datetime", nullable: false })
    start!: Date;

    @Column({ type: "datetime", nullable: false })
    end!: Date;

    @Column({ type: "varchar", length: 50, nullable: false })
    office_email!: string;

    @Column({ type: "varchar", length: 300, nullable: false })
    header_text!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    db_name!: string;
}
