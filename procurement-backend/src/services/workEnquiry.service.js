const db = require('../config/db');

const workEnquiryRepository =
    require('../repositories/workEnquiry.repository');


// ======================================================
// CONFIRM WORK ENQUIRY (after PDF preview)
// ======================================================

const confirmWorkEnquiry = async ({
    enquiryNumber,
    division,
    enquiryDate,
    pdfFileName,
    pdfStoragePath,
    createdBy,
    items
}) => {

    if (!enquiryNumber || !String(enquiryNumber).trim()) {
        throw new Error('Enquiry number is required');
    }

    if (
        !String(enquiryNumber)
            .trim()
            .toUpperCase()
            .startsWith('WE-')
    ) {
        throw new Error(
            'Work enquiry number must start with WE-'
        );
    }

    if (!division) {
        throw new Error('Division is required');
    }

    if (!enquiryDate) {
        throw new Error('Enquiry date is required');
    }

    if (!pdfFileName) {
        throw new Error('PDF file name is required');
    }

    if (!pdfStoragePath) {
        throw new Error('PDF storage path is required');
    }

    if (!createdBy) {
        throw new Error('Created by user is required');
    }

    if (!Array.isArray(items) || items.length === 0) {
        throw new Error(
            'At least one work item is required'
        );
    }

    for (const item of items) {

        if (!item.itemName || !String(item.itemName).trim()) {
            throw new Error(
                'Work description is required for every item'
            );
        }
    }

    const number = String(enquiryNumber).trim();

    let connection;

    try {

        connection = await db.getConnection();

        await connection.beginTransaction();

        const existing =
            await workEnquiryRepository
                .findByEnquiryNumber(number, connection);

        if (existing) {
            throw new Error(
                'Work enquiry number already exists'
            );
        }

        const workEnquiryId =
            await workEnquiryRepository.insertEnquiry(
                connection,
                {
                    enquiryNumber: number,
                    division,
                    enquiryDate,
                    pdfFileName,
                    pdfStoragePath,
                    status: 'READY_TO_SHARE',
                    createdBy
                }
            );

        for (let index = 0; index < items.length; index++) {

            const item = items[index];

            await workEnquiryRepository.insertItem(
                connection,
                workEnquiryId,
                {
                    ...item,
                    itemName: String(item.itemName).trim(),
                    serialNumber:
                        item.serialNumber || index + 1
                }
            );
        }

        await connection.commit();

        const saved =
            await workEnquiryRepository.findHeaderById(
                workEnquiryId
            );

        return {
            workEnquiryId,
            enquiryNumber: saved.enquiry_number,
            division: saved.division,
            enquiryDate: saved.enquiry_date,
            validUpTo: saved.valid_up_to,
            pdfFileName: saved.pdf_file_name,
            pdfStoragePath: saved.pdf_storage_path,
            status: saved.status,
            itemCount: items.length
        };

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


// ======================================================
// LIST / DETAILS
// ======================================================

const getAllWorkEnquiries = async () => {
    return workEnquiryRepository.findAll();
};


const getWorkEnquiryById = async (workEnquiryId) => {

    if (!workEnquiryId) {
        throw new Error('Work enquiry ID is required');
    }

    const enquiry =
        await workEnquiryRepository
            .findHeaderById(workEnquiryId);

    if (!enquiry) {
        throw new Error('Work enquiry not found');
    }

    const items =
        await workEnquiryRepository
            .findItems(workEnquiryId);

    return {
        ...enquiry,
        items
    };
};


// ======================================================
// SUPPLIER ASSIGNMENT
// ======================================================

const getAssignedSuppliers = async (workEnquiryId) => {

    if (!workEnquiryId) {
        throw new Error('Work enquiry ID is required');
    }

    return workEnquiryRepository
        .findAssignedSuppliers(workEnquiryId);
};


const assignSuppliers = async ({
    workEnquiryId,
    supplierIds
}) => {

    if (!workEnquiryId) {
        throw new Error('Work enquiry ID is required');
    }

    if (
        !Array.isArray(supplierIds) ||
        supplierIds.length === 0
    ) {
        throw new Error(
            'At least one supplier must be selected'
        );
    }

    const uniqueSupplierIds = [
        ...new Set(supplierIds.map(Number))
    ];

    if (
        uniqueSupplierIds.some(
            id => !Number.isInteger(id) || id <= 0
        )
    ) {
        throw new Error('Invalid supplier ID');
    }

    let connection;

    try {

        connection = await db.getConnection();

        await connection.beginTransaction();

        const enquiry =
            await workEnquiryRepository.findHeaderById(
                workEnquiryId,
                connection
            );

        if (!enquiry) {
            throw new Error('Work enquiry not found');
        }

        const allowedStatuses = [
            'READY_TO_SHARE',
            'SHARED',
            'RESPONSE_IN_PROGRESS'
        ];

        if (!allowedStatuses.includes(enquiry.status)) {
            throw new Error(
                `Work enquiry cannot be shared in ${enquiry.status} status`
            );
        }

        const activeSuppliers =
            await workEnquiryRepository
                .findActiveSuppliersByIds(
                    connection,
                    uniqueSupplierIds
                );

        if (activeSuppliers.length !== uniqueSupplierIds.length) {
            throw new Error(
                'One or more selected suppliers are invalid or inactive'
            );
        }

        const newlyAssigned = [];
        const alreadyAssigned = [];

        for (const supplierId of uniqueSupplierIds) {

            const existing =
                await workEnquiryRepository.findAssignment(
                    connection,
                    workEnquiryId,
                    supplierId
                );

            if (existing) {
                alreadyAssigned.push(supplierId);
                continue;
            }

            const assignmentId =
                await workEnquiryRepository.createAssignment(
                    connection,
                    workEnquiryId,
                    supplierId
                );

            newlyAssigned.push({
                assignmentId,
                supplierId
            });
        }

        if (newlyAssigned.length === 0) {
            throw new Error(
                'All selected suppliers are already assigned to this work enquiry'
            );
        }

        await workEnquiryRepository.updateStatus(
            connection,
            workEnquiryId,
            'SHARED'
        );

        await connection.commit();

        return {
            workEnquiryId,
            enquiryNumber: enquiry.enquiry_number,
            status: 'SHARED',
            assignedCount: newlyAssigned.length,
            newlyAssigned,
            alreadyAssigned
        };

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        throw error;

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


const removeAssignment = async (assignmentId) => {

    if (!assignmentId) {
        throw new Error('Assignment ID is required');
    }

    const affected =
        await workEnquiryRepository
            .deleteAssignment(assignmentId);

    if (affected === 0) {
        throw new Error(
            'Assignment not found, or the supplier has already responded'
        );
    }

    return {
        assignmentId: Number(assignmentId),
        removed: true
    };
};


module.exports = {
    confirmWorkEnquiry,
    getAllWorkEnquiries,
    getWorkEnquiryById,
    getAssignedSuppliers,
    assignSuppliers,
    removeAssignment
};
