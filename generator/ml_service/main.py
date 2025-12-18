import os
import warnings
import pandas as pd
import numpy as np
from sqlalchemy import create_engine, text
from sklearn.ensemble import GradientBoostingRegressor
from datetime import timedelta
from dotenv import load_dotenv

warnings.filterwarnings("ignore")

load_dotenv()
DB_URL = os.getenv("DATABASE_URL")

if DB_URL and "?schema=public" in DB_URL:
    DB_URL = DB_URL.replace("?schema=public", "")

engine = create_engine(DB_URL)

def get_training_data(sensor_id, limit=3000):
    query = text(f"""
        SELECT timestamp, pm25, co2, temperature, humidity, no2 
        FROM "CleanedReading"
        WHERE "sensorId" = {sensor_id}
        ORDER BY timestamp DESC
        LIMIT {limit}
    """)
    
    with engine.connect() as conn:
        df = pd.read_sql(query, conn)
    
    return df.sort_values(by="timestamp")

def train_and_predict(df, hours_ahead=24):
    if df.empty or len(df) < 50:
        return None, None

    df['hour_sin'] = np.sin(2 * np.pi * df['timestamp'].dt.hour / 24)
    df['hour_cos'] = np.cos(2 * np.pi * df['timestamp'].dt.hour / 24)
    
    features = ['hour_sin', 'hour_cos']
    X = df[features]
    
    last_timestamp = df['timestamp'].max()
    hours_ago = (last_timestamp - df['timestamp']).dt.total_seconds() / 3600.0
    decay_rate = 0.05 
    weights = np.exp(-decay_rate * hours_ago)
    
    future_timestamps = []
    last_time = df['timestamp'].iloc[-1]
    
    for i in range(1, hours_ahead + 1):
        future_timestamps.append(last_time + timedelta(hours=i))
    
    if not future_timestamps: return None, None

    future_df = pd.DataFrame({'timestamp': future_timestamps})
    future_df['hour_sin'] = np.sin(2 * np.pi * future_df['timestamp'].dt.hour / 24)
    future_df['hour_cos'] = np.cos(2 * np.pi * future_df['timestamp'].dt.hour / 24)
    future_X = future_df[features]

    bounds = {
        'temperature': {'min': -25, 'max': 45}, 
        'co2': {'min': 350, 'max': 3000},
        'pm25': {'min': 0, 'max': 500},
        'humidity': {'min': 0, 'max': 100}, 
        'no2': {'min': 0, 'max': 200}        
    }

    predictions = {}

    for col in ['pm25', 'co2', 'temperature', 'humidity', 'no2']:
        y = df[col]
        
        model = GradientBoostingRegressor(
            n_estimators=300,       
            learning_rate=0.05, 
            max_depth=4,            
            random_state=42
        )
        
        model.fit(X, y, sample_weight=weights)
        
        raw_pred = model.predict(future_X)
        predictions[col] = np.clip(raw_pred, bounds[col]['min'], bounds[col]['max'])

    return future_timestamps, predictions

def save_forecast(sensor_id, timestamps, predictions):
    with engine.connect() as conn:
        conn.execute(text(f'DELETE FROM "Forecast" WHERE "sensorId" = {sensor_id}'))
        conn.commit()

    data = []
    for i, ts in enumerate(timestamps):
        data.append({
            'sensorId': sensor_id,
            'timestamp': ts,
            'pm25': round(predictions['pm25'][i]),
            'co2': round(predictions['co2'][i]),
            'temperature': round(predictions['temperature'][i], 1),
            'humidity': round(predictions['humidity'][i]),
            'no2': round(predictions['no2'][i])
        })
    
    if data:
        df_forecast = pd.DataFrame(data)
        df_forecast.to_sql('Forecast', engine, if_exists='append', index=False)
        print(f"Forecast updated for Sensor {sensor_id} (24h ahead)")

def main():
    print("ML Service Started...")
    sensors = [1, 2, 3, 4, 5, 6] 
    
    for sensor_id in sensors:
        try:
            df = get_training_data(sensor_id)
            if len(df) < 50:
                print(f"Sensor {sensor_id}: Not enough data.")
                continue
                
            timestamps, preds = train_and_predict(df)
            if timestamps:
                save_forecast(sensor_id, timestamps, preds)
        except Exception as e:
            print(f"Error for sensor {sensor_id}: {e}")

if __name__ == "__main__":
    main()