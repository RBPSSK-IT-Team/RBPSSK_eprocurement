const multer = require('multer');
const path = require('path');
const fs = require('fs');

const uploadDirectory = path.join(
    __dirname,
    '../../uploads/enquiries'
);

// Folder नसल्यास create करा
if (!fs.existsSync(uploadDirectory)) {
    fs.mkdirSync(uploadDirectory, {
        recursive: true
    });
}

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {

        const timestamp = Date.now();

        const extension =
            path.extname(file.originalname);

        const baseName =
            path.basename(
                file.originalname,
                extension
            )
            .replace(/[^a-zA-Z0-9-_]/g, '_');

        cb(
            null,
            `${timestamp}_${baseName}${extension}`
        );
    }
});

const fileFilter = (req, file, cb) => {

    if (file.mimetype !== 'application/pdf') {
        return cb(
            new Error('Only PDF files are allowed')
        );
    }

    cb(null, true);
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

module.exports = {
    upload
};