const express = require('express');
const router = express.Router();

const SAMSARA_BASE_URL = 'https://api.samsara.com';

function getToken() {
  return process.env.SAMSARA_API_TOKEN || process.env.SAMSARA_TOKEN || '';
}

async function samsaraGet(path, res) {
  const token = getToken().trim();
  if (!token) {
    return res.status(503).json({
      error: 'SAMSARA_API_TOKEN missing on server',
    });
  }

  try {
    const response = await fetch(`${SAMSARA_BASE_URL}${path}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    const text = await response.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      payload = { raw: text };
    }

    return res.status(response.status).json(payload);
  } catch (err) {
    return res.status(502).json({
      error: 'Samsara upstream request failed',
      details: err.message,
    });
  }
}

router.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'samsara-proxy',
    tokenConfigured: Boolean(getToken().trim()),
  });
});

router.get('/vehicles', (_req, res) => samsaraGet('/fleet/vehicles', res));

router.get('/vehicles/stats', (req, res) => {
  const types = req.query.types || 'gps,ambientAirTemperatureMilliC';
  return samsaraGet(`/fleet/vehicles/stats?types=${encodeURIComponent(types)}`, res);
});

router.get('/sensors/temperature', (_req, res) =>
  samsaraGet('/sensors/temperature', res)
);

module.exports = router;
