import { AppDataSource } from './src/config/data-source';
AppDataSource.initialize().then(async () => {
    await AppDataSource.query('ALTER TABLE auth_menu_item MODIFY route_id INT NULL;');
    console.log('Successfully altered route_id to be nullable');
    process.exit(0);
}).catch(console.error);
