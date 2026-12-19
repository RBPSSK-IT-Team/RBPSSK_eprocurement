require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const runMigration002 = async () => {
    const sqlPath = path.join(__dirname, '002_vendor_self_registration.sql');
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

        const [sequences] = await connection.query(
            `SELECT seq_key, last_number FROM vendor_code_sequences ORDER BY seq_key ASC`
        );
        const [tables] = await connection.query(
            `SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME IN ('pending_vendor_registrations', 'verification_otps')
             ORDER BY TABLE_NAME ASC`
        );
        console.log(JSON.stringify({
            success: true,
            message: 'Migration 002 SQL applied successfully',
            newTables: tables.map((t) => t.TABLE_NAME),
            sequences
        }, null, 2));
    } finally {
        await connection.end();
    }
};

runMigration002().catch((err) => {
    console.error('Migration 002 failed:', err.message);
    process.exit(1);
});
