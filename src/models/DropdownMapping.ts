import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("dropdown_maping")
export class DropdownMapping {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "varchar", length: 30 })
    field_name!: string;

    @PrimaryColumn({ type: "int" })
    dropdown_id!: number;

    @Column({ type: "varchar", length: 50, nullable: true })
    dropdown_text!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    dropdown_value!: string;
}
