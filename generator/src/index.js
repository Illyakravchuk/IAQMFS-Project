import axios from "axios";
import express from "express"; 
import cors from "cors";
import { generateSensorData, syncWithFog } from "./utils/sensors.js"; 
 
const app = express();
app.use(express.json());
app.use(cors()); 

const EDGE_URL = process.env.EDGE_URL || "http://localhost:3001/edge/ingest";

const FOG_SERVICE_URL = "http://fog:3002"; 

const CITIES = [
  { id: 1, name: "Київ", pollutionFactor: 1.8, tempOffset: 0 },
  { id: 2, name: "Львів", pollutionFactor: 0.9, tempOffset: -1 },
  { id: 3, name: "Одеса", pollutionFactor: 1.2, tempOffset: 4 },
  { id: 4, name: "Харків", pollutionFactor: 1.5, tempOffset: 1 },
  { id: 5, name: "Дніпро", pollutionFactor: 1.7, tempOffset: 2 },
  { id: 6, name: "Луцьк", pollutionFactor: 0.6, tempOffset: -1 },
];

let currentInterval = 2000; 
let activeIntervals = []; 

async function sendData(city) {
  const data = generateSensorData(city);
  
  try {
    await axios.post(EDGE_URL, {
        sensorId: city.id,
        timestamp: data.timestamp,
        pm25: data.pm25,
        co2: data.co2,
        no2: data.no2,
        temperature: data.temperature,
        humidity: data.humidity
    });
    console.log(`[${city.name}] Sent -> Edge | PM2.5:${data.pm25}`);
  } catch (error) {
    console.error(`[${city.name}] Edge error: ${error.code || error.message}`);
  }
}

function restartGenerators() {
  activeIntervals.forEach(clearInterval);
  activeIntervals = [];

  console.log(`Restarting generators. Interval: ${currentInterval}ms`);

  CITIES.forEach((city, index) => {
    setTimeout(() => {
        const timer = setInterval(() => sendData(city), currentInterval);
        activeIntervals.push(timer);
    }, index * 400);
  });
}

app.post("/control/frequency", (req, res) => {
  const { interval } = req.body;
  if (interval && interval >= 50 && interval <= 60000) {
    currentInterval = Number(interval);
    restartGenerators(); 
    res.json({ status: "ok", newInterval: currentInterval });
  } else {
    res.status(400).json({ error: "Invalid interval" });
  }
});

const PORT = 3005;

app.listen(PORT, async () => {
  console.log(`Generator Service running on port ${PORT}`);

  await syncWithFog(FOG_SERVICE_URL);

  restartGenerators(); 
});