import express from "express";
import prisma from "../../prisma.js"; 

const router = express.Router();

router.post("/run", async (req, res) => {
  try {
    const now = new Date();
    const from = new Date(now.getTime() - 60 * 1000); 

    const data = await prisma.cleanedReading.findMany({
      where: { timestamp: { gte: from, lt: now } },
      orderBy: { timestamp: "asc" }
    });

    if (data.length === 0) return res.json({ message: "No data to aggregate" });

    const grouped = {};
    data.forEach(r => {
      if (!grouped[r.sensorId]) grouped[r.sensorId] = [];
      grouped[r.sensorId].push(r);
    });

    const result = [];

    for (const sensorId in grouped) {
      const readings = grouped[sensorId];
      const temps = readings.map(r => r.temperature);
      const co2s = readings.map(r => r.co2);
      const pms = readings.map(r => r.pm25);
      const avg = (arr) => arr.reduce((a, b) => a + b, 0) / arr.length;
      const deviceIdNum = Number(sensorId);
      
      await prisma.device.upsert({
        where: { id: deviceIdNum },
        update: {},
        create: { id: deviceIdNum, name: `Sensor ${sensorId}` }
      });

      const aggregated = await prisma.aggregatedReading.create({
        data: {
          deviceId: deviceIdNum,
          fromTimestamp: from,
          toTimestamp: now,
          avgTemp: avg(temps),
          avgCo2: avg(co2s),
          avgPm25: avg(pms),
          avgHumidity: avg(hums),
          avgNo2: avg(no2s)
        }
      });
      result.push(aggregated);
    }
    return res.json({ message: "Aggregation completed", count: result.length });
  } catch (e) {
    console.error("[Aggregation] Error:", e);
    res.status(500).json({ error: "Aggregation error" });
  }
});

router.get("/device/:id", async (req, res) => {
  try {
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const rows = await prisma.aggregatedReading.findMany({
      where: { 
        deviceId: Number(req.params.id),
        fromTimestamp: {
          gte: twentyFourHoursAgo 
        }
      },
      orderBy: { fromTimestamp: "asc" }
    });

    res.json(rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: "Fetch error" });
  }
});

export default router;