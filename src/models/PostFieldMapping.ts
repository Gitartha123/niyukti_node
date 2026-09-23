import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("postfieldmaping")
export class PostFieldMapping {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    postcode!: number;

    @PrimaryColumn({ type: "varchar", length: 50 })
    fieldname!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    fieldlabel!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    field_placeholder!: string;

    @Column({ type: "boolean", default: true })
    enabled!: boolean;

    @Column({ type: "boolean", default: false })
    mendatory!: boolean;

    @Column({ type: "int", nullable: true })
    sec_id!: number;

    @Column({ type: "varchar", length: 30, nullable: true })
    input_type!: string;

    @Column({ type: "boolean", default: false })
    is_date!: boolean;

    @Column({ type: "varchar", length: 30, nullable: true })
    div_size!: string;

    @Column({ type: "text", nullable: true })
    validation_rules!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    dropdown_src!: string;

    @Column({ type: "varchar", length: 30, nullable: true })
    field_dependancy!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    dependancy_value!: string;

    @Column({ type: "int", default: 0, nullable: true })
    field_order!: number;
}
