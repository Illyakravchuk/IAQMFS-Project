import express from "express";
import axios from "axios";
import cors from "cors";

const app = express();
app.use(express.json());
app.use(cors());

const FOG_URL = process.env.FOG_URL || "http://localhost:3002/fog/ingest";

function normalizeData(raw) {
  return {
    sensorId: raw.sensorId,
    timestamp: raw.timestamp,
    normalized: {
      temperature: { value: raw.temperature, status: "ok" },
      humidity: { value: raw.humidity, status: "ok" },
      pm25: { value: raw.pm25, status: raw.pm25 > 12 ? "warning" : "ok" },
      co2: { value: raw.co2, status: raw.co2 > 1000 ? "critical" : "ok" },
      no2: { value: raw.no2, status: "ok" }
    }
  };
}

app.post("/edge/ingest", async (req, res) => {
  const sensorData = req.body;
  
  if (!sensorData.sensorId) {
    return res.status(400).json({ error: "No sensor ID" });
  }

  console.log(`[Edge] Received from Sensor ${sensorData.sensorId}`);

  const processedPacket = normalizeData(sensorData);

  try {
    await axios.post(FOG_URL, processedPacket);
    console.log(`[Edge] Forwarded to Fog (Sensor ${sensorData.sensorId})`);
    res.json({ status: "processed", target: "fog" });
  } catch (error) {
    console.error(`[Edge] Fog Unreachable: ${error.message}`);
    res.status(502).json({ error: "Fog unavailable" });
  }
});

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Edge Service running on port ${PORT}`);
});