const sensorState = {};

function getCyclicBellCurve(currentHour, peakHour, width, height) {
    const diff1 = Math.abs(currentHour - peakHour);
    const diff2 = Math.abs((currentHour + 24) - peakHour);
    const diff3 = Math.abs((currentHour - 24) - peakHour);
    const minDiff = Math.min(diff1, diff2, diff3);
    return height * Math.exp(-Math.pow(minDiff, 2) / (2 * Math.pow(width, 2)));
}

export function updateSensorState(sensorId, lastData) {
    if (!lastData) return;

    sensorState[sensorId] = {
        temp: lastData.temperature ?? lastData.avgTemp ?? 20,
        pm25: lastData.pm25 ?? lastData.avgPm25 ?? 10,
        co2: lastData.co2 ?? lastData.avgCo2 ?? 400,
        no2: lastData.no2 ?? lastData.avgNo2 ?? 0.05,
        lastUpdate: Date.now()
    };
    console.log(`[Sensor ${sensorId}] Initialized/Synced state: PM2.5=${sensorState[sensorId].pm25}, Temp=${sensorState[sensorId].temp}`);
}

export async function syncWithFog(fogUrl) {
    const maxRetries = 10;
    let attempt = 0;

    while (attempt < maxRetries) {
        try {
            console.log(`Attempt ${attempt + 1}/${maxRetries}: Syncing state from ${fogUrl}...`);
            const response = await fetch(`${fogUrl}/fog/last-readings`);

            if (!response.ok) throw new Error(`Status ${response.status}`);

            const data = await response.json();

            if (Array.isArray(data) && data.length > 0) {
                data.forEach(reading => {
                    const id = reading.sensorId || reading.deviceId;
                    updateSensorState(id, reading);
                });
                console.log(`SUCCESS: State synchronized for ${data.length} sensors.`);
                return; 
            } else {
                console.warn("Database returns empty array (Simulation starting fresh).");
                return; 
            }
        } catch (e) {
            console.warn(`Sync failed: ${e.message}`);
            attempt++;
            if (attempt >= maxRetries) {
                console.error("Failed to sync after multiple attempts. Using mathematical defaults.");
                return;
            }

            await new Promise(res => setTimeout(res, 3000));
        }
    }
}

export function generateSensorData(city) {
    const sensorId = city.id;
    const now = new Date();
    const hours = now.getHours() + now.getMinutes() / 60;

    const baseTemp = 18 + 7 * Math.sin((Math.PI / 12) * (hours - 10));
    const targetTemp = baseTemp + city.tempOffset;

    const traffic = getCyclicBellCurve(hours, 8.5, 2.0, 1) + getCyclicBellCurve(hours, 18.0, 3.0, 1);

    const baseCo2 = 400;
    const targetCo2 = baseCo2 + (traffic * 200 * city.pollutionFactor);

    const basePm = 5;
    const targetPm = basePm + (traffic * 30 * city.pollutionFactor);

    const baseNo2 = 5.0;
    const targetNo2 = baseNo2 + (traffic * 25 * city.pollutionFactor);

    if (!sensorState[sensorId]) {
        sensorState[sensorId] = {
            temp: targetTemp,
            pm25: Math.max(0, targetPm),
            co2: Math.max(400, targetCo2),
            no2: Math.max(0, targetNo2),
            lastUpdate: Date.now()
        };
    }

    const state = sensorState[sensorId];
   
    const smoothUpdate = (target, current, factor, maxStep) => {
        let drift = (target - current) * factor;
        if (drift > maxStep) drift = maxStep;
        if (drift < -maxStep) drift = -maxStep;
        return current + drift;
    };

    state.temp = smoothUpdate(targetTemp, state.temp, 0.01, 0.01);

    state.pm25 = smoothUpdate(targetPm, state.pm25, 0.005, 0.05);
    state.pm25 = Math.max(0, state.pm25);

    state.co2 = smoothUpdate(targetCo2, state.co2, 0.01, 0.5);
    state.co2 = Math.max(400, state.co2);

    state.no2 = smoothUpdate(targetNo2, state.no2, 0.01, 0.02);
    state.no2 = Math.max(2, state.no2);

    const outTemp = state.temp + (Math.random() - 0.5) * 0.05;

    const outPm = Math.max(0, state.pm25 + (Math.random() - 0.5) * 0.2); 

    const outCo2 = Math.max(400, state.co2 + (Math.random() - 0.5) * 2.0);

    const outNo2 = Math.max(2, state.no2 + (Math.random() - 0.5) * 0.2);

    const humidity = Math.max(20, Math.min(95, 60 - (state.temp - 15) * 1.5 + (Math.random() - 0.5) * 0.5));

    return {
        sensorId: city.id,
        timestamp: now.toISOString(),
        pm25: Number(outPm.toFixed(2)),
        co2: Number(outCo2.toFixed(1)),
        no2: Number(outNo2.toFixed(1)),
        temperature: Number(outTemp.toFixed(2)),
        humidity: Number(humidity.toFixed(1)),
    };
}