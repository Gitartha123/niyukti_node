import { AppDataSource } from "./src/config/data-source";

AppDataSource.initialize().then(async () => {
    const rawData = await AppDataSource.query("SELECT * FROM all_fields LIMIT 2");
    console.log("RAW DB DATA:", rawData);

    const typeormData = await AppDataSource.getRepository("all_fields").find({ take: 2 });
    console.log("TYPEORM DATA:", typeormData);

    process.exit(0);
}).catch(err => console.error(err));
