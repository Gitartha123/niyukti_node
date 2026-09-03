import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn, OneToMany } from "typeorm";
import { AuthMenu } from "./AuthMenu";
import { AuthRoute } from "./AuthRoute";

@Entity("auth_menu_item")
export class AuthMenuItem {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "int" })
    menu_id!: number;

    @Column({ type: "varchar", length: 100 })
    item_name!: string;

    @Column({ type: "int", nullable: true })
    route_id!: number | null;

    @Column({ type: "varchar", length: 50, nullable: true })
    icon_name!: string | null;

    @Column({ type: "int", default: 0 })
    display_order!: number;

    @Column({ type: "tinyint", default: 1 })
    is_active!: number;

    @CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
    created_at!: Date;

    @UpdateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP", onUpdate: "CURRENT_TIMESTAMP" })
    updated_at!: Date;

    @ManyToOne(() => AuthMenu, (menu) => menu.items, { onDelete: "CASCADE" })
    @JoinColumn({ name: "menu_id" })
    menu!: AuthMenu;

    @ManyToOne(() => AuthRoute)
    @JoinColumn({ name: "route_id" })
    route!: AuthRoute;
}
