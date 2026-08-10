const mysql = require('mysql2/promise');
require('dotenv').config();

async function checkDb() {
    try {
        const connection = await mysql.createConnection({
            host: process.env.DB_HOST || "localhost",
            port: process.env.DB_PORT || 3306,
            user: process.env.DB_USERNAME || "root",
            password: process.env.DB_PASSWORD || "root",
            database: process.env.DB_DATABASE || "niyukti",
        });

        const [rows, fields] = await connection.execute('SELECT * FROM all_fields LIMIT 2');
        console.log("DB ROWS:", rows);
        
        const [columns] = await connection.execute('SHOW COLUMNS FROM all_fields');
        console.log("DB COLUMNS:", columns);

        await connection.end();
    } catch (err) {
        console.error(err);
    }
}

checkDb();
