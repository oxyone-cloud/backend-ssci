const express = require('express');
const router = express.Router();

const SAMSARA_BASE_URL = (
  process.env.SAMSARA_BASE_URL || 'https://api.samsara.com'
).replace(/\/+$/, '');

function getToken() {
  return process.env.SAMSARA_API_TOKEN || process.env.SAMSARA_TOKEN || '';
}

function isMockEnabled() {
  return String(process.env.MOCK_SAMSARA || '').trim().toLowerCase() === 'true';
}

function getMockResponse(path) {
  if (path.startsWith('/fleet/vehicles/stats')) {
    return {
      data: [
        {
          id: 'mock-veh-01',
          name: 'Camion Frigo 01',
          gps: {
            latitude: 35.6971,
            longitude: -0.6308,
            speedMilesPerHour: 0,
            headingDegrees: 90,
          },
          ambientAirTemperatureMilliC: {
            value: -18500,
            time: new Date().toISOString(),
          },
        },
      ],
      mock: true,
    };
  }

  if (path.startsWith('/sensors/temperature')) {
    return {
      sensors: [
        {
          id: 'mock-sensor-01',
          name: 'Sonde Chambre Froide A',
          ambientTemperature: -18.5,
          unit: 'C',
          updatedAt: new Date().toISOString(),
        },
      ],
      mock: true,
    };
  }

  return {
    data: [
      {
        id: 'mock-veh-01',
        name: 'Camion Frigo 01',
        make: 'Renault Trucks',
        model: 'Master Frigo',
        serial: 'SSCI-MOCK-001',
      },
    ],
    mock: true,
  };
}

async function samsaraGet(path, res) {
  if (isMockEnabled()) {
    return res.status(200).json(getMockResponse(path));
  }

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
    mockEnabled: isMockEnabled(),
    baseUrl: SAMSARA_BASE_URL,
    tokenConfigured: Boolean(getToken().trim()),
  });
});

router.get('/vehicles', (_req, res) => samsaraGet('/fleet/vehicles', res));

router.get('/vehicles/stats', (req, res) => {
  const types = req.query.types || 'gps,ambientAirTemperatureMilliC';
  return samsaraGet(
    `/fleet/vehicles/stats?types=${encodeURIComponent(types)}`,
    res
  );
});

router.get('/sensors/temperature', (_req, res) =>
  samsaraGet('/sensors/temperature', res)
);

module.exports = router;
