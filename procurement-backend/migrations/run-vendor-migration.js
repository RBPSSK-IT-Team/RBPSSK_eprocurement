require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

const runMigration = async () => {
    const sqlPath = path.join(__dirname, '001_vendor_registration_approval.sql');
    const sql = fs.readFileSync(sqlPath, 'utf8');

    const connection = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        multipleStatements: true
    });

    try {
        await connection.query(sql);

        const [profiles] = await connection.query(
            `SELECT profile_id, supplier_id, vendor_code, approval_status, approval_type
             FROM vendor_profiles ORDER BY supplier_id ASC`
        );
        const [users] = await connection.query(
            `SELECT user_id, username, role, supplier_id, is_active, must_change_password
             FROM users ORDER BY user_id ASC`
        );
        const [sequences] = await connection.query(
            `SELECT seq_key, last_number FROM vendor_code_sequences`
        );

        console.log('Migration 001 completed successfully.');
        console.log('Sequences:', JSON.stringify(sequences));
        console.log('Vendor Profiles:', JSON.stringify(profiles));
        console.log('Users:', JSON.stringify(users));
    } finally {
        await connection.end();
    }
};

runMigration().catch((err) => {
    console.error('Migration failed:', err.message);
    process.exit(1);
});
