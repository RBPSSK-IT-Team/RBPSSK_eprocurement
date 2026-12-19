const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const db = require('./config/db');

const authRoutes =
    require('./routes/auth.routes');

const testRoutes =
    require('./routes/test.routes');

const supplierRoutes =
    require('./routes/supplier.routes');

const supplierAccountRoutes =
    require('./routes/supplierAccount.routes');

const enquiryRoutes =
    require('./routes/enquiry.routes');

const workEnquiryRoutes =
    require('./routes/workEnquiry.routes');

const dashboardRoutes =
    require('./routes/dashboard.routes');

const enquirySupplierRoutes =
    require('./routes/enquirySupplier.routes');

const chairmanMeetingRoutes =
    require('./routes/chairmanMeeting.routes');

const supplierResponseRoutes =
    require('./routes/supplierResponse.routes');

const chairmanEnquiryRoutes =
    require('./routes/chairmanEnquiry.routes');

const chairmanComparativeRoutes =
    require('./routes/chairmanComparative.routes');

const chairmanFinalRateRoutes =
    require('./routes/chairmanFinalRate.routes');

const chairmanSupplierTermsRoutes =
    require('./routes/chairmanSupplierTerms.routes');

const chairmanMeetingPdfRoutes =
    require('./routes/chairmanMeetingPdf.routes');

const committeeMeetingPdfRoutes =
    require('./routes/committeeMeetingPdf.routes');


    const chairmanSupplierDiscountRoutes =
    require('./routes/chairmanSupplierDiscount.routes');

const adminMeetingRoutes =
    require('./routes/adminMeeting.routes');

const supplierWorkResponseRoutes =
    require('./routes/supplierWorkResponse.routes');

const chairmanWorkEnquiryRoutes =
    require('./routes/chairmanWorkEnquiry.routes');

const vendorOnboardingRoutes =
    require('./routes/vendorOnboarding.routes');

const app = express();

// Trust first reverse-proxy hop (AWS ALB / Nginx) for accurate rate-limit client IP
app.set('trust proxy', 1);

// ==============================
// Middleware
// ==============================

const allowedOrigins = (process.env.CORS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

app.use(cors(
    allowedOrigins.length > 0
        ? { origin: allowedOrigins, credentials: true }
        : {}
));

app.use(express.json());

app.use(
    express.urlencoded({
        extended: true
    })
);


// ==============================
// Authentication Routes
// ==============================

app.use(
    '/api/v1/auth',
    authRoutes
);


// ==============================
// Test Routes
// ==============================

if (process.env.NODE_ENV !== 'production') {
    app.use(
        '/api/v1/test',
        testRoutes
    );
}


// ==============================
// Supplier Routes
// ==============================

app.use(
    '/api/v1/suppliers',
    supplierRoutes
);

app.use(
    '/api/v1/suppliers',
    supplierAccountRoutes
);


// ==============================
// Enquiry Routes
// ==============================

app.use(
    '/api/v1/enquiries',
    enquiryRoutes
);


// ==============================
// Work Enquiry Routes (WE)
// Separate tables: work_enquiries ...
// ==============================

app.use(
    '/api/v1/work-enquiries',
    workEnquiryRoutes
);


// ==============================
// Enquiry Supplier Routes
// ==============================

app.use(
    '/api/v1/enquiry-suppliers',
    enquirySupplierRoutes
);


// ==============================
// Dashboard Routes
// ==============================

app.use(
    '/api/v1/dashboard',
    dashboardRoutes
);


// ==============================
// Supplier Response Routes
// ==============================

app.use(
    '/api/v1/supplier-responses',
    supplierResponseRoutes
);


// ==============================
// Chairman Meeting Routes
// ==============================

app.use(
    '/api/v1/chairman/meetings',
    chairmanMeetingRoutes
);


// ==============================
// Chairman Enquiry Routes
// ==============================

app.use(
    '/api/v1/chairman/enquiries',
    chairmanEnquiryRoutes
);


// ==============================
// Chairman Final Rate Routes
// ==============================

app.use(
    '/api/v1/chairman/final-rates',
    chairmanFinalRateRoutes
);


// ==============================
// Chairman Supplier Terms & Conditions
// ==============================

app.use(
    '/api/v1/chairman/supplier-terms',
    chairmanSupplierTermsRoutes
);


// ==============================
// Chairman Comparative Routes
// ==============================

app.use(
    '/api/v1/chairman/comparative',
    chairmanComparativeRoutes
);


// ==============================
// Chairman Meeting PDF Routes
// ==============================

app.use(
    '/api/v1/chairman/comparative/meeting',
    chairmanMeetingPdfRoutes
);


app.use(
    '/api/v1/chairman/committee-meeting-pdf',
    committeeMeetingPdfRoutes
);


app.use(
    '/api/v1/chairman/supplier-discounts',
    chairmanSupplierDiscountRoutes
);

// ==============================
// Admin Meeting Creation (PE + WE grouping)
// ==============================
app.use(
    '/api/v1/admin/meetings',
    adminMeetingRoutes
);

// ==============================
// Supplier Work Enquiry Responses
// ==============================
app.use(
    '/api/v1/supplier-work-responses',
    supplierWorkResponseRoutes
);

// ==============================
// Chairman Work Enquiries (comparative + discount)
// ==============================
app.use(
    '/api/v1/chairman/work-enquiries',
    chairmanWorkEnquiryRoutes
);

// ==============================
// Vendor Onboarding & Approval Routes
// ==============================
app.use(
    '/api/v1/vendors',
    vendorOnboardingRoutes
);
// ==============================
// Basic Health Check
// ==============================

app.get(
    '/api/v1/health',
    (req, res) => {
        res.status(200).json({
            success: true,
            message: 'PDF Backend API is running'
        });
    }
);


// ==============================
// Database Health Check
// ==============================

app.get(
    '/api/v1/health/db',
    async (req, res) => {
        let connection;

        try {
            connection = await db.getConnection();

            await connection.query('SELECT 1');

            res.status(200).json({
                success: true,
                message:
                    'MySQL Database Connected Successfully'
            });

        } catch (error) {
            console.error(
                'Database connection error:',
                error.message
            );

            res.status(500).json({
                success: false,
                message:
                    'Database Connection Failed',
                error: error.message
            });

        } finally {
            if (connection) {
                connection.release();
            }
        }
    }
);

// ==============================
// Optional Single-Server On-Premise Frontend Serving
// Set SERVE_FRONTEND=true in .env when serving Angular dist directly from Node
// ==============================
if (String(process.env.SERVE_FRONTEND || 'false').toLowerCase() === 'true') {
    const frontendDistPath = process.env.FRONTEND_DIST_PATH
        ? path.resolve(process.env.FRONTEND_DIST_PATH)
        : path.resolve(__dirname, '../../procurement-frontend/dist/pdf-frontend/browser');
    const indexHtmlPath = path.join(frontendDistPath, 'index.html');

    if (fs.existsSync(indexHtmlPath)) {
        app.use(express.static(frontendDistPath));
        app.get(/^(?!\/api\/).*/, (req, res) => {
            res.sendFile(indexHtmlPath);
        });
    } else {
        console.warn(`SERVE_FRONTEND=true but index.html not found at: ${indexHtmlPath}`);
    }
}

// ==============================
// Export App
// ==============================

module.exports = app;
