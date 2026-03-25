// Mathematical utilities for noise calculations
export class MathUtils {
    static kB = 1.380649e-23;  // Boltzmann constant
    static h = 6.62607015e-34;  // Planck constant
    static hbar = this.h / (2 * Math.PI);  // Reduced Planck constant
    
    static johnsonNyquistNoise(T, R, bandwidth) {
        // V_rms = sqrt(4 * k_B * T * R * Δf)
        return Math.sqrt(4 * this.kB * T * R * bandwidth);
    }
    
    static callenWeltonPSD(f, T, R) {
        // S_V(f) = 2R * hf * [1/(exp(hf/kT)-1) + 1/2]
        const omega = 2 * Math.PI * f;
        const hbarOmega = this.hbar * omega;
        const kT = this.kB * T;
        
        let nOmega;
        if (T > 0 && hbarOmega / kT < 100) {
            nOmega = 1 / (Math.exp(hbarOmega / kT) - 1);
        } else {
            nOmega = 0;
        }
        
        return 2 * R * hbarOmega * (nOmega + 0.5);
    }
    
    static zeroPointPSD(f, R) {
        // S_V(f) = hf * R
        return this.h * f * R;
    }
    
    static quantumCorrectionFactor(f, T, R) {
        const classical = 4 * this.kB * T * R;
        const quantum = this.callenWeltonPSD(f, T, R);
        return quantum / classical;
    }
    
    static generateFrequencies(minFreq = 10, maxFreq = 1e12, nPoints = 500) {
        const frequencies = [];
        const logMin = Math.log10(minFreq);
        const logMax = Math.log10(maxFreq);
        
        for (let i = 0; i < nPoints; i++) {
            const logF = logMin + (i / (nPoints - 1)) * (logMax - logMin);
            frequencies.push(Math.pow(10, logF));
        }
        
        return frequencies;
    }
    
    static calculateEntropy(bits) {
        const n = bits.length;
        const nOnes = bits.filter(b => b === 1).length;
        const p = nOnes / n;
        
        if (p === 0 || p === 1) return 0;
        return -p * Math.log2(p) - (1 - p) * Math.log2(1 - p);
    }
    
    static brownianMotionStep(position, D, dt) {
        // Diffusion coefficient D, time step dt
        const sigma = Math.sqrt(2 * D * dt);
        const dx = sigma * this.gaussianRandom();
        const dy = sigma * this.gaussianRandom();
        
        return {
            x: position.x + dx,
            y: position.y + dy
        };
    }
    
    static gaussianRandom() {
        // Box-Muller transform
        let u = 0, v = 0;
        while (u === 0) u = Math.random();
        while (v === 0) v = Math.random();
        return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    }
    
    static runningAverage(values, windowSize = 10) {
        const result = [];
        for (let i = 0; i < values.length; i++) {
            const start = Math.max(0, i - windowSize + 1);
            const slice = values.slice(start, i + 1);
            const avg = slice.reduce((a, b) => a + b, 0) / slice.length;
            result.push(avg);
        }
        return result;
    }
    
    static fftMagnitude(signal) {
        const n = signal.length;
        const real = new Float64Array(n);
        const imag = new Float64Array(n);
        
        for (let i = 0; i < n; i++) {
            real[i] = signal[i];
            imag[i] = 0;
        }
        
        // Simple DFT (for small arrays)
        const magnitude = new Array(n);
        for (let k = 0; k < n; k++) {
            let sumReal = 0, sumImag = 0;
            for (let t = 0; t < n; t++) {
                const angle = -2 * Math.PI * k * t / n;
                sumReal += signal[t] * Math.cos(angle);
                sumImag += signal[t] * Math.sin(angle);
            }
            magnitude[k] = Math.sqrt(sumReal * sumReal + sumImag * sumImag);
        }
        
        return magnitude;
    }
}

// Export for use in other modules
export const mathUtils = MathUtils;