import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity("qualification_name")
export class QualificationName {
    @PrimaryGeneratedColumn({ type: "int" })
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
