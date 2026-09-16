import { Entity, PrimaryColumn, Column } from "typeorm";

@Entity("dashboard_links")
export class DashboardLink {
    @PrimaryColumn({ type: "int" })
    office_id!: number;

    @PrimaryColumn({ type: "int" })
    rec_id!: number;

    @PrimaryColumn({ type: "int" })
    sl!: number;

    @Column({ type: "varchar", length: 300, nullable: true })
    link_name!: string;

    @Column({ type: "varchar", length: 200, nullable: true })
    link!: string;

    @Column({ type: "varchar", length: 600, nullable: true })
    link_desc!: string;

    @Column({ type: "boolean", default: true })
    link_enabled!: boolean;

    @Column({ type: "datetime", nullable: true })
    enable_date!: Date | null;

    @Column({ type: "datetime", nullable: true })
    stop_date!: Date | null;

    @Column({ type: "varchar", length: 30, nullable: true })
    link_icon!: string;

    @Column({ type: "boolean", default: false })
    is_file!: boolean;
}
