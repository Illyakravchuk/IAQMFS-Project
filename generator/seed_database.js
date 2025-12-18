import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const CITIES = [
  { id: 1, name: "Київ", lat: 50.4501, lng: 30.5234, pollutionFactor: 1.8, tempOffset: 0 },
  { id: 2, name: "Львів", lat: 49.8397, lng: 24.0297, pollutionFactor: 0.9, tempOffset: -1 },
  { id: 3, name: "Одеса", lat: 46.4825, lng: 30.7233, pollutionFactor: 1.2, tempOffset: 4 },
  { id: 4, name: "Харків", lat: 49.9935, lng: 36.2304, pollutionFactor: 1.5, tempOffset: 1 },
  { id: 5, name: "Дніпро", lat: 48.4647, lng: 35.0462, pollutionFactor: 1.7, tempOffset: 2 },
  { id: 6, name: "Луцьк", lat: 50.7472, lng: 25.3254, pollutionFactor: 0.6, tempOffset: -1 },
];

function getCyclicBellCurve(currentHour, peakHour, width, height) {
  const diff1 = Math.abs(currentHour - peakHour);
  const diff2 = Math.abs((currentHour + 24) - peakHour);
  const diff3 = Math.abs((currentHour - 24) - peakHour);
  const minDiff = Math.min(diff1, diff2, diff3);
  return height * Math.exp(-Math.pow(minDiff, 2) / (2 * Math.pow(width, 2)));
}

async function main() {
  console.log('Очищення бази даних...');
  try {
    await prisma.forecast.deleteMany();
    await prisma.aggregatedReading.deleteMany();
    await prisma.cleanedReading.deleteMany();
  } catch (e) {
    console.log('Таблиці вже чисті або не існують.');
  }
  
  console.log('Створення міст...');
  for (const city of CITIES) {
    await prisma.device.upsert({
      where: { id: city.id },
      update: {}, 
      create: { id: city.id, name: city.name },
    });
  }

  console.log('Генерація даних за 3 доби...');

  const now = new Date();
  const startTime = new Date(now.getTime() - 74 * 60 * 60 * 1000); 
  const stepMinutes = 30; 
  
  let totalRecords = 0;

  for (const city of CITIES) {
    console.log(`Обробка міста: ${city.name}...`);
    
    let currentTime = new Date(startTime);

    let currentTemp = 15 + city.tempOffset;
    let currentPm = 10;
    let currentCo2 = 420;
    
    while (currentTime <= now) {
      const hours = currentTime.getHours() + currentTime.getMinutes() / 60;
      const traffic = getCyclicBellCurve(hours, 8.5, 2.0, 1) + getCyclicBellCurve(hours, 18.0, 3.0, 1);

      const targetTemp = 18 + 7 * Math.sin((Math.PI / 12) * (hours - 10)) + city.tempOffset;

      currentTemp += (targetTemp - currentTemp) * 0.2; 

      const finalTemp = currentTemp + (Math.random() - 0.5) * 0.5;

      const baseNo2 = 5.0; 
      const targetNo2 = baseNo2 + (traffic * 25 * city.pollutionFactor); 
      const finalNo2 = Math.max(2, targetNo2 + (Math.random() - 0.5) * 4);

      const targetCo2 = 400 + (traffic * 200 * city.pollutionFactor);
      currentCo2 += (targetCo2 - currentCo2) * 0.1; 
      const finalCo2 = Math.max(400, currentCo2 + (Math.random() - 0.5) * 10); 

      const basePm = 5;
      const targetPm = basePm + (traffic * 30 * city.pollutionFactor);
      
      currentPm += (targetPm - currentPm) * 0.1; 
      
      const finalPm = Math.max(0, currentPm + (Math.random() - 0.5) * 2.0); 

      const humidityCalc = Math.max(20, Math.min(95, 60 - (currentTemp - 15) * 1.5 + (Math.random()-0.5)*2));

      await prisma.cleanedReading.create({
        data: {
          sensorId: city.id, 
          timestamp: currentTime,
          temperature: Number(finalTemp.toFixed(1)),
          humidity: Math.round(humidityCalc),
          pm25: Number(finalPm.toFixed(2)), 
          co2: Math.round(finalCo2),
          no2: Number(finalNo2.toFixed(1)), 
        }
      });

      await prisma.aggregatedReading.create({
        data: {
          deviceId: city.id,
          fromTimestamp: currentTime,
          toTimestamp: new Date(currentTime.getTime() + stepMinutes * 60000),
          avgTemp: Number(finalTemp.toFixed(1)),
          avgCo2: Math.round(finalCo2),
          avgPm25: Number(finalPm.toFixed(2)), 
          avgHumidity: Math.round(humidityCalc), 
          avgNo2: Number(finalNo2.toFixed(1)) 
        }
      });

      totalRecords++;
      currentTime = new Date(currentTime.getTime() + stepMinutes * 60000);
    }

   let forecastTime = new Date(now);

   let fTemp = currentTemp;
   let fPm = currentPm; 
   let fCo2 = currentCo2;

    for(let i=0; i<24; i++) {
        forecastTime = new Date(forecastTime.getTime() + 60*60*1000);
        const fHours = forecastTime.getHours();
        const fTraffic = getCyclicBellCurve(fHours, 9, 2, 1) + getCyclicBellCurve(fHours, 18, 3, 1);

        const targetFTemp = 18 + city.tempOffset + 7 * Math.sin((Math.PI / 12) * (fHours - 10));
        fTemp += (targetFTemp - fTemp) * 0.2;

        const targetFCo2 = 400 + (fTraffic * 200 * city.pollutionFactor);
        fCo2 += (targetFCo2 - fCo2) * 0.15;

        const targetFPm = 5 + (fTraffic * 30 * city.pollutionFactor);
        fPm += (targetFPm - fPm) * 0.15;

        const baseFNo2 = 5.0;
        const targetFNo2 = baseFNo2 + (fTraffic * 25 * city.pollutionFactor);
        const fNo2 = Math.max(2, targetFNo2);

        const fHumidity = Math.max(30, 60 - (fTemp - 15) * 1.5);

        await prisma.forecast.create({
            data: {
                sensorId: city.id,
                timestamp: forecastTime,
                temperature: Number(fTemp.toFixed(1)),
                co2: Math.round(fCo2),
                pm25: Math.round(Math.max(0, fPm)),
                humidity: Math.round(fHumidity), 
                no2: Number(fNo2.toFixed(1)),
                createdAt: now
            }
        });
    }
  }
  console.log(`Готово! Згенеровано ${totalRecords} записів.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });