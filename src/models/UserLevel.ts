import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("user_level")
export class UserLevel {
    @PrimaryColumn({ type: "int" })
    level_id!: number;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", nullable: false })
    post_code!: number;

    @Column({ type: "varchar", length: 20, nullable: false })
    level_name!: string;
}
