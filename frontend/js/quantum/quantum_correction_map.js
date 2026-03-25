// frontend/js/quantum/quantum_correction_map.js
import Plotly from 'plotly.js-dist';

export class QuantumCorrectionMap {
    constructor() {
        this.currentTemp = 300;
        this.heatmapData = null;
    }
    
    async init() {
        await this.generateHeatmap();
    }
    
    async generateHeatmap() {
        // Create temperature range (log scale from 1mK to 300K)
        const temperatures = [];
        const frequencies = [];
        
        // Temperature from 0.001K to 300K (log scale)
        for (let i = 0; i <= 100; i++) {
            const T = Math.pow(10, -3 + i * 2.5 / 100);
            temperatures.push(T);
        }
        
        // Frequency from 1kHz to 100THz (log scale)
        for (let i = 0; i <= 100; i++) {
            const f = Math.pow(10, 3 + i * 11 / 100);
            frequencies.push(f);
        }
        
        // Calculate correction matrix
        const kB = 1.38e-23;
        const h = 6.626e-34;
        const R = 1000;
        
        const correctionMatrix = [];
        
        for (let i = 0; i < frequencies.length; i++) {
            const row = [];
            const f = frequencies[i];
            const omega = 2 * Math.PI * f;
            const hbarOmega = (h / (2 * Math.PI)) * omega;
            
            for (let j = 0; j < temperatures.length; j++) {
                const T = temperatures[j];
                
                if (T === 0) {
                    row.push(Infinity);
                } else {
                    const classical = 4 * kB * T * R;
                    const kT = kB * T;
                    const nOmega = 1 / (Math.exp(hbarOmega / kT) - 1);
                    const quantum = 2 * R * hbarOmega * (nOmega + 0.5);
                    const ratio = quantum / classical;
                    // Log scale for better visualization
                    row.push(Math.log10(ratio));
                }
            }
            correctionMatrix.push(row);
        }
        
        this.heatmapData = {
            z: correctionMatrix,
            x: temperatures,
            y: frequencies
        };
        
        this.plotHeatmap();
    }
    
    plotHeatmap() {
        const trace = {
            z: this.heatmapData.z,
            x: this.heatmapData.x,
            y: this.heatmapData.y,
            type: 'heatmap',
            colorscale: [
                [0, '#0066ff'],
                [0.33, '#00ffaa'],
                [0.66, '#ffaa00'],
                [1, '#ff3366']
            ],
            colorbar: {
                title: 'log₁₀(Quantum/Classical)',
                titleside: 'right',
                titlefont: { color: '#e0e0ff' },
                tickfont: { color: '#e0e0ff' }
            },
            hovertemplate: 'T: %{x:.3e} K<br>f: %{y:.3e} Hz<br>Ratio: 10^%{z:.2f}<extra></extra>'
        };
        
        // Add contour lines for quantum dominance regions
        const contour = {
            z: this.heatmapData.z,
            x: this.heatmapData.x,
            y: this.heatmapData.y,
            type: 'contour',
            contours: {
                start: 0,
                end: 1,
                size: 0.2,
                coloring: 'none',
                showlabels: true,
                labelfont: { color: '#ffffff' }
            },
            line: {
                color: '#ffffff',
                width: 1
            },
            showscale: false
        };
        
        const layout = {
            title: {
                text: 'Quantum Correction Map: Where Quantum Effects Dominate<br><sub>Red regions: Classical theory fails, Quantum noise dominates</sub>',
                font: { size: 14, color: '#e0e0ff' }
            },
            xaxis: {
                title: 'Temperature (K)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff',
                tickformat: '.1e'
            },
            yaxis: {
                title: 'Frequency (Hz)',
                type: 'log',
                gridcolor: '#3355aa',
                color: '#e0e0ff',
                tickformat: '.1e'
            },
            plot_bgcolor: 'rgba(10,10,30,0.8)',
            paper_bgcolor: 'rgba(0,0,0,0)',
            font: { color: '#e0e0ff' },
            annotations: [
                {
                    x: 0.01,
                    y: 1e12,
                    xref: 'x',
                    yref: 'y',
                    text: 'Quantum<br>Regime',
                    showarrow: false,
                    font: { size: 12, color: '#ff3366' },
                    bgcolor: 'rgba(0,0,0,0.6)',
                    borderpad: 4
                },
                {
                    x: 100,
                    y: 1e6,
                    xref: 'x',
                    yref: 'y',
                    text: 'Classical<br>Regime',
                    showarrow: false,
                    font: { size: 12, color: '#00ffaa' },
                    bgcolor: 'rgba(0,0,0,0.6)',
                    borderpad: 4
                }
            ],
            shapes: [
                {
                    type: 'line',
                    x0: 1,
                    x1: 1,
                    y0: 1e3,
                    y1: 1e14,
                    line: { color: '#ffffff', width: 2, dash: 'dash' },
                    label: { text: '1K Crossover', font: { color: '#ffffff' } }
                },
                {
                    type: 'line',
                    x0: 0.001,
                    x1: 300,
                    y0: 1e12,
                    y1: 1e12,
                    line: { color: '#ffffff', width: 2, dash: 'dash' },
                    label: { text: 'THz Crossover', font: { color: '#ffffff' } }
                }
            ]
        };
        
        const config = {
            responsive: true,
            displayModeBar: true
        };
        
        Plotly.newPlot('heatmap-plot', [trace, contour], layout, config);
        
        // Add marker for current operating point
        this.addOperatingPoint();
    }
    
    addOperatingPoint() {
        const currentFreq = 1e9; // 1GHz typical operating frequency
        const currentTemp = this.currentTemp;
        
        // Find the correction at current point
        const kB = 1.38e-23;
        const h = 6.626e-34;
        const R = 1000;
        const omega = 2 * Math.PI * currentFreq;
        const hbarOmega = (h / (2 * Math.PI)) * omega;
        
        let correction = 0;
        if (currentTemp > 0) {
            const classical = 4 * kB * currentTemp * R;
            const kT = kB * currentTemp;
            const nOmega = 1 / (Math.exp(hbarOmega / kT) - 1);
            const quantum = 2 * R * hbarOmega * (nOmega + 0.5);
            correction = Math.log10(quantum / classical);
        }
        
        const annotation = {
            x: currentTemp,
            y: currentFreq,
            xref: 'x',
            yref: 'y',
            text: `Current: ${correction.toFixed(2)} dB<br>T=${currentTemp}K, f=1GHz`,
            showarrow: true,
            arrowhead: 2,
            arrowsize: 1,
            arrowwidth: 2,
            arrowcolor: '#ff3366',
            ax: 40,
            ay: -40,
            bgcolor: 'rgba(0,0,0,0.7)',
            bordercolor: '#ff3366',
            borderwidth: 1,
            font: { size: 10, color: '#ff3366' }
        };
        
        Plotly.relayout('heatmap-plot', { annotations: [annotation] });
    }
    
    async update(temperature) {
        this.currentTemp = temperature;
        this.addOperatingPoint();
    }
}