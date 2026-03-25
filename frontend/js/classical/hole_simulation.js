// Hole particle simulation (positive charge carriers)
import * as THREE from 'three';
import { MathUtils } from '../utils/math_utils.js';

export class HoleSimulation {
    constructor(scene, nHoles = 80) {
        this.scene = scene;
        this.nHoles = nHoles;
        this.holes = [];
        this.temperature = 300;
        this.resistance = 1000;
        
        this.init();
    }
    
    init() {
        const geometry = new THREE.SphereGeometry(0.18, 16, 16);
        
        for (let i = 0; i < this.nHoles; i++) {
            const material = new THREE.MeshStandardMaterial({
                color: 0xffaa00,
                emissive: 0x442200,
                emissiveIntensity: 0.3
            });
            
            const hole = new THREE.Mesh(geometry, material.clone());
            hole.position.set(
                (Math.random() - 0.5) * 14,
                (Math.random() - 0.5) * 14,
                (Math.random() - 0.5) * 14
            );
            
            hole.userData = {
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 0.03,
                    (Math.random() - 0.5) * 0.03,
                    (Math.random() - 0.5) * 0.03
                ),
                type: 'hole',
                mass: 1.82e-31  // Effective mass of holes (2x electron mass)
            };
            
            this.scene.add(hole);
            this.holes.push(hole);
        }
    }
    
    update(dt = 0.016) {
        // Hole mobility is lower than electrons
        const speedScale = Math.min(0.15, this.temperature / 4000);
        
        this.holes.forEach(hole => {
            // Brownian motion with temperature dependence
            const D = 0.5 * this.temperature / 300;  // Diffusion coefficient
            const sigma = Math.sqrt(2 * D * dt);
            
            hole.userData.velocity.x += (Math.random() - 0.5) * sigma * 0.5;
            hole.userData.velocity.y += (Math.random() - 0.5) * sigma * 0.5;
            hole.userData.velocity.z += (Math.random() - 0.5) * sigma * 0.5;
            
            // Limit velocity
            hole.userData.velocity.clampLength(0, speedScale);
            
            // Update position
            hole.position.x += hole.userData.velocity.x * dt;
            hole.position.y += hole.userData.velocity.y * dt;
            hole.position.z += hole.userData.velocity.z * dt;
            
            // Boundary check (reflective)
            const bound = 6.5;
            if (Math.abs(hole.position.x) > bound) {
                hole.position.x = Math.sign(hole.position.x) * bound;
                hole.userData.velocity.x *= -0.8;
            }
            if (Math.abs(hole.position.y) > bound) {
                hole.position.y = Math.sign(hole.position.y) * bound;
                hole.userData.velocity.y *= -0.8;
            }
            if (Math.abs(hole.position.z) > bound) {
                hole.position.z = Math.sign(hole.position.z) * bound;
                hole.userData.velocity.z *= -0.8;
            }
            
            // Update color based on temperature
            const tempFactor = this.temperature / 300;
            const r = Math.min(1, 0.8 + tempFactor * 0.2);
            const g = Math.min(1, 0.5 + tempFactor * 0.5);
            const b = Math.max(0, 0.2 - tempFactor * 0.2);
            hole.material.color.setRGB(r, g, b);
            hole.material.emissiveIntensity = 0.2 + tempFactor * 0.3;
        });
    }
    
    setTemperature(temp) {
        this.temperature = temp;
    }
    
    setResistance(res) {
        this.resistance = res;
        // Resistance affects hole mobility
        const mobilityScale = Math.sqrt(1000 / res);
        this.holes.forEach(hole => {
            hole.userData.velocity.multiplyScalar(mobilityScale);
        });
    }
    
    getCount() {
        return this.holes.length;
    }
    
    getPositions() {
        return this.holes.map(h => ({
            x: h.position.x,
            y: h.position.y,
            z: h.position.z
        }));
    }
}