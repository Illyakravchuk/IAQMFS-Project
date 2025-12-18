import { exec } from "child_process";
import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import prisma from "../prisma.js"; 
import aggregationRoutes from "./routes/aggregation.js"; 
import forecastRoutes from "./routes/forecast.js";       

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const scriptPath = path.join(__dirname, "../ml_service/main.py");
const app = express();
app.use(express.json());
app.use(cors());

app.use("/aggregation", aggregationRoutes);
app.use("/forecast", forecastRoutes);

app.get("/fog/last-readings", async (req, res) => {
    try {
        const CITIES_COUNT = 6; 
        const lastReadings = [];

        for (let id = 1; id <= CITIES_COUNT; id++) {
            const record = await prisma.cleanedReading.findFirst({
                where: { sensorId: id },
                orderBy: { timestamp: 'desc' }
            });
            
            if (record) {
                lastReadings.push(record);
            }
        }
        res.json(lastReadings);
    } catch (e) {
        console.error("[Fog] Sync error:", e);
        res.status(500).json({ error: "Failed to fetch last readings" });
    }
});

app.post("/fog/ingest", async (req, res) => {
    const packet = req.body;
    
    if (!packet.normalized || !packet.sensorId) {
        return res.status(400).json({ error: "Invalid data format" });
    }

    const sensorId = Number(packet.sensorId);
    
    try {
        await prisma.cleanedReading.create({
             data: {
                sensorId: sensorId,
                timestamp: packet.timestamp, 
                pm25: packet.normalized.pm25.value,
                co2: packet.normalized.co2.value,
                no2: packet.normalized.no2.value,
                temperature: packet.normalized.temperature.value,
                humidity: packet.normalized.humidity.value,
              },
        });

        await prisma.aggregatedReading.create({
            data: {
                deviceId: sensorId,
                fromTimestamp: packet.timestamp,
                toTimestamp: packet.timestamp,
                avgTemp: packet.normalized.temperature.value,
                avgCo2: Math.round(packet.normalized.co2.value),
                avgPm25: Math.round(packet.normalized.pm25.value),
                avgHumidity: Math.round(packet.normalized.humidity.value),
                avgNo2: Number(packet.normalized.no2.value)
            }
        });

        console.log(`[Fog] Saved Cleaned & Aggregated (Sensor ${sensorId})`);
        
        res.json({ status: "stored", id: sensorId });
    } catch (e) {
        console.error("[Fog Error]", e);
        res.status(500).json({error: "Error saving data"});
    }
});

app.post("/ml/train", (req, res) => {
  console.log(`[Fog] Requesting ML training...`);
  
  if (!fs.existsSync(scriptPath)) {
      console.error(`[ML Error] File not found: ${scriptPath}`);
      return res.status(500).json({ error: "Script not found" });
  }

  exec(`python3 "${scriptPath}"`, (error, stdout, stderr) => {
    if (error) {
      console.error(`[ML Error] ${error.message}`);
      return res.status(500).json({ error: "ML Script Failed", details: error.message });
    }
    console.log(`[ML Output] ${stdout}`);
    
    try {
        const result = JSON.parse(stdout);
        res.json({ message: "Model Retrained Successfully", data: result });
    } catch (e) {
        res.json({ message: "Model Retrained Successfully (Raw output)", details: stdout });
    }
  });
});

const PORT = 3002;
app.listen(PORT, () => console.log(`Fog Service running on port ${PORT}`));