import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity("recruiter_registration")
export class RecruiterRegistration {
    @PrimaryGeneratedColumn()
    rslno!: number;

    @Column({ type: "varchar", length: 100, nullable: false })
    rname!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    pdept!: string;

    @Column({ type: "varchar", length: 10, nullable: false })
    rlevel!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    radd!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    state!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    district!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    conname!: string;

    @Column({ type: "varchar", length: 15, nullable: false })
    conmobile!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    conemail!: string;

    @Column({ type: "varchar", length: 30, nullable: false })
    condesg!: string;

    @Column({ type: "varchar", length: 400, nullable: false })
    rnote!: string;

    @Column({ type: "tinyint", nullable: false })
    office_created!: boolean;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", default: 0, nullable: false })
    rejected!: number;
}
