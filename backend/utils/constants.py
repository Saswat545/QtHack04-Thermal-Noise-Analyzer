"""
Physical constants for thermal noise calculations
"""
import numpy as np

class PhysicalConstants:
    """Centralized physical constants"""
    
    # Boltzmann constant (J/K)
    k_B = 1.380649e-23
    
    # Planck constant (J·s)
    h = 6.62607015e-34
    
    # Reduced Planck constant (J·s)
    hbar = 1.054571817e-34
    
    # Electron charge (C)
    e = 1.602176634e-19
    
    # Electron mass (kg)
    m_e = 9.1093837e-31
    
    # Speed of light (m/s)
    c = 299792458
    
    # Vacuum permittivity (F/m)
    epsilon_0 = 8.8541878128e-12
    
    # Absolute zero (K)
    absolute_zero = 0
    
    # Room temperature (K)
    room_temperature = 298.15
    
    @staticmethod
    def thermal_energy(T):
        """Calculate thermal energy k_B T (J)"""
        return PhysicalConstants.k_B * T
    
    @staticmethod
    def thermal_voltage(T):
        """Thermal voltage k_B T / e (V)"""
        return PhysicalConstants.k_B * T / PhysicalConstants.e
    
    @staticmethod
    def quantum_energy(frequency):
        """Quantum energy hf (J)"""
        return PhysicalConstants.h * frequency
    
    @staticmethod
    def zero_point_energy(frequency):
        """Zero-point energy hf/2 (J)"""
        return PhysicalConstants.h * frequency / 2