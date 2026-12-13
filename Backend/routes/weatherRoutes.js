const express = require('express');
const { getForecast } = require('../services/weatherService');

const router = express.Router();

router.get('/forecast', async (req, res) => {
  const { latitude, longitude } = req.query;
  const lat = Number(latitude);
  const lon = Number(longitude);

  if (
    typeof latitude !== 'string'
    || typeof longitude !== 'string'
    || !Number.isFinite(lat)
    || !Number.isFinite(lon)
    || lat < -90
    || lat > 90
    || lon < -180
    || lon > 180
  ) {
    return res.status(400).json({
      success: false,
      message: 'Koordinat lokasi tidak valid'
    });
  }

  try {
    const forecast = await getForecast(lat, lon);
    res.json({
      success: true,
      data: forecast
    });
  } catch (error) {
    console.error('WEATHER FORECAST ERROR:', error.message);
    res.status(502).json({
      success: false,
      message: 'Gagal mengambil prakiraan cuaca'
    });
  }
});

module.exports = router;
