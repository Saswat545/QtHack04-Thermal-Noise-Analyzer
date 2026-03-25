// frontend/js/quantum/quantum_noise_plots.js
import Plotly from 'plotly.js-dist';

export class QuantumNoisePlots {
    constructor() {
        this.frequencies = [];
        this.classicalPSD = [];
        this.quantumPSD = [];
        this.zeroPointPSD = [];
    }
    
    async init() {
        // Initialize with default values
        await this.fetchNoiseData(300, 1000, 'quantum');
    }
    
    async fetchNoiseData(temperature, resistance, mode) {
        try {
            const response = await fetch('/api/noise/spectrum', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ temperature, resistance, mode })
            });
            const data = await response.json();
            
            this.frequencies = data.frequencies;
            this.classicalPSD = data.classical_psd;
            this.quantumPSD = data.quantum_psd;
            this.zeroPointPSD = data.zero_point_psd;
            
            return data;
        } catch (error) {
            console.error('Error fetching noise data:', error);
            // Fallback to simulated data
            this.generateSimulatedData(temperature, resistance);
        }
    }
    
    generateSimulatedData(temperature, resistance) {
        // Generate log-spaced frequencies from 10Hz to 100THz
        this.frequencies = [];
        for (let i = 0; i < 500; i++) {
            this.frequencies.push(Math.pow(10, 1 + i * 10 / 500));
        }
        
        const kB = 1.38e-23;
        const h = 6.626e-34;
        
        this.classicalPSD = this.frequencies.map(() => 4 * kB * temperature * resistance);
        this.quantumPSD = this.frequencies.map(f => {
            const omega = 2 * Math.PI * f;
            const hbarOmega = (h / (2 * Math.PI)) * omega;
            const kT = kB * temperature;
            const nOmega = temperature > 0 ? 1 / (Math.exp(hbarOmega / kT) - 1) : 0;
            return 2 * resistance * hbarOmega * (nOmega + 0.5);
        });
        this.zeroPointPSD = this.frequencies.map(f => {
            const omega = 2 * Math.PI * f;
            const hbarOmega = (h / (2 * Math.PI)) * omega;
            return resistance * hbarOmega;
        });
    }
    
    async updateSpectrum(temperature, resistance, mode) {
        await this.fetchNoiseData(temperature, resistance, mode);
        
        const traceClassical = {
            x: this.frequencies,
            y: this.classicalPSD,
            type: 'scatter',
            mode: 'lines',
            name: 'Classical (Johnson-Nyquist)',
            line: { color: '#ffaa00', width: 2, dash: 'dot' }
        };
        
        const traceQuantum = {
            x: this.frequencies,
            y: this.quantumPSD,
            type: 'scatter',
            mode: 'lines',
            name: 'Quantum (Callen-Welton)',
            line: { color: '#00ffaa', width: 3 }
        };
        
        const traceZeroPoint = {
            x: this.frequencies,
            y: this.zeroPointPSD,
            type: 'scatter',
            mode: 'lines',
            name: 'Zero-Point (T=0K)',
            line: { color: '#ff33cc', width: 2, dash: 'dash' }
        };
        
        let traces = [];
        if (mode === 'classical') {
            traces = [traceClassical];
        } else if (mode === 'quantum') {
            traces = [traceQuantum];
        } else if (mode === 'zero-point') {
            traces = [traceZeroPoint];
        } else {
            traces = [traceClassical, traceQuantum, traceZeroPoint];
        }
        
        const layout = {
            title: {
                text: `Noise Power Spectral Density<br><sub>T = ${temperature}K, R = ${resistance}Ω</sub>`,
                font: { size: 14, color: '#e0e0ff' }
            },
            xaxis: {
                title: 'Frequency (Hz)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            yaxis: {
                title: 'PSD (V²/Hz)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' },
            hovermode: 'closest',
            legend: {
                x: 0.02,
                y: 0.98,
                bgcolor: 'rgba(0,0,0,0.6)',
                bordercolor: '#3366ff',
                borderwidth: 1
            }
        };
        
        const config = {
            responsive: true,
            displayModeBar: true,
            modeBarButtonsToRemove: ['lasso2d', 'select2d']
        };
        
        Plotly.newPlot('spectrum-plot', traces, layout, config);
    }
    
    async updateTempPlot(temperature, resistance, mode) {
        // Generate temperature range from 0 to 500K
        const temps = [];
        const classicalNoise = [];
        const quantumNoise = [];
        
        for (let T = 0; T <= 500; T += 10) {
            temps.push(T);
            
            const kB = 1.38e-23;
            const bandwidth = 100e3;
            const classical = Math.sqrt(4 * kB * T * resistance * bandwidth) * 1000; // in mV
            
            // Quantum correction (simplified)
            const quantum = classical * Math.sqrt(1 + 1 / (T + 1)) * 0.95;
            
            classicalNoise.push(classical);
            quantumNoise.push(quantum);
        }
        
        const traceClassical = {
            x: temps,
            y: classicalNoise,
            type: 'scatter',
            mode: 'lines',
            name: 'Classical (√T)',
            line: { color: '#ffaa00', width: 3 }
        };
        
        const traceQuantum = {
            x: temps,
            y: quantumNoise,
            type: 'scatter',
            mode: 'lines',
            name: 'Quantum Corrected',
            line: { color: '#00ffaa', width: 3, dash: 'dash' }
        };
        
        // Mark current temperature
        const currentPoint = {
            x: [temperature],
            y: [mode === 'classical' ? classicalNoise[temps.indexOf(temperature)] : quantumNoise[temps.indexOf(temperature)]],
            type: 'scatter',
            mode: 'markers',
            name: 'Current',
            marker: { size: 12, color: '#ff3366', symbol: 'circle' }
        };
        
        let traces = [traceClassical, traceQuantum, currentPoint];
        
        const layout = {
            title: 'Noise Voltage vs Temperature',
            xaxis: {
                title: 'Temperature (K)',
                gridcolor: '#3355aa',
                color: '#e0e0ff',
                zerolinecolor: '#3366ff'
            },
            yaxis: {
                title: 'RMS Noise Voltage (mV)',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' },
            shapes: [{
                type: 'line',
                x0: temperature,
                x1: temperature,
                y0: 0,
                y1: Math.max(...classicalNoise),
                line: { color: '#ff3366', width: 2, dash: 'dot' }
            }]
        };
        
        Plotly.newPlot('temp-plot', traces, layout);
    }
    
    async updateResPlot(temperature, resistance, mode) {
        // Generate resistance range from 100Ω to 1MΩ (log scale)
        const resistances = [];
        const classicalNoise = [];
        const quantumNoise = [];
        
        const kB = 1.38e-23;
        const bandwidth = 100e3;
        
        for (let R = 100; R <= 1e6; R *= 1.1) {
            resistances.push(R);
            const classical = Math.sqrt(4 * kB * temperature * R * bandwidth) * 1000;
            const quantum = classical * Math.sqrt(1 + 1 / (temperature + 1)) * 0.95;
            
            classicalNoise.push(classical);
            quantumNoise.push(quantum);
        }
        
        const traceClassical = {
            x: resistances,
            y: classicalNoise,
            type: 'scatter',
            mode: 'lines',
            name: 'Classical (√R)',
            line: { color: '#ffaa00', width: 3 }
        };
        
        const traceQuantum = {
            x: resistances,
            y: quantumNoise,
            type: 'scatter',
            mode: 'lines',
            name: 'Quantum Corrected',
            line: { color: '#00ffaa', width: 3, dash: 'dash' }
        };
        
        // Mark current resistance
        const currentIndex = resistances.findIndex(r => r >= resistance);
        const currentPoint = {
            x: [resistance],
            y: [mode === 'classical' ? classicalNoise[currentIndex] : quantumNoise[currentIndex]],
            type: 'scatter',
            mode: 'markers',
            name: 'Current',
            marker: { size: 12, color: '#ff3366', symbol: 'circle' }
        };
        
        const layout = {
            title: 'Noise Voltage vs Resistance',
            xaxis: {
                title: 'Resistance (Ω)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            yaxis: {
                title: 'RMS Noise Voltage (mV)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' }
        };
        
        Plotly.newPlot('res-plot', [traceClassical, traceQuantum, currentPoint], layout);
    }
    
    async updateSensingPlot(containerId, temperature) {
        // Simulate quantum sensing precision
        const precisions = [];
        const classicalPrecisions = [];
        const temps = [];
        
        for (let T = 0.001; T <= 10; T *= 1.2) {
            temps.push(T);
            // Quantum advantage at low temperatures
            const quantumPrecision = 1e-6 * Math.sqrt(0.001 / T);
            const classicalPrecision = 1e-3 * Math.sqrt(T);
            precisions.push(quantumPrecision);
            classicalPrecisions.push(classicalPrecision);
        }
        
        const traceQuantum = {
            x: temps,
            y: precisions,
            type: 'scatter',
            mode: 'lines',
            name: 'Quantum Sensing',
            line: { color: '#00ffaa', width: 3 }
        };
        
        const traceClassical = {
            x: temps,
            y: classicalPrecisions,
            type: 'scatter',
            mode: 'lines',
            name: 'Classical Limit',
            line: { color: '#ffaa00', width: 2, dash: 'dot' }
        };
        
        // Mark current temperature
        const currentPrecision = 1e-6 * Math.sqrt(0.001 / Math.max(temperature, 0.001));
        
        const layout = {
            title: 'Quantum Sensing Precision vs Temperature',
            xaxis: {
                title: 'Temperature (K)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            yaxis: {
                title: 'Temperature Precision (K)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' },
            annotations: [{
                x: temperature,
                y: currentPrecision,
                xref: 'x',
                yref: 'y',
                text: `Current: ${currentPrecision.toExponential(2)} K`,
                showarrow: true,
                arrowhead: 2,
                ax: 40,
                ay: -40,
                font: { color: '#ff3366' }
            }]
        };
        
        Plotly.newPlot(containerId, [traceQuantum, traceClassical], layout);
        
        // Update stats display
        const precisionSpan = document.getElementById('sensing-precision');
        const advantageSpan = document.getElementById('quantum-advantage');
        
        if (precisionSpan) {
            const classicalLimit = 1e-3 * Math.sqrt(temperature);
            const quantumAdvantage = classicalLimit / currentPrecision;
            precisionSpan.textContent = `${currentPrecision.toExponential(2)} K`;
            advantageSpan.textContent = `${quantumAdvantage.toExponential(1)}x`;
        }
    }
    
    resetView() {
        Plotly.relayout('spectrum-plot', {
            'xaxis.autorange': true,
            'yaxis.autorange': true
        });
    }
}