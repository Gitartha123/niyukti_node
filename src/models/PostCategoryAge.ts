import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("post_category_age")
export class PostCategoryAge {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    pc_id!: number;

    @PrimaryColumn({ type: "varchar", length: 30 })
    post_code!: string;

    @Column({ type: "varchar", length: 30, nullable: true })
    category!: string;

    @Column({ type: "int", nullable: true })
    age_min!: number;

    @Column({ type: "int", nullable: true })
    age_max!: number;

    @Column({ type: "float", nullable: true })
    fee!: number;

    @Column({ type: "varchar", length: 50, nullable: true })
    dept_code!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    office_code!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    account1!: string;
}
