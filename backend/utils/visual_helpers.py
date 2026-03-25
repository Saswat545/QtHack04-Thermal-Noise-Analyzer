"""
Helper functions for data formatting and visualization
"""
import numpy as np
import json
from typing import Any, Dict, List, Union

class VisualHelpers:
    """Utility functions for visualization data formatting"""
    
    @staticmethod
    def format_for_plotly(data: Union[np.ndarray, List], as_string=False):
        """Convert numpy array to format compatible with Plotly"""
        if isinstance(data, np.ndarray):
            formatted = data.tolist()
        else:
            formatted = list(data)
        
        if as_string:
            return json.dumps(formatted)
        return formatted
    
    @staticmethod
    def get_color_for_temperature(temperature: float, min_temp=0, max_temp=500):
        """Get color based on temperature (blue= cold, red= hot)"""
        # Normalize temperature
        norm = (temperature - min_temp) / (max_temp - min_temp)
        norm = np.clip(norm, 0, 1)
        
        # Color gradient: blue (0) -> cyan (0.33) -> yellow (0.66) -> red (1)
        if norm < 0.33:
            # Blue to cyan
            r = 0
            g = int(255 * (norm / 0.33))
            b = 255
        elif norm < 0.66:
            # Cyan to yellow
            r = int(255 * ((norm - 0.33) / 0.33))
            g = 255
            b = int(255 * (1 - (norm - 0.33) / 0.33))
        else:
            # Yellow to red
            r = 255
            g = int(255 * (1 - (norm - 0.66) / 0.34))
            b = 0
        
        return f'rgb({r}, {g}, {b})'
    
    @staticmethod
    def format_noise_power(noise_power: float):
        """Format noise power with appropriate units"""
        if noise_power < 1e-12:
            return f"{noise_power * 1e15:.2f} fW"
        elif noise_power < 1e-9:
            return f"{noise_power * 1e12:.2f} pW"
        elif noise_power < 1e-6:
            return f"{noise_power * 1e9:.2f} nW"
        elif noise_power < 1e-3:
            return f"{noise_power * 1e6:.2f} μW"
        elif noise_power < 1:
            return f"{noise_power * 1e3:.2f} mW"
        else:
            return f"{noise_power:.2f} W"
    
    @staticmethod
    def calculate_psd_units(psd: float, unit='V2/Hz'):
        """Convert PSD to appropriate units for display"""
        if psd < 1e-18:
            return psd * 1e18, f'a{unit}'
        elif psd < 1e-15:
            return psd * 1e15, f'f{unit}'
        elif psd < 1e-12:
            return psd * 1e12, f'p{unit}'
        elif psd < 1e-9:
            return psd * 1e9, f'n{unit}'
        elif psd < 1e-6:
            return psd * 1e6, f'μ{unit}'
        elif psd < 1e-3:
            return psd * 1e3, f'm{unit}'
        else:
            return psd, unit
    
    @staticmethod
    def generate_legend_data():
        """Generate legend data for visualizations"""
        return {
            'electrons': {
                'color': '#00aaff',
                'label': 'Electrons (conduction)',
                'description': 'Negative charge carriers, random thermal motion'
            },
            'holes': {
                'color': '#ffaa00',
                'label': 'Holes',
                'description': 'Positive charge carriers, slower than electrons'
            },
            'dopants': {
                'color': '#ff3366',
                'label': 'Dopants/Ions',
                'description': 'Fixed scattering centers'
            },
            'phonons': {
                'color': '#88ff88',
                'label': 'Phonons',
                'description': 'Lattice vibrations'
            },
            'quantum_fluctuations': {
                'color': '#ff33cc',
                'label': 'Zero-Point Fluctuations',
                'description': 'Quantum vacuum fluctuations'
            }
        }
    
    @staticmethod
    def create_tooltip_html(title: str, content: str, equation: str = None):
        """Create HTML tooltip for educational content"""
        html = f"""
        <div class="tooltip">
            <strong>{title}</strong><br>
            {content}
        """
        if equation:
            html += f"""
            <div class="equation" style="font-family: monospace; margin-top: 8px; padding: 4px; background: rgba(0,0,0,0.3); border-radius: 4px;">
                {equation}
            </div>
            """
        html += "</div>"
        return html