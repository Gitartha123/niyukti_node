import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("drp_values")
export class DrpValue {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "varchar", length: 100 })
    doc_name!: string;

    @PrimaryColumn({ type: "int" })
    slno!: number;

    @Column({ type: "varchar", length: 100, nullable: true })
    dependent_field!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    dependent_value!: string;
}
