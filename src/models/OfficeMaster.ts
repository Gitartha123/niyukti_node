import { Entity, PrimaryColumn, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity("office_master")
export class OfficeMaster {
    @PrimaryColumn({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "varchar", length: 100, nullable: false })
    office_name!: string;

    @Column({ type: "varchar", length: 15, nullable: false })
    office_code!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    office_address!: string;

    @Column({ type: "varchar", length: 2, nullable: false })
    state_code!: string;

    @Column({ type: "varchar", length: 20, nullable: false })
    district!: string;

    @Column({ type: "int", nullable: false })
    rec_enable!: number;

    @Column({ type: "varchar", length: 100, nullable: false })
    office_email!: string;

    @Column({ type: "varchar", length: 15, nullable: true })
    office_admin!: string | null;
}
