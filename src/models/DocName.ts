import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("doc_name")
export class DocName {
    @PrimaryColumn({ type: "int", nullable: false })
    slno!: number;

    @Column({ type: "int", nullable: false })
    office_id!: number;

    @Column({ type: "int", nullable: false })
    post_code!: number;

    @Column({ type: "varchar", length: 20, nullable: false })
    docname!: string;

    @Column({ type: "varchar", length: 30, nullable: false })
    doc_display!: string;

    @Column({ type: "int", nullable: false })
    doc_size!: number;
}
