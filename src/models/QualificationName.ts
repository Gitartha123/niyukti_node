import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("qualification_name")
export class QualificationName {
    @PrimaryColumn({ type: "int", nullable: false })
    q_id!: number;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", nullable: false })
    post_code!: number;

    @Column({ type: "varchar", length: 20, nullable: false })
    q_name!: string;

    @Column({ type: "varchar", length: 70, nullable: false })
    q_displayname!: string;
}
