const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const VENDOR_UPLOAD_ROOT = path.join(__dirname, '../../uploads/vendors');

const ALLOWED_MIME_TYPES = new Set([
    'application/pdf',
    'image/jpeg',
    'image/png'
]);

const ALLOWED_EXTENSIONS = new Set([
    '.pdf',
    '.jpg',
    '.jpeg',
    '.png'
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB per file

if (!fs.existsSync(VENDOR_UPLOAD_ROOT)) {
    fs.mkdirSync(VENDOR_UPLOAD_ROOT, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const supplierId = Number(req.user?.supplierId || 0);
        const folder = supplierId > 0
            ? path.join(VENDOR_UPLOAD_ROOT, String(supplierId))
            : VENDOR_UPLOAD_ROOT;

        if (!fs.existsSync(folder)) {
            fs.mkdirSync(folder, { recursive: true });
        }

        cb(null, folder);
    },

    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || '').toLowerCase();
        const baseName = path
            .basename(file.originalname || 'document', ext)
            .replace(/[^a-zA-Z0-9-_]/g, '_')
            .slice(0, 60);
        const token = crypto.randomBytes(4).toString('hex');

        cb(null, `${Date.now()}_${token}_${baseName}${ext}`);
    }
});

const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();

    if (!ALLOWED_MIME_TYPES.has(mime) || !ALLOWED_EXTENSIONS.has(ext)) {
        return cb(new Error('Only PDF, JPG, and PNG files are allowed'));
    }

    cb(null, true);
};

const uploader = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: MAX_FILE_SIZE_BYTES
    }
});

/**
 * Wraps multer upload to return structured 400 JSON errors for size/type failures.
 */
const handleVendorDocumentUpload = (req, res, next) => {
    uploader.single('document')(req, res, (err) => {
        if (!err) {
            return next();
        }

        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                message: 'File size exceeds the 5 MB limit'
            });
        }

        return res.status(400).json({
            success: false,
            message: err.message || 'Invalid document upload'
        });
    });
};

module.exports = {
    VENDOR_UPLOAD_ROOT,
    MAX_FILE_SIZE_BYTES,
    handleVendorDocumentUpload
};
