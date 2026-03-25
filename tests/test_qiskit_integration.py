"""
Tests for Qiskit QRNG integration
"""
import pytest
import numpy as np
from backend.quantum.qiskit_rng import QuantumRNG

class TestQiskitRNG:
    
    def test_bit_generation(self):
        """Test random bit generation"""
        rng = QuantumRNG()
        bits = rng.generate_bits(n_bits=100)
        
        assert len(bits) == 100
        assert set(bits).issubset({0, 1})
        
    def test_entropy_calculation(self):
        """Test entropy calculation"""
        rng = QuantumRNG()
        
        # Perfectly random bits
        bits = np.random.randint(0, 2, 1000)
        entropy = rng.calculate_entropy(bits)
        
        assert entropy > 0.99
        
        # All zeros
        bits = np.zeros(1000)
        entropy = rng.calculate_entropy(bits)
        
        assert entropy == 0
        
    def test_randomness_tests(self):
        """Test NIST randomness tests"""
        rng = QuantumRNG()
        bits = rng.generate_bits(n_bits=1000)
        
        results = rng.nist_randomness_test(bits)
        
        assert 'frequency_test' in results
        assert 'runs_test' in results