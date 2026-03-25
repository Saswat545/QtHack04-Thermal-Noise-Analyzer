"""
Tests for classical noise model
"""
import pytest
import numpy as np
from backend.models.classical_noise import ClassicalNoiseModel

class TestClassicalNoise:
    
    def test_rms_voltage_calculation(self):
        """Test RMS voltage calculation"""
        model = ClassicalNoiseModel(R=1000, T=300, bandwidth=100e3)
        V_rms = model.rms_voltage()
        
        kB = 1.380649e-23
        expected = np.sqrt(4 * kB * 300 * 1000 * 100e3)
        
        assert abs(V_rms - expected) < 1e-10
        
    def test_psd_flat(self):
        """Test PSD is flat with frequency"""
        model = ClassicalNoiseModel(R=1000, T=300)
        frequencies = np.array([10, 100, 1000, 10000, 100000])
        psd = model.psd(frequencies)
        
        assert np.allclose(psd, psd[0])
        
    def test_temperature_dependence(self):
        """Test noise increases with temperature"""
        model = ClassicalNoiseModel(R=1000)
        
        V_cold = model.rms_voltage_at_temperature(100)
        V_hot = model.rms_voltage_at_temperature(400)
        
        assert V_hot > V_cold
        
    def test_resistance_dependence(self):
        """Test noise increases with resistance"""
        model = ClassicalNoiseModel(T=300)
        
        V_low = model.rms_voltage_at_resistance(100)
        V_high = model.rms_voltage_at_resistance(10000)
        
        assert V_high > V_low