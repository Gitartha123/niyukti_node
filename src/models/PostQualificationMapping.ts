import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("postqualification_maping")
export class PostQualificationMapping {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "int" })
    slno!: number;

    @Column({ type: "varchar", length: 20, nullable: true })
    q_name!: string;

    @Column({ type: "boolean", default: false })
    mendatory!: boolean;
}
