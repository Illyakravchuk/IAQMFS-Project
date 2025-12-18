const AirQualityLegend = ({ metric }) => {

  const scales = {
    temperature: {
      title: 'Температура повітря (°C)',
      items: [
        { 
          color: '#007bff',
          range: '< 10°C', 
          desc: '❄️ Прохолодно. Одягайтесь тепліше, не забувайте про шапку.' 
        },
        { 
          color: '#28a745', 
          range: '10°C - 25°C', 
          desc: '✅ Комфорт. Ідеальна погода для прогулянок та спорту.' 
        },
        { 
          color: '#dc3545', 
          range: '> 25°C', 
          desc: '☀️ Спекотно. Пийте більше води та уникайте прямого сонця.' 
        },
      ]
    },
    co2: {
      title: 'Вуличний CO₂ (Свіжість повітря)',
      items: [
        { 
          color: '#28a745', 
          range: '< 600 ppm', 
          desc: '✅ Повітря свіже. Відкрийте вікна для провітрювання!' 
        },
        { 
          color: '#ffc107', 
          range: '600 - 1000 ppm', 
          desc: '⚠️ Середній рівень (місто). Провітрювати можна, але недовго.' 
        },
        { 
          color: '#dc3545', 
          range: '> 1000 ppm', 
          desc: '🛑 Загазованість (затор/дим). Тримайте вікна ЗАЧИНЕНИМИ.' 
        },
      ]
    },
    pm25: {
      title: 'Вуличний пил PM 2.5 (Мікрочастинки)',
      items: [
        { 
          color: '#28a745', 
          range: '< 15', 
          desc: '✅ Чисто. Ідеальний час для провітрювання та прогулянок.' 
        },
        { 
          color: '#fd7e14', 
          range: '15 - 55', 
          desc: '⚠️ Помірний пил. Провітрюйте обережно, краще через фільтр.' 
        },
        { 
          color: '#dc3545', 
          range: '> 55', 
          desc: '⛔ НЕБЕЗПЕЧНО! Зачиніть вікна! Увімкніть очищувач повітря.' 
        },
      ]
    },
    humidity: {
      title: 'Відносна вологість (Погодні умови)',
      items: [
        { 
          color: '#ffc107', 
          range: '< 30%', 
          desc: '🌵 Сухе повітря. Може підійматися більше пилу.' 
        },
        { 
          color: '#28a745', 
          range: '30% - 70%', 
          desc: '✅ Комфортна вологість. Приємно для прогулянок.' 
        },
        { 
          color: '#17a2b8', 
          range: '> 70%', 
          desc: '💧 Висока вологість. Туман, роса або опади. Відчуття сирості.' 
        },
      ]
    },
    no2: {
      title: 'Діоксид азоту NO₂ (Вихлопні гази)',
      items: [
        { 
          color: '#28a745', 
          range: '< 40 ppb', 
          desc: '✅ Норма. Повітря чисте, безпечно для прогулянок.' 
        },
        { 
          color: '#fd7e14', 
          range: '40 - 80 ppb', 
          desc: '⚠️ Підвищений рівень (активний трафік). Краще не гуляти вздовж доріг.' 
        },
        { 
          color: '#dc3545', 
          range: '> 80 ppb', 
          desc: '⛔ Токсично! Хімічне забруднення. Уникайте перебування на вулиці.' 
        },
      ]
    }
  };

  const currentScale = scales[metric];

  if (!currentScale) return null;

  return (
    <div style={legendContainerStyle}>
      <h4 style={{ marginTop: 0, marginBottom: '15px', color: '#333' }}>
        📢 Інфо (на основі вуличних даних):
      </h4>
      <div style={gridStyle}>
        {currentScale.items.map((item, index) => (
          <div key={index} style={legendItemStyle}>
            <div style={{ ...colorBoxStyle, backgroundColor: item.color }}></div>
            <div>
              <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>
                {currentScale.title.split('(')[0]} {item.range}
              </div>
              <div style={{ fontSize: '0.95em', color: '#555' }}>
                {item.desc}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const legendContainerStyle = {
  marginTop: '20px',
  padding: '20px',
  background: '#ffffff',
  borderRadius: '12px',
  border: '1px solid #e0e0e0',
  boxShadow: '0 4px 12px rgba(0,0,0,0.05)'
};

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', 
  gap: '15px'
};

const legendItemStyle = {
  display: 'flex',
  alignItems: 'center',
  background: '#f8f9fa',
  padding: '12px',
  borderRadius: '8px',
  border: '1px solid #eee'
};

const colorBoxStyle = {
  width: '40px',
  height: '40px',
  borderRadius: '8px',
  marginRight: '15px',
  flexShrink: 0
};

export default AirQualityLegend;