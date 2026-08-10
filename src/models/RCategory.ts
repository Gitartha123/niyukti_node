import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("rcategory")
export class RCategory {
    @PrimaryColumn({ type: "int", nullable: false })
    office_id!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    post_code!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    id!: number;

    @Column({ type: "varchar", length: 30, nullable: false })
    category!: string;

    @Column({ type: "int", nullable: false, default: 0 })
    age_min!: number;

    @Column({ type: "int", nullable: false, default: 0 })
    age_max!: number;
}
