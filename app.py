# app.py - Flask server for quantum backend
import os
from flask import Flask, render_template, jsonify, request, send_file
from flask_cors import CORS
import numpy as np
import io
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from datetime import datetime

# Quantum imports
from qiskit import QuantumCircuit, transpile
from qiskit_aer import Aer
from qiskit_aer.noise import NoiseModel
from qiskit_aer.noise.errors import thermal_relaxation_error
import pennylane as qml

app = Flask(__name__)
CORS(app)
_BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Constants
kB = 1.380649e-23
h = 6.62607015e-34
hbar = h / (2 * np.pi)

# ============================================
# CLASSICAL NOISE MODELS
# ============================================
def johnson_nyquist_noise(T, B, R=50):
    """Calculate Johnson-Nyquist noise power"""
    P_noise = kB * T * B
    P_dbm = 10 * np.log10(P_noise / 1e-3)
    return P_noise, P_dbm

def callen_welton_psd(f, T, R=50):
    """Quantum-corrected noise spectral density"""
    omega = 2 * np.pi * f
    hbar_omega = hbar * omega
    kT = kB * T
    
    if T > 0 and hbar_omega / kT < 100:
        n_omega = 1 / (np.exp(hbar_omega / kT) - 1)
    else:
        n_omega = 0
    
    # Callen-Welton formula: S_V(ω) = 2R * ℏω * (n_ω + 1/2)
    S_V = 2 * R * hbar_omega * (n_omega + 0.5)
    return S_V


def vrms_johnson(T, B, R):
    """RMS open-circuit thermal noise voltage: V_rms = sqrt(4 k_B T R B). T may be array."""
    T = np.maximum(np.asarray(T, dtype=float), 1e-9)
    return np.sqrt(4 * kB * T * float(R) * float(B))


# ============================================
# RESISTOR MICRO (pedagogical toy models)
# ============================================
def electron_hole_rms_voltage(T, B, R, m_e=0.26, m_h=0.38):
    """
    Split Johnson RMS into electron-like vs hole-like carrier fractions (toy visualization).
    Weights by effective-mass inverse: w_e ∝ 1/m_e, w_h ∝ 1/m_h (dimensionless split).
    T may be scalar or numpy array.
    """
    T = np.maximum(np.asarray(T, dtype=float), 1e-9)
    v_total = vrms_johnson(T, B, R)
    we = (1.0 / m_e) / (1.0 / m_e + 1.0 / m_h)
    wh = (1.0 / m_h) / (1.0 / m_e + 1.0 / m_h)
    return v_total * np.sqrt(we), v_total * np.sqrt(wh), we, wh


def mobility_phonon_proxy(T, mu0=0.135, T0=300.0):
    """Phonon-limited mobility ~ T^(-2.4) (order-of-magnitude Si-like toy)."""
    T = np.maximum(np.asarray(T, dtype=float), 1.0)
    return mu0 * (T0 / T) ** 2.4


def mobility_dopant_impact(T, N_d=1e17, N_ref=1e17):
    """Extra scattering from ionized dopants decreases mobility at high T (toy)."""
    mu_ph = mobility_phonon_proxy(T)
    # Ion scattering grows with N_d and weakly with T (Brooks-Herring style simplified)
    factor = 1.0 / (1.0 + (N_d / N_ref) * (np.maximum(T, 1.0) / 300.0) ** 0.5)
    return mu_ph * factor


def phonon_occupation(T, omega_D=8e13):
    """Average optical phonon occupation n_ph(ω) at Debye frequency (toy)."""
    T = np.maximum(np.asarray(T, dtype=float), 1e-9)
    x = hbar * omega_D / (kB * T)
    x = np.minimum(x, 80.0)
    return 1.0 / (np.exp(x) - 1.0)


# ============================================
# SEMICONDUCTOR (thermal + simplified G–R)
# ============================================
def intrinsic_carrier_density(T, Eg_eV=1.12, Nc0=2.8e25, Nv0=1.04e25, T0=300.0):
    """Rough n_i(T) for Si-like bandgap (toy, for G–R scaling)."""
    T = np.maximum(np.asarray(T, dtype=float), 1.0)
    Eg_J = Eg_eV * 1.602176634e-19
    Nc = Nc0 * (T / T0) ** 1.5
    Nv = Nv0 * (T / T0) ** 1.5
    return np.sqrt(Nc * Nv) * np.exp(-Eg_J / (2 * kB * T))


def gr_noise_power(T, B, Eg_eV=1.12, tau0=1e-6):
    """
    Toy generation–recombination noise power ∝ n_i / τ (variance scales with carrier fluctuations).
    Returns additive power [W] on top of k_B T B for visualization.
    """
    T = np.maximum(np.asarray(T, dtype=float), 1.0)
    ni = intrinsic_carrier_density(T, Eg_eV=Eg_eV)
    n0 = intrinsic_carrier_density(np.array([300.0]), Eg_eV=Eg_eV)[0]
    # Scale relative fluctuation vs reference
    scale = (ni / max(n0, 1e-30)) * (300.0 / T) ** 0.5
    return kB * T * B * 0.05 * scale ** 2  # small multiplicative toy coupling


def semiconductor_summary_arrays(T_min=1.0, T_max=500.0, n_points=100, B=1e9, Eg_eV=1.12):
    T_list = np.linspace(T_min, T_max, n_points)
    P_th = kB * T_list * B
    P_gr = gr_noise_power(T_list, B, Eg_eV=Eg_eV)
    P_tot = P_th + P_gr
    ve, vh, we, wh = electron_hole_rms_voltage(T_list, B, 50.0)
    Pe = we * P_tot
    Ph = wh * P_tot
    return T_list, P_th, P_gr, P_tot, Pe, Ph, ve, vh

# ============================================
# QUANTUM NOISE MODEL (for Qiskit)
# ============================================
def quantum_noise_model(T, qubit_freq=5e9):
    """Create quantum noise model for Qiskit simulation"""
    noise_model = NoiseModel()
    
    # Calculate thermal population (Bose-Einstein)
    hbar_omega = hbar * 2 * np.pi * qubit_freq
    kT = kB * T
    
    if T > 0 and hbar_omega / kT < 100:
        n_th = 1 / (np.exp(hbar_omega / kT) - 1)
    else:
        n_th = 0
    
    # Include zero-point fluctuations
    quantum_correction = 0.5
    
    # T1 and T2 times scale with temperature
    T1 = max(1e-6, 100e-6 * (300 / T)) if T > 0 else 100e-6
    T2 = min(T1, 50e-6 * (300 / T)) if T > 0 else 50e-6
    
    # Thermal relaxation error
    error = thermal_relaxation_error(T1, T2, T, n_th + quantum_correction)
    noise_model.add_all_qubit_quantum_error(error, ['x', 'y', 'z'])
    
    return noise_model, n_th, T1, T2

# ============================================
# QRNG ENDPOINT
# ============================================
@app.route('/api/qrng/generate', methods=['POST'])
def generate_qrng():
    """Generate quantum random bits using Qiskit"""
    data = request.json
    n_bits = data.get('n_bits', 64)
    temperature = data.get('temperature', 300)
    
    try:
        # Create noise model based on temperature
        noise_model, n_th, T1, T2 = quantum_noise_model(temperature)
        
        # Use Aer simulator with noise
        backend = Aer.get_backend('qasm_simulator')
        
        bits = []
        for _ in range(n_bits):
            # Create Bell state circuit
            qc = QuantumCircuit(2, 2)
            qc.h(0)
            qc.cx(0, 1)
            qc.measure([0, 1], [0, 1])
            
            # Run with noise
            compiled_circuit = transpile(qc, backend)

            job = backend.run(
                compiled_circuit,
                noise_model=noise_model,
                shots=1
            )

            result = job.result()
            counts = result.get_counts()
            
            # Extract bit from measurement
            bit_str = list(counts.keys())[0]
            bits.append(int(bit_str[0]) ^ int(bit_str[1]))  # XOR for randomness
        
        # Calculate entropy
        p_ones = sum(bits) / len(bits) if bits else 0
        entropy = -p_ones * np.log2(p_ones) - (1 - p_ones) * np.log2(1 - p_ones) if 0 < p_ones < 1 else 0
        
        return jsonify({
            'bits': bits,
            'entropy': entropy,
            'n_bits': n_bits,
            'temperature': temperature,
            'n_th': n_th,
            'T1_us': T1 * 1e6,
            'T2_us': T2 * 1e6
        })
        
    except Exception as e:
        # Fallback to simulated quantum randomness
        bits = np.random.randint(0, 2, n_bits).tolist()
        p_ones = sum(bits) / len(bits)
        entropy = -p_ones * np.log2(p_ones) - (1 - p_ones) * np.log2(1 - p_ones) if 0 < p_ones < 1 else 0.99
        
        return jsonify({
            'bits': bits,
            'entropy': entropy,
            'n_bits': n_bits,
            'temperature': temperature,
            'simulated': True
        })

# ============================================
# QUANTUM SENSING ENDPOINT
# ============================================
@app.route('/api/sensing/measure', methods=['POST'])
def quantum_sensing():
    """Quantum sensing simulation using PennyLane"""
    data = request.json
    temperature = data.get('temperature', 300)
    n_measurements = data.get('n_measurements', 1000)
    
    # Create PennyLane device
    dev = qml.device('default.qubit', wires=1)
    
    @qml.qnode(dev)
    def quantum_sensor(phase):
        """Quantum circuit for sensing"""
        qml.Hadamard(wires=0)
        qml.RZ(phase, wires=0)
        qml.Hadamard(wires=0)
        return qml.probs(wires=0)
    
    # Calculate zero-point noise amplitude
    omega = 2 * np.pi * 5e9  # 5 GHz
    zero_point_energy = 0.5 * hbar * omega
    
    if temperature > 0:
        n_th = 1 / (np.exp(hbar * omega / (kB * temperature)) - 1)
    else:
        n_th = 0
    
    noise_amplitude = np.sqrt(n_th + 0.5) * zero_point_energy / (hbar * omega)
    
    # Simulate measurements
    results = []
    for _ in range(n_measurements):
        phase = np.random.normal(0, noise_amplitude)
        probs = quantum_sensor(phase)
        results.append(probs[0])
    
    mean_signal = np.mean(results)
    std_signal = np.std(results)
    
    # Estimate temperature from signal (calibration curve)
    estimated_temp = mean_signal * 300  # Simplified calibration
    
    # Calculate quantum advantage (Heisenberg scaling)
    classical_precision = 1 / np.sqrt(n_measurements)
    quantum_precision = 1 / (n_measurements * 0.01) if n_measurements > 0 else 1
    
    return jsonify({
        'temperature': temperature,
        'estimated_temperature': estimated_temp,
        'measurement_precision': quantum_precision,
        'quantum_advantage': classical_precision / quantum_precision if quantum_precision > 0 else 0,
        'noise_amplitude': noise_amplitude,
        'n_measurements': n_measurements,
        'signal_mean': mean_signal,
        'signal_std': std_signal,
        'n_th': n_th,
        'zero_point_energy': zero_point_energy
    })

# ============================================
# NOISE SPECTRUM ENDPOINT (Callen-Welton)
# ============================================
@app.route('/api/noise/spectrum', methods=['POST'])
def noise_spectrum():
    """Get quantum-corrected noise spectrum"""
    data = request.json
    temperature = data.get('temperature', 300)
    bandwidth = data.get('bandwidth', 1e9)
    resistance = data.get('resistance', 50)
    
    # Generate frequency points
    frequencies = np.logspace(1, 12, 200)  # 10Hz to 1THz
    
    classical_psd = []
    quantum_psd = []
    zero_point_psd = []
    
    for f in frequencies:
        # Classical Johnson-Nyquist
        classical = 4 * kB * temperature * resistance
        
        # Quantum Callen-Welton
        quantum = callen_welton_psd(f, temperature, resistance)
        
        # Zero-point (T=0K)
        omega = 2 * np.pi * f
        zero_point = resistance * hbar * omega
        
        classical_psd.append(classical)
        quantum_psd.append(quantum)
        zero_point_psd.append(zero_point)
    
    return jsonify({
        'frequencies': frequencies.tolist(),
        'classical_psd': classical_psd,
        'quantum_psd': quantum_psd,
        'zero_point_psd': zero_point_psd,
        'temperature': temperature,
        'bandwidth': bandwidth
    })


@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({'status': 'ok', 'service': 'thermal-noise-analyzer'})


@app.route('/api/resistor/macro', methods=['POST'])
def resistor_macro():
    """
    Heatmap + scalars: noise power in bandwidth vs (T, R).
    Grid is capped at 50×50 for performance.
    """
    data = request.json or {}
    B = float(data.get('bandwidth', 1e9))
    T_min = float(data.get('T_min', 1.0))
    T_max = float(data.get('T_max', 500.0))
    R_min = float(data.get('R_min', 10.0))
    R_max = float(data.get('R_max', 1e5))
    n_t = int(min(50, max(10, data.get('n_t', 40))))
    n_r = int(min(50, max(10, data.get('n_r', 40))))

    T_vals = np.linspace(T_min, T_max, n_t)
    R_vals = np.logspace(np.log10(R_min), np.log10(R_max), n_r)
    noise_dbm = np.zeros((n_t, n_r))
    for i, T in enumerate(T_vals):
        for j, R in enumerate(R_vals):
            Pw = kB * T * B
            noise_dbm[i, j] = 10 * np.log10(Pw / 1e-3) if Pw > 0 else -300.0

    return jsonify({
        'bandwidth': B,
        'T_vals': T_vals.tolist(),
        'R_vals': R_vals.tolist(),
        'noise_power_dbm_grid': noise_dbm.tolist(),
        'note': 'P_noise = k_B T B (available noise power in B); independent of R in J–N total power model',
    })


@app.route('/api/resistor/micro', methods=['POST'])
def resistor_micro():
    """Pedagogical microphysics series vs temperature (toy models)."""
    data = request.json or {}
    T_min = float(data.get('T_min', 1.0))
    T_max = float(data.get('T_max', 500.0))
    n = int(min(200, max(20, data.get('n_points', 100))))
    N_d = float(data.get('N_d', 1e17))

    T_list = np.linspace(T_min, T_max, n)
    mu_ph = mobility_phonon_proxy(T_list)
    mu_tot = mobility_dopant_impact(T_list, N_d=N_d)
    n_ph = phonon_occupation(T_list)
    # RMS thermal speed proxy for conduction electrons (3D MB): sqrt(3 k T / m*)
    m_eff = 0.26 * 9.10938356e-31
    v_rms_e = np.sqrt(3 * kB * np.maximum(T_list, 1e-9) / m_eff)
    m_h_eff = 0.38 * 9.10938356e-31
    v_rms_h = np.sqrt(3 * kB * np.maximum(T_list, 1e-9) / m_h_eff)

    return jsonify({
        'T_list': T_list.tolist(),
        'mobility_phonon_m2_vs': mu_ph.tolist(),
        'mobility_total_m2_vs': mu_tot.tolist(),
        'phonon_occupation': n_ph.tolist(),
        'electron_thermal_speed_rms_m_s': v_rms_e.tolist(),
        'hole_thermal_speed_rms_m_s': v_rms_h.tolist(),
        'disclaimer': 'Toy phenomenology for visualization; not a device simulator.',
    })


@app.route('/api/semiconductor/summary', methods=['POST'])
def semiconductor_summary():
    """Thermal + simplified G–R noise and electron/hole power split (toy)."""
    data = request.json or {}
    B = float(data.get('bandwidth', 1e9))
    Eg_eV = float(data.get('Eg_eV', 1.12))
    T_min = float(data.get('T_min', 1.0))
    T_max = float(data.get('T_max', 500.0))
    n_points = int(min(200, max(20, data.get('n_points', 100))))

    T_list, P_th, P_gr, P_tot, Pe, Ph, ve, vh = semiconductor_summary_arrays(
        T_min=T_min, T_max=T_max, n_points=n_points, B=B, Eg_eV=Eg_eV
    )
    N_d = float(data.get('N_d', 1e17))
    # Heatmap: T vs log10(N_d) total noise
    n_t = int(min(40, max(10, data.get('heatmap_n_t', 32))))
    n_n = int(min(40, max(10, data.get('heatmap_n_n', 32))))
    T_h = np.linspace(T_min, T_max, n_t)
    logN = np.linspace(14, 19, n_n)
    grid = np.zeros((n_t, n_n))
    for i, T in enumerate(T_h):
        for j, ln in enumerate(logN):
            Nd = 10 ** ln
            Pg = gr_noise_power(np.array([T]), B, Eg_eV=Eg_eV)[0]
            # Extra coupling to doping (toy)
            extra = 1.0 + 0.2 * np.log10(max(Nd, 1e14) / 1e16)
            grid[i, j] = kB * T * B + Pg * extra

    return jsonify({
        'bandwidth': B,
        'Eg_eV': Eg_eV,
        'T_list': T_list.tolist(),
        'P_thermal_W': P_th.tolist(),
        'P_gr_W': P_gr.tolist(),
        'P_total_W': P_tot.tolist(),
        'P_electron_W': Pe.tolist(),
        'P_hole_W': Ph.tolist(),
        'V_rms_electron_V': ve.tolist(),
        'V_rms_hole_V': vh.tolist(),
        'heatmap_T': T_h.tolist(),
        'heatmap_log10_Nd': logN.tolist(),
        'heatmap_P_total_W': grid.tolist(),
        'disclaimer': 'Simplified thermal + toy G–R scaling; not SPICE.',
    })


# ============================================
# EXPORT ENDPOINTS
# ============================================
@app.route('/api/export/csv', methods=['POST'])
def export_csv():
    """Export simulation data as Excel/CSV"""
    data = request.json or {}
    temperature = float(data.get('temperature', 300))
    bandwidth = float(data.get('bandwidth', 1e9))
    signal_power = float(data.get('signal_power', -50))
    resistance = float(data.get('resistance', 50.0))
    
    # Generate data points
    temps = np.linspace(0.1, 500, 100)
    
    # Create CSV content
    output = io.StringIO()
    output.write(
        "Temperature (K),Resistance (ohm),Bandwidth (Hz),Noise Power (W),Noise Power (dBm),"
        "RMS Noise Voltage (V),Signal Power (dBm),SNR (dB)\n"
    )
    
    for T in temps:
        P_w, P_dbm = johnson_nyquist_noise(T, bandwidth)
        snr = signal_power - P_dbm
        v_rms = vrms_johnson(T, bandwidth, resistance)
        output.write(
            f"{T:.2f},{resistance:.6g},{bandwidth:.6e},{P_w:.6e},{P_dbm:.2f},"
            f"{v_rms:.6e},{signal_power:.2f},{snr:.2f}\n"
        )
    
    # Convert to bytes
    output.seek(0)
    return send_file(
        io.BytesIO(output.getvalue().encode()),
        mimetype='text/csv',
        as_attachment=True,
        download_name=f'thermal_noise_T{temperature:.0f}K_R{resistance:.0f}ohm_B{bandwidth:.0e}Hz.csv'
    )

@app.route('/api/export/plot', methods=['POST'])
def export_plot():
    """Export analysis plot as PNG"""
    data = request.json
    temperature = data.get('temperature', 300)
    bandwidth = data.get('bandwidth', 1e9)
    
    # Create figure
    fig, axes = plt.subplots(2, 2, figsize=(12, 10))
    fig.patch.set_facecolor('#0a0a2a')
    
    # Plot 1: Noise vs Temperature
    temps = np.linspace(0.1, 500, 200)
    noise_powers = [10 * np.log10(kB * T * bandwidth / 1e-3) for T in temps]
    axes[0, 0].plot(temps, noise_powers, color='#00ff9d', linewidth=2)
    axes[0, 0].axvline(temperature, color='#ff3d5a', linestyle='--', alpha=0.7)
    axes[0, 0].set_xlabel('Temperature (K)', color='#c8dff0')
    axes[0, 0].set_ylabel('Noise Power (dBm)', color='#c8dff0')
    axes[0, 0].set_title('Johnson-Nyquist Noise vs Temperature', color='#00c8ff')
    axes[0, 0].grid(True, alpha=0.2)
    axes[0, 0].set_facecolor('#0a1628')
    
    # Plot 2: Quantum Correction Map
    f_range = np.logspace(3, 12, 100)
    T_range = np.logspace(-3, 2.5, 100)
    X, Y = np.meshgrid(T_range, f_range)
    Z = np.zeros_like(X)
    
    for i in range(len(f_range)):
        for j in range(len(T_range)):
            if T_range[j] > 0:
                classical = 4 * kB * T_range[j] * 50
                quantum = callen_welton_psd(f_range[i], T_range[j], 50)
                Z[i, j] = np.log10(quantum / classical) if classical > 0 else 0
    
    im = axes[0, 1].pcolormesh(X, Y, Z, shading='auto', cmap='RdYlBu_r')
    axes[0, 1].set_xscale('log')
    axes[0, 1].set_yscale('log')
    axes[0, 1].set_xlabel('Temperature (K)', color='#c8dff0')
    axes[0, 1].set_ylabel('Frequency (Hz)', color='#c8dff0')
    axes[0, 1].set_title('Quantum Correction Map (log₁₀ Q/C)', color='#00c8ff')
    plt.colorbar(im, ax=axes[0, 1])
    
    # Plot 3: Bloch Sphere Representation
    theta = np.linspace(0, 2*np.pi, 100)
    axes[1, 0].plot(np.cos(theta), np.sin(theta), color='#00c8ff', alpha=0.5)
    axes[1, 0].plot([-1, 1], [0, 0], 'w--', alpha=0.3)
    axes[1, 0].plot([0, 0], [-1, 1], 'w--', alpha=0.3)
    axes[1, 0].set_xlim(-1.2, 1.2)
    axes[1, 0].set_ylim(-1.2, 1.2)
    axes[1, 0].set_aspect('equal')
    axes[1, 0].set_title('Bloch Sphere Representation', color='#00c8ff')
    axes[1, 0].set_facecolor('#0a1628')
    
    # Plot 4: Fidelity vs Temperature
    temps_fid = np.linspace(0.01, 500, 200)
    fidelities = []
    for T in temps_fid:
        if T > 0:
            hbar_omega = hbar * 2 * np.pi * 5e9
            n_th = 1 / (np.exp(hbar_omega / (kB * T)) - 1) if hbar_omega / (kB * T) < 100 else 0
            fidelity = 1 / (1 + n_th)
        else:
            fidelity = 1
        fidelities.append(fidelity * 100)
    
    axes[1, 1].plot(temps_fid, fidelities, color='#ff6b35', linewidth=2)
    axes[1, 1].axvline(temperature, color='#ff3d5a', linestyle='--', alpha=0.7)
    axes[1, 1].set_xlabel('Temperature (K)', color='#c8dff0')
    axes[1, 1].set_ylabel('Fidelity (%)', color='#c8dff0')
    axes[1, 1].set_title('Quantum Gate Fidelity vs Temperature', color='#00c8ff')
    axes[1, 1].grid(True, alpha=0.2)
    axes[1, 1].set_facecolor('#0a1628')
    
    plt.tight_layout()
    
    # Save to bytes
    img_bytes = io.BytesIO()
    plt.savefig(img_bytes, format='png', dpi=150, facecolor='#0a0a2a')
    img_bytes.seek(0)
    plt.close()
    
    return send_file(
        img_bytes,
        mimetype='image/png',
        as_attachment=True,
        download_name=f'thermal_noise_analysis_T{temperature:.0f}K.png'
    )

# ============================================
# SIMULATION ENDPOINT
# ============================================
@app.route('/api/simulate', methods=['POST'])
def simulate():
    """Main simulation endpoint"""
    data = request.json or {}
    temperature = float(data.get('temperature', 300))
    bandwidth = float(data.get('bandwidth', 1e9))
    signal_power = float(data.get('signal_power', -50))
    resistance = float(data.get('resistance', 50.0))
    
    # Calculate noise (available power k_B T B is independent of R; V_rms depends on R)
    P_w, P_dbm = johnson_nyquist_noise(temperature, bandwidth)
    snr = signal_power - P_dbm
    v_rms = float(vrms_johnson(temperature, bandwidth, resistance))
    
    # Calculate quantum corrections
    hbar_omega = hbar * 2 * np.pi * 5e9  # 5GHz reference
    kT = kB * temperature
    
    if temperature > 0 and hbar_omega / kT < 100:
        n_th = 1 / (np.exp(hbar_omega / kT) - 1)
    else:
        n_th = 0
    
    quantum_correction = n_th + 0.5
    
    # Quantum noise model
    noise_model, q_n_th, T1, T2 = quantum_noise_model(temperature)
    
    return jsonify({
        'temperature': temperature,
        'bandwidth': bandwidth,
        'resistance': resistance,
        'signal_power': signal_power,
        'noise_power_watts': P_w,
        'noise_power_dbm': P_dbm,
        'rms_noise_voltage_V': v_rms,
        'snr_db': snr,
        'quantum_correction_factor': quantum_correction,
        'thermal_occupation': n_th,
        'zero_point_contribution': 0.5,
        'T1_us': T1 * 1e6,
        'T2_us': T2 * 1e6,
        'qubit_fidelity': 1 / (1 + n_th) if n_th > 0 else 1,
        'timestamp': datetime.now().isoformat()
    })

# ============================================
# SERVE HTML
# ============================================
@app.route('/')
def index():
    """Serve the main HTML page"""
    path = os.path.join(_BASE_DIR, 'frontend', 'index.html')
    with open(path, 'r', encoding='utf-8') as f:
        html_content = f.read()
    return html_content

if __name__ == '__main__':
    print("""
╔══════════════════════════════════════════════════════════════╗
║     🚀 QUANTUM THERMAL NOISE ANALYZER - BACKEND SERVER      ║
╠══════════════════════════════════════════════════════════════╣
║  📍 Server running at: http://localhost:5000                ║
║  📍 API Docs: http://localhost:5000/api/health              ║
║  🔬 Quantum Computing: Qiskit + PennyLane                   ║
║  🌡️  Callen-Welton Quantum Corrections Active               ║
║  ⚛️  Zero-Point Fluctuations: ℏω/2                         ║
╚══════════════════════════════════════════════════════════════╝
    """)
    app.run(debug=True, host='0.0.0.0', port=5000)