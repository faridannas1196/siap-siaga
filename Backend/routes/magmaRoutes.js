const express = require('express');
const {
  getLocationHazards,
  getVolcanoStatus,
  getWmsTile,
} = require('../services/magmaService');

const router = express.Router();

router.get('/volcano-status', async (req, res) => {
  try {
    const result = await getVolcanoStatus();
    res.set('Cache-Control', 'private, max-age=300');
    res.json({ success: true, data: result.data, source: 'MAGMA Indonesia, PVMBG', checkedAt: result.checkedAt });
  } catch (error) {
    res.status(error.status || 502).json({
      success: false,
      message: error.message || 'Data MAGMA tidak dapat dimuat.',
    });
  }
});

router.get('/location', async (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);
  if (
    !Number.isFinite(latitude) || !Number.isFinite(longitude) ||
    latitude < -11.5 || latitude > 6.5 || longitude < 94.5 || longitude > 141.5
  ) {
    return res.status(400).json({
      success: false,
      message: 'Koordinat harus berada di wilayah Indonesia.',
    });
  }

  try {
    const result = await getLocationHazards(latitude, longitude);
    res.set('Cache-Control', 'private, max-age=300');
    res.json({ ...result.data, source: 'MAGMA Indonesia, PVMBG', checkedAt: result.checkedAt });
  } catch (error) {
    res.status(error.status || 502).json({
      success: false,
      message: error.message || 'Analisis lokasi MAGMA tidak dapat dimuat.',
    });
  }
});

router.get('/map-layer/wms', async (req, res) => {
  try {
    const tile = await getWmsTile(req.query);
    res.status(tile.status);
    res.set('Content-Type', tile.contentType);
    res.set('Cache-Control', tile.cacheControl);
    res.send(tile.body);
  } catch (error) {
    res.status(error.status || 502).json({
      success: false,
      message: error.message || 'Layer peta MAGMA tidak dapat dimuat.',
    });
  }
});

module.exports = router;
