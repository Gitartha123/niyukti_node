import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity("available_url_new")
export class AvailableUrl {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 30, nullable: false })
    controller_name!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    controller_desc!: string;

    @Column({ type: "varchar", length: 30, nullable: false })
    function_name!: string;

    @Column({ type: "varchar", length: 100, nullable: false })
    function_desc!: string;

    @Column({ type: "varchar", length: 200, nullable: false })
    url!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    menu_id!: string;
}
