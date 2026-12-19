const pool = require('../config/db');

const getDashboardSummary = async () => {
  const connection = await pool.getConnection();

  try {
    // ================================
    // TOTAL ENQUIRIES
    // ================================

    const [totalRows] = await connection.query(`
      SELECT COUNT(*) AS totalEnquiries
      FROM purchase_enquiries
      WHERE status <> 'CANCELLED'
    `);


    // ================================
    // PENDING SUPPLIER RESPONSES
    // ================================

    const [pendingRows] = await connection.query(`
      SELECT COUNT(*) AS pendingResponses
      FROM enquiry_suppliers
      WHERE response_status = 'PENDING'
    `);


    // ================================
    // SHARED TO SUPPLIERS
    // ================================

    const [sharedRows] = await connection.query(`
      SELECT COUNT(*) AS sharedToSuppliers
      FROM enquiry_suppliers
      WHERE shared_at IS NOT NULL
    `);


    // ================================
    // COMPLETED ENQUIRIES
    // ================================

    const [completedRows] = await connection.query(`
      SELECT COUNT(*) AS completed
      FROM purchase_enquiries
      WHERE status = 'COMPLETED'
    `);


    // ================================
    // THIS MONTH - ENQUIRIES
    // ================================

    const [monthEnquiryRows] = await connection.query(`
      SELECT COUNT(*) AS enquiriesCreated
      FROM purchase_enquiries
      WHERE status <> 'CANCELLED'
        AND YEAR(created_at) = YEAR(CURDATE())
        AND MONTH(created_at) = MONTH(CURDATE())
    `);


    // ================================
    // THIS MONTH - SUPPLIERS INVITED
    // ================================

    const [monthSupplierRows] = await connection.query(`
      SELECT COUNT(*) AS suppliersInvited
      FROM enquiry_suppliers
      WHERE YEAR(created_at) = YEAR(CURDATE())
        AND MONTH(created_at) = MONTH(CURDATE())
    `);


    // ================================
    // THIS MONTH - RESPONSES
    // ================================

    const [monthResponseRows] = await connection.query(`
      SELECT COUNT(*) AS responsesReceived
      FROM supplier_responses
      WHERE status IN ('SUBMITTED', 'LOCKED')
        AND YEAR(submitted_at) = YEAR(CURDATE())
        AND MONTH(submitted_at) = MONTH(CURDATE())
    `);


    // ================================
    // RECENT ENQUIRIES
    // ================================

    const [recentRows] = await connection.query(`
      SELECT
        enquiry_id,
        enquiry_number,
        division,
        enquiry_date,
        valid_up_to,
        status,
        created_at
      FROM purchase_enquiries
      ORDER BY created_at DESC
      LIMIT 5
    `);


    // ================================
    // UPCOMING ACTIVITIES
    // ================================

    const [upcomingRows] = await connection.query(`
      SELECT
        enquiry_id,
        enquiry_number,
        division,
        valid_up_to,
        status
      FROM purchase_enquiries
      WHERE valid_up_to IS NOT NULL
        AND valid_up_to >= CURDATE()
        AND status NOT IN ('COMPLETED', 'CANCELLED')
      ORDER BY valid_up_to ASC
      LIMIT 5
    `);


    return {
      totalEnquiries: Number(totalRows[0].totalEnquiries),
      pendingResponses: Number(pendingRows[0].pendingResponses),
      sharedToSuppliers: Number(sharedRows[0].sharedToSuppliers),
      completed: Number(completedRows[0].completed),

      thisMonth: {
        enquiriesCreated: Number(
          monthEnquiryRows[0].enquiriesCreated
        ),

        suppliersInvited: Number(
          monthSupplierRows[0].suppliersInvited
        ),

        responsesReceived: Number(
          monthResponseRows[0].responsesReceived
        )
      },

      recentEnquiries: recentRows,

      upcomingActivities: upcomingRows
    };

  } finally {
    connection.release();
  }
};


module.exports = {
  getDashboardSummary
};