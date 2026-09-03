import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from "typeorm";
import { AuthMenuItem } from "./AuthMenuItem";

@Entity("auth_menu")
export class AuthMenu {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 100, unique: true })
    menu_name!: string;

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

    @OneToMany(() => AuthMenuItem, (item) => item.menu)
    items!: AuthMenuItem[];
}
