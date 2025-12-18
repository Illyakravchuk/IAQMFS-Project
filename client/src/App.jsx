import { useEffect, useState } from 'react';
import axios from 'axios';
import MapSection from './components/MapSection';
import Dashboard from './components/Dashboard';

const API_BASE_URL = 'http://localhost:3002';
const POLL_INTERVAL = 5000;

const CITIES_CONFIG = [
  { id: 1, name: "Київ", lat: 50.4501, lng: 30.5234 },
  { id: 2, name: "Львів", lat: 49.8397, lng: 24.0297 },
  { id: 3, name: "Одеса", lat: 46.4825, lng: 30.7233 },
  { id: 4, name: "Харків", lat: 49.9935, lng: 36.2304 },
  { id: 5, name: "Дніпро", lat: 48.4647, lng: 35.0462 },
  { id: 6, name: "Луцьк", lat: 50.7472, lng: 25.3254 },
];

function App() {
  const [selectedCityId, setSelectedCityId] = useState(null);
  const [mapPoints, setMapPoints] = useState([]);

  const fetchMapData = async () => {
    try {
      const promises = CITIES_CONFIG.map(city => 
        axios.get(`${API_BASE_URL}/aggregation/device/${city.id}`)
          .then(res => {
              const data = res.data;
              const last = data && data.length > 0 ? data[data.length - 1] : null;
              return { 
                  ...city, 
                  temp: last ? last.avgTemp : null,
                  pm25: last ? last.avgPm25 : null
              };
          })
      );
      setMapPoints(await Promise.all(promises));
    } catch (e) {
      console.error("Map error:", e);
    }
  };

  useEffect(() => { 
      fetchMapData(); 
      const i = setInterval(fetchMapData, POLL_INTERVAL); 
      return () => clearInterval(i); 
  }, []);

  const selectedCityName = CITIES_CONFIG.find(c => c.id === selectedCityId)?.name;

  return (
    <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden', fontFamily: 'Arial' }}>
      
      <MapSection 
        mapPoints={mapPoints} 
        onCitySelect={setSelectedCityId} 
        selectedCityId={selectedCityId} 
      />

      {selectedCityId && (
        <Dashboard 
            cityId={selectedCityId} 
            cityName={selectedCityName} 
            onClose={() => setSelectedCityId(null)} 
        />
      )}
    </div>
  );
}

export default App;