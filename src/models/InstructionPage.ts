import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("instruction_page")
export class InstructionPage {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    rec_id!: number;

    @PrimaryColumn({ type: "int" })
    post_code!: number;

    @PrimaryColumn({ type: "int" })
    ipage_id!: number;

    @Column({ type: "text", nullable: true })
    instruction!: string;

    @Column({ type: "text", nullable: true })
    ack_page!: string;
}
