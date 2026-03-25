// Dopant/ion scattering centers visualization
import * as THREE from 'three';

export class DopantSimulation {
    constructor(scene, nDopants = 30) {
        this.scene = scene;
        this.nDopants = nDopants;
        this.dopants = [];
        this.resistance = 1000;
        
        this.init();
    }
    
    init() {
        const geometry = new THREE.SphereGeometry(0.22, 8, 8);
        
        for (let i = 0; i < this.nDopants; i++) {
            // Dopant types: donors (blue) and acceptors (red)
            const isDonor = Math.random() > 0.5;
            const color = isDonor ? 0x44aaff : 0xff4466;
            const material = new THREE.MeshStandardMaterial({
                color: color,
                emissive: isDonor ? 0x004466 : 0x442222,
                emissiveIntensity: 0.2,
                metalness: 0.3,
                roughness: 0.7
            });
            
            const dopant = new THREE.Mesh(geometry, material);
            dopant.position.set(
                (Math.random() - 0.5) * 12,
                (Math.random() - 0.5) * 12,
                (Math.random() - 0.5) * 12
            );
            
            dopant.userData = {
                type: 'dopant',
                fixed: true,
                isDonor: isDonor,
                charge: isDonor ? +1 : -1,
                scatteringCrossSection: 0.3 + Math.random() * 0.2
            };
            
            // Add glow effect for charged ions
            const glowGeometry = new THREE.SphereGeometry(0.35, 8, 8);
            const glowMaterial = new THREE.MeshBasicMaterial({
                color: isDonor ? 0x88ccff : 0xff8888,
                transparent: true,
                opacity: 0.15
            });
            const glow = new THREE.Mesh(glowGeometry, glowMaterial);
            dopant.add(glow);
            
            this.scene.add(dopant);
            this.dopants.push(dopant);
        }
    }
    
    updateScattering(dt = 0.016) {
        // Dopants are fixed, but we can animate their glow based on temperature
        const intensity = Math.min(0.5, this.temperature / 600);
        this.dopants.forEach(dopant => {
            const glow = dopant.children[0];
            if (glow) {
                glow.material.opacity = 0.1 + intensity * 0.2;
            }
            // Pulsate slightly
            const scale = 1 + Math.sin(Date.now() * 0.002) * 0.05;
            dopant.scale.set(scale, scale, scale);
        });
    }
    
    setResistance(res) {
        this.resistance = res;
        // Adjust dopant count based on resistance
        const targetCount = Math.floor(30 * (res / 1000));
        this.adjustDopantCount(targetCount);
    }
    
    adjustDopantCount(target) {
        const current = this.dopants.length;
        
        if (target > current) {
            // Add more dopants
            const geometry = new THREE.SphereGeometry(0.22, 8, 8);
            for (let i = 0; i < target - current; i++) {
                const isDonor = Math.random() > 0.5;
                const material = new THREE.MeshStandardMaterial({
                    color: isDonor ? 0x44aaff : 0xff4466,
                    emissive: isDonor ? 0x004466 : 0x442222,
                    emissiveIntensity: 0.2
                });
                
                const dopant = new THREE.Mesh(geometry, material);
                dopant.position.set(
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12
                );
                
                dopant.userData = {
                    type: 'dopant',
                    fixed: true,
                    isDonor: isDonor,
                    charge: isDonor ? +1 : -1
                };
                
                const glowGeometry = new THREE.SphereGeometry(0.35, 8, 8);
                const glowMaterial = new THREE.MeshBasicMaterial({
                    color: isDonor ? 0x88ccff : 0xff8888,
                    transparent: true,
                    opacity: 0.15
                });
                const glow = new THREE.Mesh(glowGeometry, glowMaterial);
                dopant.add(glow);
                
                this.scene.add(dopant);
                this.dopants.push(dopant);
            }
        } else if (target < current) {
            // Remove excess dopants
            for (let i = current - 1; i >= target; i--) {
                this.scene.remove(this.dopants[i]);
                this.dopants.pop();
            }
        }
    }
    
    getPositions() {
        return this.dopants.map(d => ({
            x: d.position.x,
            y: d.position.y,
            z: d.position.z,
            charge: d.userData.charge
        }));
    }
    
    getScatteringCenters() {
        return this.dopants.map(d => ({
            position: d.position.clone(),
            crossSection: d.userData.scatteringCrossSection,
            charge: d.userData.charge
        }));
    }
    
    set temperature(temp) {
        this._temperature = temp;
        this.updateScattering();
    }
    
    get temperature() {
        return this._temperature || 300;
    }
}