import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from "typeorm";
import { UserLevel } from "./UserLevel";

@Entity("user_master")
export class UserMaster {
    @PrimaryGeneratedColumn()
    user_id!: number;

    @Column({ type: "varchar", length: 12, unique: true, nullable: false })
    username!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    password!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    name!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    designation!: string;

    @Column({ type: "varchar", length: 11, nullable: true })
    mobile!: string;

    @Column({ type: "varchar", length: 60, nullable: true })
    email!: string;

    @Column({ type: "int", nullable: true })
    office_id!: number;

    @Column({ type: "varchar", length: 8, nullable: true })
    office_code!: string;

    @Column({ type: "int", nullable: false })
    user_level!: number;

    @Column({ type: "boolean", default: true, nullable: false })
    active!: boolean;

    @Column({ type: "datetime", nullable: true })
    last_login_dt!: Date | null;

    @Column({ type: "int", default: 0, nullable: false })
    login_failure_count!: number;

    @Column({ type: "boolean", default: true, nullable: false })
    first_login_flag!: boolean;

    @ManyToOne(() => UserLevel)
    @JoinColumn({ name: "user_level", referencedColumnName: "level_id" })
    levelDetails!: UserLevel;
}
