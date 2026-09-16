import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("postdoc_maping")
export class PostDocMapping {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "int" })
    slno!: number;

    @Column({ type: "varchar", length: 20, nullable: true })
    docname!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    docdisplay!: string;

    @Column({ type: "boolean", default: false })
    mendatory!: boolean;

    @Column({ type: "varchar", length: 100, nullable: true })
    tab_dependancy!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    field_dependancy!: string;

    @Column({ type: "int", nullable: true })
    doc_size!: number;
}
