"""
Quantum Thermal Noise Analyzer - Main API Server
"""
import sys
import os
from pathlib import Path

# Add the backend directory to Python path
sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import numpy as np

# Now use absolute imports
from models.classical_noise import ClassicalNoiseModel
from models.quantum_noise import QuantumNoiseModel
from models.particle_simulation import ResistorSimulation

app = FastAPI(title="Quantum Thermal Noise Analyzer API")

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize models
classical_model = ClassicalNoiseModel()
quantum_model = QuantumNoiseModel()

@app.get("/")
async def root():
    return {
        "name": "Quantum Thermal Noise Analyzer API",
        "version": "1.0.0",
        "status": "running",
        "endpoints": [
            "/api/noise/spectrum",
            "/api/health"
        ]
    }

@app.get("/api/health")
async def health_check():
    return {"status": "healthy", "model": "quantum_noise"}

@app.post("/api/noise/spectrum")
async def get_noise_spectrum(data: dict):
    """Get noise spectrum data"""
    try:
        temperature = data.get('temperature', 300)
        resistance = data.get('resistance', 1000)
        
        quantum_model.T = temperature
        quantum_model.R = resistance
        
        spectrum_data = quantum_model.generate_quantum_noise_spectrum()
        
        return JSONResponse(content=spectrum_data)
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

@app.post("/api/noise/classical")
async def get_classical_noise(data: dict):
    """Get classical noise data"""
    try:
        temperature = data.get('temperature', 300)
        resistance = data.get('resistance', 1000)
        bandwidth = data.get('bandwidth', 100e3)
        
        classical_model.T = temperature
        classical_model.R = resistance
        classical_model.bandwidth = bandwidth
        
        frequencies = np.logspace(1, 12, 500)
        
        return JSONResponse(content={
            'frequencies': frequencies.tolist(),
            'psd': classical_model.psd(frequencies).tolist(),
            'rms_voltage': classical_model.rms_voltage()
        })
    except Exception as e:
        return JSONResponse(content={"error": str(e)}, status_code=500)

if __name__ == "__main__":
    import uvicorn
    print("🚀 Starting Quantum Thermal Noise Analyzer API...")
    print("📍 API will be available at http://localhost:8000")
    print("📍 API Docs at http://localhost:8000/docs")
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)