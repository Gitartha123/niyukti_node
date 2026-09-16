import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("section")
export class Section {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    rec_id!: number;

    @PrimaryColumn({ type: "int" })
    sec_id!: number;

    @Column({ type: "varchar", length: 30, nullable: true })
    sec_name!: string;

    @Column({ type: "varchar", length: 200, nullable: true })
    sec_label!: string;

    @Column({ type: "int", default: 0 })
    sec_poition!: number;

    @Column({ type: "boolean", default: true })
    sec_active!: boolean;

    @Column({ type: "varchar", length: 20, nullable: true })
    sec_icon!: string;

    @Column({ type: "boolean", default: false })
    copy_checkbox!: boolean;
}
