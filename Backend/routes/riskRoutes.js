const express = require('express');
const { calculateLocationRisk } = require('../services/riskService');

const router = express.Router();

router.get('/location', async (req, res) => {
  const latitude = Number(req.query.lat);
  const longitude = Number(req.query.lng);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -11.5 ||
    latitude > 6.5 ||
    longitude < 94.5 ||
    longitude > 141.5
  ) {
    return res.status(400).json({
      success: false,
      message: 'Koordinat lokasi harus berada di wilayah Indonesia.',
    });
  }

  try {
    const result = await calculateLocationRisk({ latitude, longitude });
    res.set('Cache-Control', 'private, max-age=300');
    return res.json({ success: true, data: result });
  } catch (error) {
    console.error('LOCATION RISK ERROR:', error);
    return res.status(500).json({
      success: false,
      message: 'Status risiko lokasi tidak dapat dihitung saat ini.',
    });
  }
});

module.exports = router;
