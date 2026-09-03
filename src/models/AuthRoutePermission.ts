import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity("auth_route_permission")
export class AuthRoutePermission {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "int" })
    userlevel_id!: number;

    @Column({ type: "int" })
    route_id!: number;

    @Column({ type: "tinyint", default: 1 })
    is_enabled!: number;

    @CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
    created_at!: Date;

    @UpdateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP", onUpdate: "CURRENT_TIMESTAMP" })
    updated_at!: Date;
}
