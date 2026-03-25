// Phonon lattice vibrations visualization
import * as THREE from 'three';

export class PhononLattice {
    constructor(scene, gridSize = 10, spacing = 0.8) {
        this.scene = scene;
        this.gridSize = gridSize;
        this.spacing = spacing;
        this.atoms = [];
        this.springs = [];
        this.temperature = 300;
        this.vibrationAmplitude = 0.05;
        this.vibrationFrequencies = [];
        
        this.init();
    }
    
    init() {
        const atomGeometry = new THREE.SphereGeometry(0.12, 16, 16);
        const offset = -(this.gridSize - 1) * this.spacing / 2;
        
        // Create atoms in a grid
        for (let i = 0; i < this.gridSize; i++) {
            for (let j = 0; j < this.gridSize; j++) {
                const material = new THREE.MeshStandardMaterial({
                    color: 0x88aaff,
                    emissive: 0x224466,
                    emissiveIntensity: 0.2,
                    metalness: 0.5,
                    roughness: 0.3
                });
                
                const atom = new THREE.Mesh(atomGeometry, material);
                const x = offset + i * this.spacing;
                const z = offset + j * this.spacing;
                atom.position.set(x, -3.5, z);
                
                atom.userData = {
                    originalX: x,
                    originalY: -3.5,
                    originalZ: z,
                    i: i,
                    j: j,
                    phase: Math.random() * Math.PI * 2,
                    freq: 0.5 + Math.random() * 1.5
                };
                
                this.scene.add(atom);
                this.atoms.push(atom);
                this.vibrationFrequencies.push(atom.userData.freq);
            }
        }
        
        // Create springs (connections) between atoms
        const springMaterial = new THREE.LineBasicMaterial({ color: 0x88aaff, transparent: true, opacity: 0.3 });
        
        for (let i = 0; i < this.atoms.length; i++) {
            const atom = this.atoms[i];
            
            // Connect to right neighbor
            if (atom.userData.i < this.gridSize - 1) {
                const rightAtom = this.atoms.find(a => 
                    a.userData.i === atom.userData.i + 1 && 
                    a.userData.j === atom.userData.j
                );
                if (rightAtom) {
                    const points = [atom.position.clone(), rightAtom.position.clone()];
                    const geometry = new THREE.BufferGeometry().setFromPoints(points);
                    const spring = new THREE.Line(geometry, springMaterial);
                    this.scene.add(spring);
                    this.springs.push(spring);
                }
            }
            
            // Connect to bottom neighbor
            if (atom.userData.j < this.gridSize - 1) {
                const bottomAtom = this.atoms.find(a => 
                    a.userData.i === atom.userData.i && 
                    a.userData.j === atom.userData.j + 1
                );
                if (bottomAtom) {
                    const points = [atom.position.clone(), bottomAtom.position.clone()];
                    const geometry = new THREE.BufferGeometry().setFromPoints(points);
                    const spring = new THREE.Line(geometry, springMaterial);
                    this.scene.add(spring);
                    this.springs.push(spring);
                }
            }
        }
    }
    
    update(dt = 0.016) {
        // Update atom positions based on temperature (phonon vibrations)
        const time = Date.now() * 0.001;
        const amplitude = this.vibrationAmplitude * (this.temperature / 300);
        
        this.atoms.forEach(atom => {
            const userData = atom.userData;
            // Vibrate in x and z directions
            const xOffset = amplitude * Math.sin(time * userData.freq + userData.phase);
            const zOffset = amplitude * Math.cos(time * userData.freq * 0.8 + userData.phase);
            
            atom.position.x = userData.originalX + xOffset;
            atom.position.z = userData.originalZ + zOffset;
            
            // Update color based on vibration amplitude (temperature)
            const intensity = Math.min(0.5, this.temperature / 600);
            atom.material.emissiveIntensity = 0.1 + intensity * 0.4;
            
            // Color shift: blue (cold) -> red (hot)
            const tempFactor = this.temperature / 500;
            const r = Math.min(1, 0.5 + tempFactor * 0.5);
            const g = Math.min(1, 0.5 + tempFactor * 0.3);
            const b = Math.max(0.3, 1 - tempFactor * 0.7);
            atom.material.color.setRGB(r, g, b);
        });
        
        // Update springs
        this.springs.forEach(spring => {
            const points = spring.geometry.attributes.position.array;
            // Find the two atoms this spring connects
            // For simplicity, we'll just update visibility based on temperature
            spring.material.opacity = 0.2 + (this.temperature / 1000);
        });
    }
    
    setTemperature(temp) {
        this.temperature = temp;
        this.vibrationAmplitude = 0.05 * Math.sqrt(temp / 300);
    }
    
    getPhononEnergy() {
        // Simplified phonon energy calculation
        return this.temperature * this.atoms.length * this.kB;
    }
    
    getVibrationModes() {
        return {
            frequencies: this.vibrationFrequencies,
            amplitudes: this.vibrationFrequencies.map(f => this.vibrationAmplitude * Math.sqrt(this.temperature / 300))
        };
    }
    
    createPhononWave(centerX, centerZ, radius = 2, intensity = 1) {
        // Create a wave effect propagating through the lattice
        this.atoms.forEach(atom => {
            const dx = atom.position.x - centerX;
            const dz = atom.position.z - centerZ;
            const distance = Math.sqrt(dx*dx + dz*dz);
            
            if (distance < radius) {
                const waveFactor = intensity * (1 - distance / radius);
                atom.userData.waveOffset = waveFactor;
            }
        });
    }
}