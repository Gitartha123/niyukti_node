import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("dash_links")
export class DashLink {
    @PrimaryColumn({ type: "int" })
    sl!: number;

    @Column({ type: "varchar", length: 300, nullable: true })
    link_name!: string | null;

    @Column({ type: "varchar", length: 200, nullable: false })
    link!: string;

    @Column({ type: "varchar", length: 600, nullable: true })
    link_desc!: string | null;

    @Column({ type: "boolean", nullable: true })
    link_enabled!: boolean | null;

    @Column({ type: "datetime", nullable: true })
    enable_date!: Date | null;

    @Column({ type: "datetime", nullable: true })
    stop_date!: Date | null;

    @Column({ type: "varchar", length: 30, nullable: false })
    link_icon!: string;
}
