"""
Particle physics engine for visualizing charge carriers
"""
import numpy as np
from dataclasses import dataclass
from typing import List, Tuple, Optional
import random

# Use absolute import
from utils.constants import PhysicalConstants

@dataclass
class Particle:
    """Base particle class for charge carriers"""
    position: np.ndarray
    velocity: np.ndarray
    particle_type: str  # 'electron', 'hole', 'dopant'
    charge: float  # in units of e
    mass: float  # in kg
    temperature: float
    color: str = 'blue'
    
    def update(self, dt: float, T: float, scattering_centers: List[np.ndarray]):
        """
        Update particle position based on Brownian motion and scattering
        """
        # Temperature-dependent diffusion coefficient
        D = 1e-4 * T  # m²/s, simplified
        displacement = np.sqrt(2 * D * dt) * np.random.randn(2)
        self.position += displacement
        
        # Check collisions with scattering centers
        for center in scattering_centers:
            dist = np.linalg.norm(self.position - center)
            if dist < 0.05:  # Collision radius
                # Scatter - randomize velocity
                angle = np.random.uniform(0, 2 * np.pi)
                speed = np.linalg.norm(self.velocity)
                self.velocity = speed * np.array([np.cos(angle), np.sin(angle)])
        
        # Boundary conditions (reflective)
        self.position = np.clip(self.position, 0, 1)
        
        # Update color based on temperature
        self._update_color(T)
    
    def _update_color(self, T):
        """Change color based on temperature"""
        if T < 100:
            self.color = 'darkblue'
        elif T < 200:
            self.color = 'blue'
        elif T < 300:
            self.color = 'cyan'
        elif T < 400:
            self.color = 'yellow'
        else:
            self.color = 'red'

class ResistorSimulation:
    """
    Complete resistor simulation with all charge carriers
    """
    
    def __init__(self, 
                 n_electrons=150,
                 n_holes=50,
                 n_dopants=30,
                 temperature=300,
                 resistance=1000,
                 material='doped_silicon'):
        
        self.n_electrons = n_electrons
        self.n_holes = n_holes
        self.n_dopants = n_dopants
        self.temperature = temperature
        self.resistance = resistance
        self.material = material
        self.constants = PhysicalConstants()
        
        # Initialize particles
        self.electrons = []
        self.holes = []
        self.dopants = []
        
        self._initialize_particles()
        
    def _initialize_particles(self):
        """Create initial particle distributions"""
        # Electrons (negative charge)
        for _ in range(self.n_electrons):
            electron = Particle(
                position=np.random.rand(2),
                velocity=np.random.randn(2) * 0.1,
                particle_type='electron',
                charge=-1,
                mass=9.11e-31,
                temperature=self.temperature,
                color='blue'
            )
            self.electrons.append(electron)
        
        # Holes (positive charge) - only for semiconductors
        if self.material != 'metal':
            for _ in range(self.n_holes):
                hole = Particle(
                    position=np.random.rand(2),
                    velocity=np.random.randn(2) * 0.05,  # Slower than electrons
                    particle_type='hole',
                    charge=+1,
                    mass=9.11e-31 * 2,  # Effective mass larger
                    temperature=self.temperature,
                    color='orange'
                )
                self.holes.append(hole)
        
        # Dopants (fixed scattering centers) - only for doped silicon
        if self.material == 'doped_silicon':
            for _ in range(self.n_dopants):
                dopant = Particle(
                    position=np.random.rand(2),
                    velocity=np.zeros(2),  # Fixed position
                    particle_type='dopant',
                    charge=np.random.choice([-1, +1]),  # Acceptor or donor
                    mass=1e-25,  # Much heavier
                    temperature=self.temperature,
                    color='red' if np.random.random() > 0.5 else 'purple'
                )
                self.dopants.append(dopant)
    
    def update(self, dt=0.01):
        """
        Update all particles for one time step
        """
        # Get scattering centers (dopant positions)
        scattering_centers = [d.position for d in self.dopants]
        
        # Update electrons
        for electron in self.electrons[:]:  # Use slice copy for safe removal
            electron.update(dt, self.temperature, scattering_centers)
            
            # Electron-hole recombination probability (only if holes exist)
            if self.holes:
                for hole in self.holes[:]:
                    if np.linalg.norm(electron.position - hole.position) < 0.03:
                        if random.random() < 0.01 * (self.temperature / 300):
                            # Recombination event
                            if electron in self.electrons:
                                self.electrons.remove(electron)
                            if hole in self.holes:
                                self.holes.remove(hole)
                            break
        
        # Update holes
        for hole in self.holes[:]:
            hole.update(dt, self.temperature, scattering_centers)
        
        # Thermal generation of electron-hole pairs (for semiconductors)
        if self.material != 'metal' and self.temperature > 200:
            n_new = int(0.01 * (self.temperature / 300))
            for _ in range(n_new):
                if len(self.electrons) < 200:  # Limit population
                    electron = Particle(
                        position=np.random.rand(2),
                        velocity=np.random.randn(2) * 0.1,
                        particle_type='electron',
                        charge=-1,
                        mass=9.11e-31,
                        temperature=self.temperature,
                        color='blue'
                    )
                    self.electrons.append(electron)
                    
                    hole = Particle(
                        position=electron.position.copy(),
                        velocity=np.random.randn(2) * 0.05,
                        particle_type='hole',
                        charge=+1,
                        mass=9.11e-31 * 2,
                        temperature=self.temperature,
                        color='orange'
                    )
                    self.holes.append(hole)
    
    def get_particle_data(self):
        """
        Get current particle positions and properties for visualization
        """
        return {
            'electrons': {
                'positions': [e.position.tolist() for e in self.electrons],
                'velocities': [e.velocity.tolist() for e in self.electrons],
                'colors': [e.color for e in self.electrons]
            },
            'holes': {
                'positions': [h.position.tolist() for h in self.holes],
                'velocities': [h.velocity.tolist() for h in self.holes],
                'colors': [h.color for h in self.holes]
            },
            'dopants': {
                'positions': [d.position.tolist() for d in self.dopants],
                'colors': [d.color for d in self.dopants]
            },
            'statistics': {
                'n_electrons': len(self.electrons),
                'n_holes': len(self.holes),
                'n_dopants': len(self.dopants),
                'temperature': self.temperature
            }
        }
    
    def update_temperature(self, T):
        """Update system temperature"""
        self.temperature = T
        
    def update_resistance(self, R):
        """Update resistance (affects scattering center density)"""
        self.resistance = R
        # Scale dopant density with resistance
        if self.material == 'doped_silicon':
            target_dopants = int(30 * (R / 1000))
            self._adjust_dopant_count(target_dopants)
    
    def _adjust_dopant_count(self, target):
        """Add or remove dopants to match target count"""
        current = len(self.dopants)
        if target > current:
            for _ in range(target - current):
                dopant = Particle(
                    position=np.random.rand(2),
                    velocity=np.zeros(2),
                    particle_type='dopant',
                    charge=np.random.choice([-1, +1]),
                    mass=1e-25,
                    temperature=self.temperature,
                    color='red' if np.random.random() > 0.5 else 'purple'
                )
                self.dopants.append(dopant)
        elif target < current:
            self.dopants = self.dopants[:target]
    
    def update_material(self, material):
        """Update material type"""
        self.material = material
        # Reinitialize particles for new material
        self.electrons = []
        self.holes = []
        self.dopants = []
        self._initialize_particles()