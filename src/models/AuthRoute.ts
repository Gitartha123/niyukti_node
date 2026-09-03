import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from "typeorm";

@Entity("auth_route")
export class AuthRoute {
    @PrimaryGeneratedColumn()
    id!: number;

    @Column({ type: "varchar", length: 200, unique: true })
    route_path!: string;

    @Column({ type: "varchar", length: 255, nullable: true })
    description!: string;

    @Column({ type: "tinyint", default: 1 })
    requires_auth!: number;

    @CreateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP" })
    created_at!: Date;

    @UpdateDateColumn({ type: "timestamp", default: () => "CURRENT_TIMESTAMP", onUpdate: "CURRENT_TIMESTAMP" })
    updated_at!: Date;
}
