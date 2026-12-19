const fs = require('fs');

const {
    PDFParse
} = require('pdf-parse');


// ======================================================
// Extract Raw Text From PDF
// ======================================================

const extractPdfText = async (filePath) => {

    if (!filePath) {
        throw new Error('PDF file path is required');
    }

    if (!fs.existsSync(filePath)) {
        throw new Error('PDF file not found');
    }

    let parser;

    try {

        // Read PDF file
        const pdfBuffer =
            fs.readFileSync(filePath);

        // Create PDF parser
        parser = new PDFParse({
            data: pdfBuffer
        });

        // Extract text
        const result =
            await parser.getText();

        return {
            text: result.text,
            pages: result.total
        };

    } catch (error) {

        console.error(
            'PDF extraction error:',
            error
        );

        throw new Error(
            `Failed to extract text from PDF: ${error.message}`
        );

    } finally {

        // Release parser resources
        if (parser) {
            await parser.destroy();
        }
    }
};


module.exports = {
    extractPdfText
};