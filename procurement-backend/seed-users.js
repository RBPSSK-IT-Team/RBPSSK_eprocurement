require('dotenv').config();

const bcrypt = require('bcryptjs');
const db = require('./src/config/db');

const seedUsers = async () => {
    let connection;

    try {
        connection = await db.getConnection();

        const users = [
            {
                username: 'purchase_admin',
                password: 'Admin@12345',
                role: 'PURCHASE_ADMIN',
                fullName: 'Purchase Admin',
                email: 'purchase.admin@rpssk.com',
                supplierId: null
            },
            {
                username: 'committee_chairman',
                password: 'Chairman@12345',
                role: 'PURCHASE_COMMITTEE_CHAIRMAN',
                fullName: 'Purchase Committee Chairman',
                email: 'chairman@rpssk.com',
                supplierId: null
            }
        ];

        for (const user of users) {
            const passwordHash = await bcrypt.hash(user.password, 12);

            await connection.execute(
                `
                INSERT INTO users
                (
                    username,
                    password_hash,
                    role,
                    supplier_id,
                    full_name,
                    email,
                    is_active
                )
                VALUES (?, ?, ?, ?, ?, ?, TRUE)
                `,
                [
                    user.username,
                    passwordHash,
                    user.role,
                    user.supplierId,
                    user.fullName,
                    user.email
                ]
            );

            console.log(`User created: ${user.username}`);
        }

        console.log('All users seeded successfully.');

    } catch (error) {
        console.error('Seed users error:', error.message);

    } finally {
        if (connection) {
            connection.release();
        }

        await db.end();
    }
};

seedUsers();