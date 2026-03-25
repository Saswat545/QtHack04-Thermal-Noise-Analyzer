# backend/quantum/qiskit_rng.py
import numpy as np
from qiskit import QuantumCircuit, execute, Aer
from qiskit.providers.aer.noise import NoiseModel
from qiskit.providers.aer.noise.errors import thermal_relaxation_error
from qiskit.providers.aer.noise import thermal_relaxation_noise
import scipy.stats as stats

class QuantumRNG:
    """Quantum Random Number Generator using zero-point fluctuations"""
    
    def __init__(self):
        self.backend = Aer.get_backend('qasm_simulator')
        self.noise_model = None
        self.temperature = 0.01  # mK temperatures for quantum regime
        
    def create_noise_model(self, temperature):
        """Create noise model with quantum-corrected thermal noise"""
        noise_model = NoiseModel()
        
        # Quantum-corrected thermal noise parameters
        t1 = 100e-6  # Relaxation time (100 μs)
        t2 = 50e-6   # Dephasing time (50 μs)
        
        # Calculate thermal occupation number with zero-point
        omega = 2 * np.pi * 5e9  # 5 GHz qubit frequency
        hbar = 1.0546e-34
        k_B = 1.38e-23
        
        if temperature > 0:
            n_th = 1 / (np.exp(hbar * omega / (k_B * temperature)) - 1)
        else:
            n_th = 0
            
        # Include zero-point fluctuations (always present)
        quantum_correction = 0.5  # Zero-point contribution
        
        # Thermal relaxation error
        error = thermal_relaxation_error(t1, t2, temperature, n_th + quantum_correction)
        
        # Add to all qubits
        noise_model.add_all_qubit_quantum_error(error, ['x', 'y', 'z'])
        
        return noise_model
    
    def generate_bits(self, n_bits=100, temperature=0.01):
        """Generate random bits using quantum noise"""
        self.temperature = temperature
        self.noise_model = self.create_noise_model(temperature)
        
        bits = []
        
        for _ in range(n_bits):
            # Create superposition circuit
            qc = QuantumCircuit(1, 1)
            qc.h(0)  # Create superposition
            qc.measure(0, 0)
            
            # Run with noise
            job = execute(qc, self.backend, 
                         noise_model=self.noise_model,
                         shots=1)
            result = job.result()
            counts = result.get_counts()
            
            # Extract bit (0 or 1)
            bit = int(list(counts.keys())[0])
            bits.append(bit)
            
        return np.array(bits)
    
    def calculate_entropy(self, bits):
        """Calculate Shannon entropy of generated bits"""
        n_ones = np.sum(bits)
        n_bits = len(bits)
        p = n_ones / n_bits if n_bits > 0 else 0
        
        if p == 0 or p == 1:
            return 0
        return -p * np.log2(p) - (1-p) * np.log2(1-p)
    
    def nist_randomness_test(self, bits):
        """Simple randomness test suite"""
        n_bits = len(bits)
        results = {}
        
        # 1. Frequency (Monobit) Test
        n_ones = np.sum(bits)
        s = abs(2 * n_ones - n_bits) / np.sqrt(n_bits)
        p_value_freq = stats.erfc(s / np.sqrt(2))
        results['frequency_test'] = p_value_freq > 0.01
        
        # 2. Runs Test
        runs = 1
        for i in range(1, n_bits):
            if bits[i] != bits[i-1]:
                runs += 1
        
        pi = n_ones / n_bits
        expected_runs = 1 + 2 * n_bits * pi * (1 - pi)
        var_runs = 2 * n_bits * pi * (1 - pi) * (2 * n_bits * pi * (1 - pi) - 1)
        z = (runs - expected_runs) / np.sqrt(var_runs)
        p_value_runs = stats.erfc(abs(z) / np.sqrt(2))
        results['runs_test'] = p_value_runs > 0.01
        
        # 3. Autocorrelation Test
        autocorr = np.corrcoef(bits[:-1], bits[1:])[0,1]
        results['autocorrelation'] = abs(autocorr) < 0.1
        
        results['overall_pass'] = all(results.values())
        
        return results
    
    def generate_high_entropy_bits(self, n_bits=256, temperature=0.01):
        """Generate high-quality random bits with entropy extraction"""
        raw_bits = self.generate_bits(n_bits * 2, temperature)
        
        # Von Neumann extractor (simple randomness extraction)
        extracted = []
        for i in range(0, len(raw_bits) - 1, 2):
            if raw_bits[i] != raw_bits[i+1]:
                extracted.append(raw_bits[i])
                if len(extracted) >= n_bits:
                    break
                    
        return np.array(extracted[:n_bits])