"""
Quantum-corrected thermal noise using Callen-Welton fluctuation-dissipation theorem
"""
import numpy as np

# Use absolute import
from utils.constants import PhysicalConstants

class QuantumNoiseModel:
    """
    Callen-Welton quantum noise model
    Includes zero-point fluctuations and quantum corrections
    """
    
    def __init__(self, R=1000, T=300, freq_range=(1e3, 1e12)):
        """
        Initialize quantum noise model
        
        Parameters:
        -----------
        R : float
            Resistance in ohms
        T : float
            Temperature in Kelvin
        freq_range : tuple
            (min_freq, max_freq) in Hz
        """
        self.R = R
        self.T = T
        self.f_min, self.f_max = freq_range
        self.constants = PhysicalConstants()
        
        # Generate frequency array (log scale)
        self.frequencies = np.logspace(
            np.log10(self.f_min),
            np.log10(self.f_max),
            500
        )
        
    def classical_psd(self):
        """Classical Johnson-Nyquist PSD"""
        return 4 * self.constants.k_B * self.T * self.R * np.ones_like(self.frequencies)
    
    def quantum_psd(self):
        """
        Full quantum PSD from Callen-Welton formula
        
        S_V(ω) = 2R * ℏω * [1/(e^(ℏω/kT) - 1) + 1/2]
        """
        omega = 2 * np.pi * self.frequencies
        hbar_omega = self.constants.hbar * omega
        kT = self.constants.k_B * self.T
        
        # Bose-Einstein occupation number
        if self.T > 0:
            # Avoid division by zero for very low frequencies
            with np.errstate(divide='ignore', invalid='ignore'):
                n_omega = 1 / (np.exp(hbar_omega / kT) - 1)
                n_omega = np.nan_to_num(n_omega, nan=0, posinf=0)
        else:
            n_omega = 0  # At T=0, no thermal photons
        
        # Symmetrized quantum noise
        S_V = 2 * self.R * hbar_omega * (n_omega + 0.5)
        
        return S_V
    
    def quantum_psd_at_frequency(self, f):
        """Calculate quantum PSD at a single frequency"""
        omega = 2 * np.pi * f
        hbar_omega = self.constants.hbar * omega
        kT = self.constants.k_B * self.T
        
        if self.T > 0 and hbar_omega / kT < 100:
            n_omega = 1 / (np.exp(hbar_omega / kT) - 1)
        else:
            n_omega = 0
            
        return 2 * self.R * hbar_omega * (n_omega + 0.5)
    
    def zero_point_psd(self):
        """Zero-point fluctuations only (T=0K)"""
        omega = 2 * np.pi * self.frequencies
        return self.R * self.constants.hbar * omega
    
    def quantum_correction_factor(self):
        """Ratio of quantum to classical PSD"""
        quantum = self.quantum_psd()
        classical = self.classical_psd()
        
        # Avoid division by zero
        classical = np.maximum(classical, 1e-30)
        return quantum / classical
    
    def generate_quantum_noise_spectrum(self):
        """
        Generate complete quantum noise spectrum data for visualization
        
        Returns:
        --------
        dict : Contains frequencies and PSDs for different models
        """
        try:
            classical = self.classical_psd()
            quantum = self.quantum_psd()
            zero_point = self.zero_point_psd()
            correction = self.quantum_correction_factor()
            
            return {
                'frequencies': self.frequencies.tolist(),
                'classical_psd': classical.tolist(),
                'quantum_psd': quantum.tolist(),
                'zero_point_psd': zero_point.tolist(),
                'correction_factor': correction.tolist()
            }
        except Exception as e:
            print(f"Error generating spectrum: {e}")
            # Return fallback data
            return {
                'frequencies': self.frequencies.tolist(),
                'classical_psd': [1e-20] * len(self.frequencies),
                'quantum_psd': [1e-20] * len(self.frequencies),
                'zero_point_psd': [1e-20] * len(self.frequencies),
                'correction_factor': [1.0] * len(self.frequencies)
            }