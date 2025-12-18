import express from "express";
import prisma from "../../prisma.js";

const router = express.Router();

router.get("/device/:id", async (req, res) => {
  try {
    const sensorId = Number(req.params.id);
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const forecasts = await prisma.forecast.findMany({
      where: {
        sensorId: sensorId,
        createdAt: { gte: tenMinutesAgo } 
      },
      orderBy: { timestamp: "asc" }
    });

    res.json(forecasts);
  } catch (e) {
    console.error("Forecast API Error:", e);
    res.status(500).json({ error: "Failed to fetch forecast" });
  }
});

export default router;