require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const runMigration003 = async () => {
    const sqlPath = path.join(__dirname, '003_vendor_reopen_requests.sql');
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
            `SELECT COLUMN_NAME, COLUMN_TYPE
             FROM INFORMATION_SCHEMA.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'vendor_profiles'
               AND COLUMN_NAME LIKE 'reopen_%'
             ORDER BY ORDINAL_POSITION ASC`
        );

        console.log(JSON.stringify({
            success: true,
            message: 'Migration 003 SQL applied successfully',
            reopenColumns: cols.map((c) => ({ name: c.COLUMN_NAME, type: c.COLUMN_TYPE }))
        }, null, 2));
    } finally {
        await connection.end();
    }
};

runMigration003().catch((err) => {
    console.error('Migration 003 failed:', err.message);
    process.exit(1);
});
