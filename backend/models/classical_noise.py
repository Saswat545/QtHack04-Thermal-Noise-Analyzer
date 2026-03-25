"""
Classical thermal noise simulation based on Johnson-Nyquist formula
"""
import numpy as np
from scipy import signal

# Use absolute import
from utils.constants import PhysicalConstants

class ClassicalNoiseModel:
    """Johnson-Nyquist thermal noise model"""
    
    def __init__(self, R=1000, T=300, bandwidth=100e3):
        """
        Initialize classical noise model
        
        Parameters:
        -----------
        R : float
            Resistance in ohms
        T : float
            Temperature in Kelvin
        bandwidth : float
            Measurement bandwidth in Hz
        """
        self.R = R
        self.T = T
        self.bandwidth = bandwidth
        self.constants = PhysicalConstants()
        
    def rms_voltage(self):
        """Calculate RMS noise voltage"""
        return np.sqrt(4 * self.constants.k_B * self.T * self.R * self.bandwidth)
    
    def rms_voltage_at_temperature(self, T):
        """Calculate RMS voltage at given temperature"""
        return np.sqrt(4 * self.constants.k_B * T * self.R * self.bandwidth)
    
    def rms_voltage_at_resistance(self, R):
        """Calculate RMS voltage at given resistance"""
        return np.sqrt(4 * self.constants.k_B * self.T * R * self.bandwidth)
    
    def psd(self, frequencies):
        """
        Power Spectral Density (flat)
        
        Parameters:
        -----------
        frequencies : array_like
            Frequency points for evaluation
            
        Returns:
        --------
        array_like : PSD values in V²/Hz
        """
        return 4 * self.constants.k_B * self.T * self.R * np.ones_like(frequencies)
    
    def generate_time_series(self, duration=1.0, fs=200e3):
        """
        Generate time-domain noise signal
        
        Parameters:
        -----------
        duration : float
            Duration in seconds
        fs : float
            Sampling frequency in Hz
            
        Returns:
        --------
        tuple : (time_array, signal_array)
        """
        n_samples = int(duration * fs)
        time = np.linspace(0, duration, n_samples)
        
        # Generate white Gaussian noise
        variance = 4 * self.constants.k_B * self.T * self.R * (fs / 2)
        noise = np.sqrt(variance) * np.random.randn(n_samples)
        
        # Apply anti-aliasing filter
        sos = signal.butter(4, self.bandwidth, 'low', fs=fs, output='sos')
        filtered_noise = signal.sosfilt(sos, noise)
        
        return time, filtered_noise
    
    def update_parameters(self, R=None, T=None, bandwidth=None):
        """Update model parameters"""
        if R is not None:
            self.R = R
        if T is not None:
            self.T = T
        if bandwidth is not None:
            self.bandwidth = bandwidth
            
    def get_noise_power(self):
        """Calculate total noise power (W)"""
        return (self.rms_voltage() ** 2) / self.R
    
    def noise_temperature_relation(self, T_range):
        """Calculate noise voltage for temperature range"""
        T_range = np.array(T_range)
        return np.sqrt(4 * self.constants.k_B * T_range * self.R * self.bandwidth)