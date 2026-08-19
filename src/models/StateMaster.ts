import { Entity, PrimaryGeneratedColumn, Column } from "typeorm";

@Entity("state_master")
export class StateMaster {
    @PrimaryGeneratedColumn({ type: "int" })
    sl_no!: number;

    @Column({ type: "char", length: 2, unique: true, nullable: false })
    st_code!: string;

    @Column({ type: "varchar", length: 50, nullable: false })
    st_name!: string;

    @Column({ type: "int", unique: true, nullable: false })
    st_tin!: number;
}
