// frontend/js/main.js
import { ParticleSimulation } from './classical/electron_simulation.js';
import { QuantumNoisePlots } from './quantum/quantum_noise_plots.js';
import { QuantumCorrectionMap } from './quantum/quantum_correction_map.js';
import { ZeroPointAnimation } from './quantum/zero_point_animation.js';

class QuantumThermalNoiseAnalyzer {
    constructor() {
        this.temperature = 300;
        this.resistance = 1000;
        this.mode = 'quantum';
        this.material = 'doped_silicon';
        
        this.particleSim = null;
        this.quantumPlots = null;
        this.correctionMap = null;
        
        this.init();
    }
    
    async init() {
        console.log('Initializing Quantum Thermal Noise Analyzer...');
        
        // Initialize particle simulation
        const canvas = document.getElementById('particle-canvas');
        if (canvas) {
            this.particleSim = new ParticleSimulation(canvas);
            this.particleSim.init(this.temperature, this.resistance, this.material);
        }
        
        // Initialize quantum noise plots
        this.quantumPlots = new QuantumNoisePlots();
        await this.quantumPlots.init();
        
        // Initialize quantum correction heatmap
        this.correctionMap = new QuantumCorrectionMap();
        await this.correctionMap.init();
        
        // Setup event listeners
        this.setupEventListeners();
        
        // Start animation loop
        this.animate();
        
        // Initial data fetch
        this.updateAllPlots();
        
        console.log('Initialization complete!');
    }
    
    setupEventListeners() {
        // Temperature slider
        const tempSlider = document.getElementById('temp-slider');
        const tempValue = document.getElementById('temp-value');
        tempSlider.addEventListener('input', (e) => {
            this.temperature = parseFloat(e.target.value);
            tempValue.textContent = `${this.temperature} K`;
            this.updateAllPlots();
            if (this.particleSim) {
                this.particleSim.updateTemperature(this.temperature);
            }
        });
        
        // Resistance slider
        const resSlider = document.getElementById('res-slider');
        const resValue = document.getElementById('res-value');
        resSlider.addEventListener('input', (e) => {
            this.resistance = parseFloat(e.target.value);
            if (this.resistance >= 1000) {
                resValue.textContent = `${this.resistance/1000} kΩ`;
            } else {
                resValue.textContent = `${this.resistance} Ω`;
            }
            this.updateAllPlots();
            if (this.particleSim) {
                this.particleSim.updateResistance(this.resistance);
            }
        });
        
        // Mode selector
        const modeSelector = document.getElementById('mode-selector');
        modeSelector.addEventListener('change', (e) => {
            this.mode = e.target.value;
            this.updateSpectrumPlot();
            this.updateHeatmap();
        });
        
        // Material selector
        const materialSelector = document.getElementById('material-selector');
        materialSelector.addEventListener('change', (e) => {
            this.material = e.target.value;
            if (this.particleSim) {
                this.particleSim.updateMaterial(this.material);
            }
            this.updateAllPlots();
        });
        
        // Generate bits button
        const generateBtn = document.getElementById('generate-bits');
        if (generateBtn) {
            generateBtn.addEventListener('click', () => {
                this.generateRandomBits();
            });
        }
        
        // Reset view button
        const resetBtn = document.getElementById('reset-view');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                if (this.quantumPlots) {
                    this.quantumPlots.resetView();
                }
            });
        }
    }
    
    async updateAllPlots() {
        await this.updateSpectrumPlot();
        await this.updateTempPlot();
        await this.updateResPlot();
        await this.updateHeatmap();
        await this.updateSensingPlot();
    }
    
    async updateSpectrumPlot() {
        if (this.quantumPlots) {
            await this.quantumPlots.updateSpectrum(
                this.temperature,
                this.resistance,
                this.mode
            );
        }
    }
    
    async updateTempPlot() {
        if (this.quantumPlots) {
            await this.quantumPlots.updateTempPlot(
                this.temperature,
                this.resistance,
                this.mode
            );
        }
    }
    
    async updateResPlot() {
        if (this.quantumPlots) {
            await this.quantumPlots.updateResPlot(
                this.temperature,
                this.resistance,
                this.mode
            );
        }
    }
    
    async updateHeatmap() {
        if (this.correctionMap) {
            await this.correctionMap.update(this.temperature);
        }
    }
    
    async updateSensingPlot() {
        // Update quantum sensing visualization
        const sensingDiv = document.getElementById('sensing-plot');
        if (sensingDiv && this.quantumPlots) {
            await this.quantumPlots.updateSensingPlot(sensingDiv, this.temperature);
        }
    }
    
    async generateRandomBits() {
        try {
            const response = await fetch('/api/qrng/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    temperature: this.temperature,
                    n_bits: 64
                })
            });
            const data = await response.json();
            
            const bitStream = document.querySelector('.bit-stream');
            if (bitStream) {
                bitStream.textContent = data.bits.join('');
            }
            
            const entropySpan = document.getElementById('entropy-value');
            if (entropySpan) {
                entropySpan.textContent = data.entropy.toFixed(3);
            }
        } catch (error) {
            console.error('Error generating bits:', error);
        }
    }
    
    animate() {
        const animateLoop = () => {
            if (this.particleSim) {
                this.particleSim.update();
                this.particleSim.draw();
            }
            requestAnimationFrame(animateLoop);
        };
        animateLoop();
    }
}

// Initialize application when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.app = new QuantumThermalNoiseAnalyzer();
});