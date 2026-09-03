const mysql = require('mysql2/promise');
require('dotenv').config();

async function main() {
    const connection = await mysql.createConnection({
        host: process.env.DB_HOST || 'localhost',
        user: process.env.DB_USERNAME || 'root',
        password: process.env.DB_PASSWORD || 'root',
        database: process.env.DB_DATABASE || 'niyukti',
        port: process.env.DB_PORT || 3306
    });

    try {
        await connection.query('ALTER TABLE auth_menu_item MODIFY route_id INT NULL;');
        console.log('Successfully altered route_id to be nullable');
    } catch (e) {
        console.error(e);
    } finally {
        await connection.end();
    }
}
main();
