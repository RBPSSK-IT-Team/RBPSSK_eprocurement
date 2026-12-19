const dashboardService = require('../services/dashboard.service');

const getDashboardSummary = async (req, res) => {
  try {

    const summary =
      await dashboardService.getDashboardSummary();

    return res.status(200).json({
      success: true,
      message: 'Dashboard summary fetched successfully',
      data: summary
    });

  } catch (error) {

    console.error(
      'Dashboard summary error:',
      error
    );

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard summary'
    });
  }
};

module.exports = {
  getDashboardSummary
};