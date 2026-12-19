require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const runMigration004 = async () => {
    const sqlPath = path.join(__dirname, '004_vendor_profile_change_logs.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: true
    });

    try {
        await connection.query(sql);

        const [cols] = await connection.query(
            `SHOW COLUMNS FROM vendor_profile_change_logs`
        );

        console.log(JSON.stringify({
            success: true,
            message: 'Migration 004 SQL applied successfully',
            columns: cols.map((c) => ({ name: c.Field, type: c.Type }))
        }, null, 2));
    } finally {
        await connection.end();
    }
};

runMigration004().catch((err) => {
    console.error('Migration 004 failed:', err.message);
    process.exit(1);
});
