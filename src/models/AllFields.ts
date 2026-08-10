import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity("all_fields")
export class AllFields {
    @PrimaryGeneratedColumn({ type: "bigint" })
    slno!: number;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", nullable: false })
    post_code!: number;

    @Column({ type: "varchar", length: 50, nullable: false })
    fieldname!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    fieldtype!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    fieldlabel!: string;

    @Column({ type: "int", nullable: false })
    fieldlength!: number;

    @Column({ type: "varchar", length: 100, nullable: false })
    field_placeholder!: string;

    @Column({ type: "int", nullable: false })
    sec_id!: number;

    @Column({ type: "varchar", length: 30, nullable: false })
    input_type!: string;

    @Column({ type: "tinyint", nullable: false })
    is_date!: boolean;

    @Column({ type: "varchar", length: 30, nullable: false })
    div_size!: string;

    @Column({ type: "text", nullable: false })
    validation_rules!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    dropdown_src!: string;

    @Column({ type: "varchar", length: 30, nullable: false })
    field_dependancy!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    dependancy_value!: string;
}
