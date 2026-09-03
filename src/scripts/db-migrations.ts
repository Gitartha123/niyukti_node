const mysql = require('mysql2/promise');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env
dotenv.config({ path: path.join(__dirname, '../../.env') });

async function runMigrations() {
    console.log('Connecting to database for migrations...');
    const conn = await mysql.createConnection({
        host: process.env.DB_HOST || "localhost",
        port: parseInt(process.env.DB_PORT || "3306"),
        user: process.env.DB_USERNAME || "root",
        password: process.env.DB_PASSWORD || "root",
        database: process.env.DB_DATABASE || "niyukti",
    });

    console.log('Running AUTO_INCREMENT migrations...');

    const queries = [
        `ALTER TABLE office_master MODIFY office_id INT AUTO_INCREMENT`,
        `ALTER TABLE doc_name MODIFY slno INT AUTO_INCREMENT`,
        `ALTER TABLE qualification_name MODIFY q_id INT AUTO_INCREMENT`,
        `ALTER TABLE user_level MODIFY level_id INT AUTO_INCREMENT`,
        `ALTER TABLE user_level ADD UNIQUE (level_name)`
    ];

    for (const query of queries) {
        try {
            await conn.execute(query);
            console.log(`Successfully ran: ${query}`);
        } catch (error: any) {
            console.warn(`Warning on query: ${query} - ${error.message}`);
        }
    }

    await conn.end();
    console.log('Migrations complete!');
}

runMigrations().catch(err => {
    console.error('Migration failed:', err);
    process.exit(1);
});
