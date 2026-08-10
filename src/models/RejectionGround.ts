import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("rejection_ground")
export class RejectionGround {
    @PrimaryColumn({ type: "int", nullable: false })
    office_id!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    post_code!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    g_id!: number;

    @Column({ type: "varchar", length: 200, nullable: false })
    ground!: string;
}
