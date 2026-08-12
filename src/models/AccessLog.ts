import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn } from "typeorm";
import { UserTable } from "./UserTable";

@Entity("access_log")
export class AccessLog {
    @PrimaryGeneratedColumn({ type: "bigint" })
    id!: string;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", nullable: false })
    user_id!: number;

    @Column({ type: "datetime", nullable: false })
    datetime!: Date;

    @Column({ type: "varchar", length: 50, nullable: false })
    ip_address!: string;

    @Column({ type: "varchar", length: 20, nullable: false })
    visit_status!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    visited_page!: string;

    @ManyToOne(() => UserTable, user => user.user_id)
    @JoinColumn({ name: "user_id" })
    user!: UserTable;
}
