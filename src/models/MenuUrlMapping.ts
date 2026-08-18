import { Entity, PrimaryColumn } from "typeorm";

@Entity("menu_url_maping")
export class MenuUrlMapping {
    @PrimaryColumn({ type: "int" })
    menu_id!: number;

    @PrimaryColumn({ type: "varchar", length: 200 })
    url!: string;
}
