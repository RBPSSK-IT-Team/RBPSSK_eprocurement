const chairmanComparativeService =
    require('../services/chairmanComparative.service');


/*
 * =========================================================
 * GET COMPARATIVE
 * =========================================================
 *
 * GET
 * /api/v1/chairman/comparative/:enquiryId
 *
 * Optional:
 * ?meetingId=1
 *
 */

const getComparative = async (
    req,
    res
) => {

    try {

        const {
            enquiryId
        } = req.params;


        const {
            meetingId
        } = req.query;


        if (!enquiryId) {

            return res.status(400).json({

                success: false,

                message:
                    'Enquiry ID is required'

            });

        }


        const comparative =
            await chairmanComparativeService
                .getComparative(
                    Number(enquiryId),
                    meetingId
                        ? Number(meetingId)
                        : null
                );


        return res.status(200).json({

            success: true,

            message:
                'Comparative loaded successfully',

            data:
                comparative

        });

    } catch (error) {

        console.error(
            'Chairman Comparative Error:',
            error
        );


        return res.status(
            error.statusCode || 500
        ).json({

            success: false,

            message:
                error.message ||
                'Unable to load comparative'

        });

    }

};


/*
 * =========================================================
 * EXPORT
 * =========================================================
 */

module.exports = {

    getComparative

};