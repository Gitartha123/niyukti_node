import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("section_master")
export class SectionMaster {
    @PrimaryColumn({ type: "int" })
    sec_id!: number;

    @Column({ type: "varchar", length: 30, nullable: false })
    sec_name!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    sec_label!: string;

    @Column({ type: "int", nullable: false })
    sec_poition!: number;

    @Column({ type: "boolean", nullable: false })
    sec_active!: boolean;

    @Column({ type: "varchar", length: 20, nullable: false })
    sec_icon!: string;

    @Column({ type: "boolean", nullable: false })
    copy_checkbox!: boolean;
}
