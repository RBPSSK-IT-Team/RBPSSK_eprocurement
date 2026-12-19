require('dotenv').config();

const db =
    require('./src/config/db');

const {
    decrypt
} = require('./src/services/encryption.service');


const test = async () => {

    let connection;

    try {

        connection =
            await db.getConnection();


        console.log(
            'Database connected'
        );


        const [
            rows
        ] =
            await connection.query(`
                SELECT
                    sri.response_item_id,
                    sri.enquiry_item_id,
                    sri.encrypted_response_quantity,
                    sri.encrypted_rate
                FROM supplier_response_items sri
                INNER JOIN supplier_responses sr
                    ON sr.response_id =
                       sri.response_id
                WHERE sr.enquiry_supplier_id = 6
                ORDER BY sri.response_item_id
            `);


        console.log(
            `Found ${rows.length} response items`
        );


        for (
            const row
            of rows
        ) {

            console.log(
                '\n--------------------------------'
            );

            console.log(
                'Response Item ID:',
                row.response_item_id
            );

            console.log(
                'Enquiry Item ID:',
                row.enquiry_item_id
            );


            console.log(
                'Quantity encrypted length:',
                row.encrypted_response_quantity
                    ?.length
            );

            console.log(
                'Rate encrypted length:',
                row.encrypted_rate
                    ?.length
            );


            try {

                const quantity =
                    decrypt(
                        row.encrypted_response_quantity
                    );


                console.log(
                    'Decrypted Quantity:',
                    quantity
                );

            } catch (error) {

                console.error(
                    'Quantity decrypt failed:',
                    error.message
                );

            }


            try {

                const rate =
                    decrypt(
                        row.encrypted_rate
                    );


                console.log(
                    'Decrypted Rate:',
                    rate
                );

            } catch (error) {

                console.error(
                    'Rate decrypt failed:',
                    error.message
                );

            }

        }

    } catch (error) {

        console.error(
            '\nTEST FAILED:'
        );

        console.error(
            error
        );

    } finally {

        if (connection) {

            connection.release();

        }

    }

};


test();