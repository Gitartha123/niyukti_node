import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("user_table")
export class UserTable {
    @PrimaryColumn()
    user_id!: number;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "varchar", length: 10, nullable: false })
    username!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    password!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    name!: string;

    @Column({ type: "varchar", length: 20, nullable: false })
    designation!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    office!: string;

    @Column({ type: "varchar", length: 10, nullable: false })
    mobile_no!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    email!: string;

    @Column({ type: "boolean", default: false, nullable: true })
    active!: boolean;

    @Column({ type: "int", nullable: true })
    user_level!: number;
}
