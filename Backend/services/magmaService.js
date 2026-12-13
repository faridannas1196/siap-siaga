function apiNotConfigured() {
  const error = new Error('API MAGMA belum dikonfigurasi pada backend.');
  error.code = 'MAGMA_NOT_CONFIGURED';
  error.statusCode = 503;
  throw error;
}
async function getVolcanoes() {
  return apiNotConfigured();
}

async function getReports() {
  return apiNotConfigured();
}

module.exports = {
  getVolcanoes,
  getReports
};
