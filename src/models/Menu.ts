import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity("menu")
export class Menu {
    @PrimaryGeneratedColumn({ type: "int" })
    menu_id!: number;

    @Column({ type: "varchar", length: 50, nullable: true })
    main_manu!: string;

    @Column({ type: "varchar", length: 100, nullable: true })
    sub_menu_link!: string;

    @Column({ type: "varchar", length: 50, nullable: true })
    menu_text!: string;

    @Column({ type: "tinyint", nullable: false, default: 0 })
    is_main!: number;

    @Column({ type: "int", nullable: false })
    parent_id!: number;
}
