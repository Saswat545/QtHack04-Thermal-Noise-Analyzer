"""
Tests for quantum noise model
"""
import pytest
import numpy as np
from backend.models.quantum_noise import QuantumNoiseModel

class TestQuantumNoise:
    
    def test_zero_point_at_absolute_zero(self):
        """Test zero-point noise at T=0K"""
        model = QuantumNoiseModel(R=1000, T=0)
        f = 1e9
        psd = model.quantum_psd_at_frequency(f)
        
        # Should equal hfR
        h = 6.626e-34
        expected = h * f * 1000
        
        assert abs(psd - expected) < 1e-40
        
    def test_classical_limit_high_temperature(self):
        """Test quantum noise approaches classical at high T"""
        model = QuantumNoiseModel(R=1000, T=1000)
        f = 1e6
        
        quantum = model.quantum_psd_at_frequency(f)
        classical = 4 * 1.38e-23 * 1000 * 1000
        
        # Should be within 10%
        assert abs(quantum - classical) / classical < 0.1
        
    def test_quantum_correction_factor(self):
        """Test quantum correction factor calculation"""
        model = QuantumNoiseModel(R=1000, T=300)
        correction = model.quantum_correction_factor()
        
        assert correction.shape == model.frequencies.shape
        assert np.all(correction >= 1)  # Quantum >= classical