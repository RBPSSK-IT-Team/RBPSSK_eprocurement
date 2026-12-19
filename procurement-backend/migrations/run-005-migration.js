require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const runMigration005 = async () => {
    const sqlPath = path.join(__dirname, '005_vendor_business_enhancements.sql');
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

        const [vdCols] = await connection.query(`SHOW COLUMNS FROM vendor_documents LIKE 'expiry_date'`);
        const [vphCols] = await connection.query(`SHOW COLUMNS FROM vendor_profile_history LIKE 'action'`);

        console.log(JSON.stringify({
            success: true,
            message: 'Migration 005 SQL applied successfully',
            vendorDocumentsExpiry: vdCols,
            historyActionEnum: vphCols?.[0]?.Type
        }, null, 2));
    } finally {
        await connection.end();
    }
};

runMigration005().catch((err) => {
    console.error('Migration 005 failed:', err.message);
    process.exit(1);
});
