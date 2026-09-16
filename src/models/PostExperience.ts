import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("post_experience")
export class PostExperience {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    rec_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @Column({ type: "boolean", default: false })
    experience!: boolean;

    @Column({ type: "boolean", default: false })
    mandetory!: boolean;
}
