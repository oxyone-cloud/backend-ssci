const express = require("express");
const bodyParser = require("body-parser");
const { Datastore } = require("@google-cloud/datastore");
const samsaraRoutes = require("./samsara_routes");

const app = express();
const datastore = new Datastore();

const DEFAULT_ORIGINS = [
  "https://oxyone-portal.web.app",
  "https://digitalsense-5a6f2.web.app",
  "https://gestion-de-stockage-cold.web.app",
];

const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const effectiveOrigins = allowedOrigins.length > 0 ? allowedOrigins : DEFAULT_ORIGINS;

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && effectiveOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }
  return next();
});

app.use(bodyParser.json());

// Route racine
app.get("/", (req, res) => {
  res.status(200).json({
    status: "online",
    project: "OxyONE / SSCI Cloud",
    message: "Bienvenue sur le backend SSCI",
  });
});

// Sonde de santé
app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    service: "backend-ssci",
    samsaraTokenConfigured: Boolean(
      (process.env.SAMSARA_API_TOKEN || process.env.SAMSARA_TOKEN || "").trim()
    ),
  });
});

// Route GET existante
app.get("/helloWorld", (req, res) => {
  res.status(200).send("Backend SSCI en ligne sur Cloud Run !\n");
});

// Route POST existante (Datastore)
app.post("/addData", async (req, res) => {
  try {
    const body = req.body || {};

    if (Object.keys(body).length === 0) {
      return res.status(400).send({ error: "Données manquantes" });
    }

    const kind = "SensorData";
    const key = datastore.key([kind]);

    const entity = {
      key: key,
      data: {
        ...body,
        createdAt: new Date().toISOString(),
      },
    };

    await datastore.save(entity);

    res.status(200).send({
      message: "Données enregistrées avec succès",
      data: body,
    });
  } catch (error) {
    console.error("Erreur:", error);
    res.status(500).send({ error: "Erreur lors de l'enregistrement" });
  }
});

// Proxy Samsara
app.use("/api/samsara", samsaraRoutes);

// Fallback 404 explicite
app.use((req, res) => {
  res.status(404).json({
    error: "Not Found",
    path: req.originalUrl,
  });
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
  console.log(`Backend SSCI écoutant sur le port ${PORT}`);
});
