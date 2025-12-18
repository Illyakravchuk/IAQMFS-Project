import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import AirQualityLegend from '../AirQualityLegend'; 

const API_BASE_URL = 'http://localhost:3002';
const CONTROL_URL = 'http://localhost:3005';
const POLL_INTERVAL = 5000;

const Dashboard = ({ cityId, cityName, onClose }) => {
  const [historyData, setHistoryData] = useState([]);
  const [forecastData, setForecastData] = useState([]);
  const [role, setRole] = useState('user');
  const [metric, setMetric] = useState('pm25');
  const [isTraining, setIsTraining] = useState(false);

  const handleRetrain = async () => {
    setIsTraining(true);
    try {
      const res = await axios.post(`${API_BASE_URL}/ml/train`);
      alert(`✅ Успіх: ${res.data.message}`);
    } catch (e) {
      console.error(e);
      alert(`❌ Помилка ML: ${e.response?.data?.details || e.message}`);
    } finally {
      setIsTraining(false);
    }
  };

  const handleChangeFrequency = async () => {
    const newFreq = prompt("Введіть інтервал генерації (мс):", "2000");
    if (newFreq && !isNaN(newFreq)) {
      try {
        await axios.post(`${CONTROL_URL}/control/frequency`, { interval: Number(newFreq) });
        alert(`✅ Частоту змінено на ${newFreq}мс`);
      } catch (e) { alert("❌ Помилка з'єднання з Генератором"); }
    }
  };

  const getUnit = (m) => {
    if (m === 'temperature') return '°C';
    if (m === 'pm25') return 'мкг/м³';
    if (m === 'humidity') return '%';
    if (m === 'no2') return 'ppb';
    if (m === 'co2') return 'ppm';
    return '';
  };

  const getValue = useCallback((item, type) => {
    if (type === 'hist') {
      if (metric === 'temperature') return item.avgTemp;
      if (metric === 'co2') return item.avgCo2;
      if (metric === 'pm25') return item.avgPm25;
      if (metric === 'humidity') return item.avgHumidity;
      if (metric === 'no2') return item.avgNo2;
    }
    if (type === 'forecast') {
      if (metric === 'temperature') return item.temperature;
      if (metric === 'co2') return item.co2;
      if (metric === 'pm25') return item.pm25;
      if (metric === 'humidity') return item.humidity;
      if (metric === 'no2') return item.no2;
    }
    return 0;
  }, [metric]);

  const processData = useCallback((histRaw, forecastRaw) => {
    const rawPoints = histRaw.map(item => ({
      rawTime: new Date(item.fromTimestamp).getTime(),
      value: getValue(item, 'hist'),
    })).sort((a, b) => a.rawTime - b.rawTime);

    if (rawPoints.length === 0) return;

    const BIN_SIZE_MS = 30 * 60 * 1000;
    const binnedData = [];
    let currentBinStart = rawPoints[0].rawTime;
    let endTime = rawPoints[rawPoints.length - 1].rawTime;
    let pointIndex = 0;

    while (currentBinStart <= endTime + BIN_SIZE_MS) {
      let sum = 0;
      let count = 0;
      while (pointIndex < rawPoints.length && rawPoints[pointIndex].rawTime < currentBinStart + BIN_SIZE_MS) {
        const val = rawPoints[pointIndex].value;
        if (val !== null) { sum += val; count++; }
        pointIndex++;
      }
      if (count > 0) {
        binnedData.push({
          time: new Date(currentBinStart).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          value: Number((sum / count).toFixed(1))
        });
      }
      currentBinStart += BIN_SIZE_MS;
    }

    const forecastFormatted = forecastRaw
      .filter(item => new Date(item.timestamp).getTime() > endTime)
      .map((item) => ({
        time: new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        forecastValue: getValue(item, 'forecast'),
      }))
      .filter((_, i) => i % 2 === 0);

    setHistoryData(binnedData);
    setForecastData(forecastFormatted);
  }, [getValue]);

  useEffect(() => {
    const fetchDetails = async () => {
      if (!cityId) return;
      try {
        const [hist, fore] = await Promise.all([
          axios.get(`${API_BASE_URL}/aggregation/device/${cityId}`),
          axios.get(`${API_BASE_URL}/forecast/device/${cityId}`)
        ]);
        processData(hist.data, fore.data);
      } catch (e) { console.error(e); }
    };
    fetchDetails();
    const i = setInterval(fetchDetails, POLL_INTERVAL);
    return () => clearInterval(i);
  }, [cityId, metric, processData]);

  return (
    <div style={styles.overlayDashboard}>
      <header style={styles.header}>
        <h1 style={styles.title}>📊 {cityName}</h1>
        <button onClick={onClose} style={styles.closeBtn}>✖ Закрити</button>
      </header>

      <div style={styles.tabsContainer}>
        {['temperature', 'co2', 'pm25', 'humidity', 'no2'].map((m) => (
          <button key={m} onClick={() => setMetric(m)} style={metric === m ? styles.activeBtn : styles.btn}>
            {m === 'temperature' ? 'Температура' : m === 'humidity' ? 'Вологість' : m === 'no2' ? 'NO₂' : m.toUpperCase()}
          </button>
        ))}
      </div>
      <div style={styles.chartsGrid}>
        <div style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h3>Історія <span style={{ fontSize: '0.8em', color: '#666' }}>({getUnit(metric)})</span></h3>
            <span style={styles.badge}>Live Data</span>
          </div>
          <div style={{ height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={historyData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="value" stroke="#007bff" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h3>Прогноз LSTM <span style={{ fontSize: '0.8em', color: '#666' }}>({getUnit(metric)})</span></h3>
            <span style={{ ...styles.badge, background: '#6f42c1' }}>AI Model</span>
          </div>
          <div style={{ height: 300 }}>
            <ResponsiveContainer>
              <LineChart data={forecastData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="time" />
                <YAxis width={40} />
                <Tooltip />
                <Line type="monotone" dataKey="forecastValue" stroke="#ff0000" strokeDasharray="5 5" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <AirQualityLegend metric={metric} />
      <div style={styles.adminPanel}>
        <div style={styles.roleSelector}>
          <label style={{ fontWeight: 'bold', marginRight: '10px' }}>👤 Роль: </label>
          <select value={role} onChange={(e) => setRole(e.target.value)} style={styles.select}>
            <option value="user">Користувач</option>
            <option value="analyst">Аналітик</option>
            <option value="admin">Адміністратор</option>
          </select>
        </div>
        <div style={styles.adminActions}>
          {(role === 'analyst' || role === 'admin') && (
            <button style={{ ...styles.actionBtn, background: isTraining ? '#6c757d' : '#6f42c1' }} onClick={handleRetrain} disabled={isTraining}>
              {isTraining ? '⏳ Навчання...' : '🧠 Перенавчити ML'}
            </button>
          )}

          {role === 'admin' && (
            <button style={{ ...styles.actionBtn, background: '#6c757d' }} onClick={handleChangeFrequency}>
              ⚙️ Частота
            </button>
          )}
          {role === 'user' && <span style={{ color: '#888', fontSize: '14px' }}>Режим перегляду</span>}
        </div>
      </div>
    </div>
  );
};

const styles = {
  overlayDashboard: { position: 'absolute', top: '5vh', left: '5vw', width: '90vw', height: '90vh', background: '#f4f6f9', zIndex: 2000, borderRadius: '15px', boxShadow: '0 0 30px rgba(0,0,0,0.5)', padding: '20px', overflowY: 'auto', display: 'flex', flexDirection: 'column' },
  closeBtn: { background: '#dc3545', color: 'white', border: 'none', padding: '8px 15px', borderRadius: '5px', cursor: 'pointer', fontWeight: 'bold' },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', background: '#fff', padding: '15px', borderRadius: '10px' },
  title: { margin: 0, fontSize: '1.5rem' },
  tabsContainer: { marginBottom: '20px', display: 'flex', justifyContent: 'center' },
  btn: { padding: '10px 20px', margin: '0 5px', border: 'none', background: '#e9ecef', borderRadius: '20px', cursor: 'pointer' },
  activeBtn: { padding: '10px 20px', margin: '0 5px', border: 'none', background: '#007bff', color: 'white', borderRadius: '20px', cursor: 'pointer' },
  chartsGrid: { display: 'flex', flexWrap: 'wrap', gap: '20px', justifyContent: 'center' },
  chartCard: { flex: '1 1 45%', minWidth: '400px', background: 'white', padding: '20px', borderRadius: '12px', boxShadow: '0 4px 15px rgba(0,0,0,0.05)' },
  chartHeader: { display: 'flex', justifyContent: 'space-between', marginBottom: '10px' },
  badge: { padding: '4px 8px', borderRadius: '4px', background: '#007bff', color: 'white', fontSize: '12px' },
  adminPanel: { marginTop: '20px', padding: '15px', background: 'white', borderRadius: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #ddd' },
  roleSelector: { display: 'flex', alignItems: 'center', gap: '10px' },
  adminActions: { display: 'flex', gap: '10px' },
  actionBtn: { padding: '10px 20px', color: 'white', border: 'none', borderRadius: '6px', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' },
  select: { padding: '5px', borderRadius: '4px', border: '1px solid #ccc' }
};

export default Dashboard;