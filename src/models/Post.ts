import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("post")
export class Post {
    @Column({ type: "int", nullable: false })
    office_id!: number;

    @PrimaryColumn({ type: "int", nullable: false })
    post_code!: number;

    @Column({ type: "varchar", length: 40, nullable: false })
    post_name!: string;

    @Column({ type: "int", default: 0, nullable: false })
    rec_id!: number;

    @Column({ type: "int", nullable: false })
    total_vacancy!: number;

    @Column({ type: "varchar", length: 50, nullable: false })
    pay_band!: string;
}
