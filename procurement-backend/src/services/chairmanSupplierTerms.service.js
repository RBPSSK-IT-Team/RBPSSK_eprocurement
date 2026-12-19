const chairmanSupplierTermsRepository =
    require('../repositories/chairmanSupplierTerms.repository');

const normalizeTerms = (termsConditions) => {
    if (!Array.isArray(termsConditions)) {
        throw new Error('Terms & Conditions must be an array.');
    }

    const cleanedTerms = termsConditions
        .map((term) => ({
            term: String(term?.term || '').trim(),
            value: String(term?.value || '').trim()
        }))
        .filter((term) => term.term || term.value);

    if (!cleanedTerms.length) {
        throw new Error(
            'At least one Terms & Conditions entry is required.'
        );
    }

    for (const term of cleanedTerms) {
        if (!term.term) {
            throw new Error(
                'Term name cannot be empty.'
            );
        }

        if (!term.value) {
            throw new Error(
                `Value is required for "${term.term}".`
            );
        }
    }

    return cleanedTerms;
};

const validateIds = ({
    meetingId,
    enquiryId,
    supplierId
}) => {
    if (!Number.isInteger(Number(meetingId)) ||
        Number(meetingId) <= 0) {
        throw new Error('Invalid meetingId.');
    }

    if (!Number.isInteger(Number(enquiryId)) ||
        Number(enquiryId) <= 0) {
        throw new Error('Invalid enquiryId.');
    }

    if (!Number.isInteger(Number(supplierId)) ||
        Number(supplierId) <= 0) {
        throw new Error('Invalid supplierId.');
    }
};

const createTerms = async (data) => {
    const {
        meetingId,
        enquiryId,
        supplierId,
        termsConditions,
        createdBy
    } = data;

    validateIds({
        meetingId,
        enquiryId,
        supplierId
    });

    if (!createdBy) {
        throw new Error('createdBy is required.');
    }

    const normalizedTerms =
        normalizeTerms(termsConditions);

    const existing =
        await chairmanSupplierTermsRepository
            .findByMeetingEnquirySupplier(
                meetingId,
                enquiryId,
                supplierId
            );

    if (existing) {
        throw new Error(
            'Terms & Conditions already exist for this supplier.'
        );
    }

    return await chairmanSupplierTermsRepository.createTerms({
        meetingId: Number(meetingId),
        enquiryId: Number(enquiryId),
        supplierId: Number(supplierId),
        termsConditions: normalizedTerms,
        createdBy
    });
};

const updateTerms = async (id, data) => {
    if (!Number.isInteger(Number(id)) ||
        Number(id) <= 0) {
        throw new Error('Invalid terms ID.');
    }

    const existing =
        await chairmanSupplierTermsRepository.findById(id);

    if (!existing) {
        throw new Error(
            'Terms & Conditions not found.'
        );
    }

    const normalizedTerms =
        normalizeTerms(data.termsConditions);

    return await chairmanSupplierTermsRepository.updateTerms(
        Number(id),
        {
            termsConditions: normalizedTerms
        }
    );
};

const getTermsById = async (id) => {
    return await chairmanSupplierTermsRepository.findById(id);
};

const getTermsByMeetingAndEnquiry = async (
    meetingId,
    enquiryId
) => {
    validateIds({
        meetingId,
        enquiryId,
        supplierId: 1
    });

    return await chairmanSupplierTermsRepository
        .findByMeetingAndEnquiry(
            Number(meetingId),
            Number(enquiryId)
        );
};

const getTermsBySupplier = async (
    meetingId,
    enquiryId,
    supplierId
) => {
    validateIds({
        meetingId,
        enquiryId,
        supplierId
    });

    return await chairmanSupplierTermsRepository
        .findByMeetingEnquirySupplier(
            Number(meetingId),
            Number(enquiryId),
            Number(supplierId)
        );
};

const deleteTerms = async (id) => {
    if (!Number.isInteger(Number(id)) ||
        Number(id) <= 0) {
        throw new Error('Invalid terms ID.');
    }

    const existing =
        await chairmanSupplierTermsRepository.findById(id);

    if (!existing) {
        throw new Error(
            'Terms & Conditions not found.'
        );
    }

    return await chairmanSupplierTermsRepository.deleteTerms(
        Number(id)
    );
};

module.exports = {
    createTerms,
    updateTerms,
    getTermsById,
    getTermsByMeetingAndEnquiry,
    getTermsBySupplier,
    deleteTerms
};