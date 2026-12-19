const dashboardRepository = require('../repositories/dashboard.repository');

const getDashboardSummary = async () => {
  const summary =
    await dashboardRepository.getDashboardSummary();

  return summary;
};

module.exports = {
  getDashboardSummary
};