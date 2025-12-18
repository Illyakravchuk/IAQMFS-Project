import { MapContainer, TileLayer, CircleMarker, Tooltip as LeafletTooltip, ZoomControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

const MapSection = ({ mapPoints, onCitySelect, selectedCityId }) => {
  
  const getMarkerColor = (pm) => {
    if (!pm) return 'gray';
    if (pm < 15) return '#28a745';
    if (pm < 35) return '#ffc107';
    return '#dc3545';
  };

  return (
    <>
      <MapContainer center={[49.4, 31.0]} zoom={6} style={{ height: "100vh", width: "100%" }} zoomControl={false}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution='&copy; OpenStreetMap' />
        <ZoomControl position="topright" />
        {mapPoints.map(city => (
            <CircleMarker 
                key={city.id} 
                center={[city.lat, city.lng]} 
                pathOptions={{
                    color: 'white', 
                    fillColor: getMarkerColor(city.pm25), 
                    fillOpacity: 1, 
                    weight: 2
                }} 
                radius={12} 
                eventHandlers={{click: () => onCitySelect(city.id)}}
            >
                <LeafletTooltip direction="top" offset={[0, -10]} opacity={1}>
                    <strong>{city.name}</strong><br/>
                    PM2.5: {Math.round(city.pm25)}
                </LeafletTooltip>
            </CircleMarker>
        ))}
      </MapContainer>

      <div style={styles.mapLegend}>
          <h4>🌍 Еко-Моніторинг України</h4>
          <div style={styles.legendItem}><span style={{...styles.dot, background:'#28a745'}}></span> Чисто</div>
          <div style={styles.legendItem}><span style={{...styles.dot, background:'#ffc107'}}></span> Помірно</div>
          <div style={styles.legendItem}><span style={{...styles.dot, background:'#dc3545'}}></span> Небезпечно</div>
      </div>
    </>
  );
};

const styles = {
  mapLegend: { position: 'absolute', top: 20, left: 20, zIndex: 1000, background: 'rgba(255,255,255,0.9)', padding: '15px', borderRadius: '8px', boxShadow: '0 2px 10px rgba(0,0,0,0.2)' },
  legendItem: { display: 'flex', alignItems: 'center', marginBottom: '5px', fontSize: '14px' },
  dot: { width: 12, height: 12, borderRadius: '50%', marginRight: 8, display: 'inline-block' },
};

export default MapSection;