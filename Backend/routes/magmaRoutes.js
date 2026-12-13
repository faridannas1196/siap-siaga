const express = require('express');
const {
  getVolcanoes,
  getReports
} = require('../services/magmaService');

const router = express.Router();

function respondWithMagmaError(res, error, operation) {
  const status = error.statusCode === 503 ? 503 : 502;
  if (status !== 503) {
    console.error(`MAGMA ${operation} ERROR:`, error.message);
  }

  return res.status(status).json({
    success: false,
    code: error.code || 'MAGMA_UPSTREAM_ERROR',
    message: status === 503
      ? error.message
      : 'Gagal mengambil data dari API MAGMA.'
  });
}

router.get('/volcanoes', async (req, res) => {
  try {
    const volcanoes = await getVolcanoes();
    return res.json({ success: true, data: volcanoes });
  } catch (error) {
    return respondWithMagmaError(res, error, 'VOLCANOES');
  }
});

router.get('/reports', async (req, res) => {
  const { volcanoCode, noticeNumber } = req.query;
  const code = typeof volcanoCode === 'string' ? volcanoCode.trim() : '';
  const notice = typeof noticeNumber === 'string' ? noticeNumber.trim() : '';

  if (
    (!code && !notice)
    || code.length > 100
    || notice.length > 100
  ) {
    return res.status(400).json({
      success: false,
      message: 'Masukkan kode gunung api atau nomor notice yang valid.'
    });
  }

  try {
    const reports = await getReports({
      volcanoCode: code || undefined,
      noticeNumber: notice || undefined
    });
    return res.json({ success: true, data: reports });
  } catch (error) {
    return respondWithMagmaError(res, error, 'REPORTS');
  }
});

module.exports = router;
