const chairmanEnquiryRepository =
    require('./chairmanEnquiry.repository');

const chairmanFinalRateRepository =
    require('./chairmanFinalRate.repository');

const chairmanMeetingRepository =
    require('./chairmanMeeting.repository');




const getEnquiry = async (
    enquiryId
) => {

    return await chairmanEnquiryRepository
        .findChairmanEnquiryById(
            enquiryId
        );
};


// ======================================================
// GET ENQUIRY ITEMS
// ======================================================

const getItems = async (
    enquiryId
) => {

    return await chairmanEnquiryRepository
        .findEnquiryItems(
            enquiryId
        );
};


// ======================================================
// GET ASSIGNED SUPPLIERS
// ======================================================

const getSuppliers = async (
    enquiryId
) => {

    return await chairmanEnquiryRepository
        .findEnquirySuppliers(
            enquiryId
        );
};


// ======================================================
// GET SUPPLIER RESPONSE
// ======================================================

const getSupplierResponse = async (
    enquirySupplierId
) => {

    return await chairmanEnquiryRepository
        .findSupplierResponse(
            enquirySupplierId
        );
};


// ======================================================
// GET SUPPLIER RESPONSE ITEMS
// ======================================================

const getSupplierResponseItems = async (
    responseId
) => {

    return await chairmanEnquiryRepository
        .findSupplierResponseItems(
            responseId
        );
};


// ======================================================
// FIND MEETING BY ENQUIRY
// ======================================================

const getMeetingByEnquiryId = async (
    enquiryId
) => {

    return await chairmanMeetingRepository
        .findMeetingByEnquiryId(
            enquiryId
        );
};


// ======================================================
// GET FINAL RATES
// ======================================================

const getFinalRates = async (
    meetingId,
    enquiryId
) => {

    if (!meetingId) {

        return [];

    }

    return await chairmanFinalRateRepository
        .findFinalRatesByMeetingAndEnquiry(
            meetingId,
            enquiryId
        );
};


// ======================================================
// EXPORT
// ======================================================

module.exports = {

    getEnquiry,

    getItems,

    getSuppliers,

    getSupplierResponse,

    getSupplierResponseItems,

    getMeetingByEnquiryId,

    getFinalRates

};
