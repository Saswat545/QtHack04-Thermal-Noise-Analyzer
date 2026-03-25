// frontend/js/quantum/zero_point_animation.js
import * as THREE from 'three';

export class ZeroPointAnimation {
    constructor(containerId) {
        this.container = document.getElementById(containerId);
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.particles = [];
        this.quantumFoam = [];
        this.isActive = false;
    }
    
    init() {
        if (!this.container) return;
        
        // Setup Three.js scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x000000);
        this.scene.fog = new THREE.FogExp2(0x000000, 0.005);
        
        // Setup camera
        this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
        this.camera.position.set(0, 2, 8);
        this.camera.lookAt(0, 0, 0);
        
        // Setup renderer
        this.renderer = new THREE.WebGLRenderer({ alpha: true });
        this.renderer.setSize(400, 400);
        this.container.appendChild(this.renderer.domElement);
        
        // Add ambient light
        const ambientLight = new THREE.AmbientLight(0x222222);
        this.scene.add(ambientLight);
        
        // Add point lights
        const light1 = new THREE.PointLight(0x3366ff, 0.5);
        light1.position.set(2, 3, 4);
        this.scene.add(light1);
        
        const light2 = new THREE.PointLight(0xff33cc, 0.3);
        light2.position.set(-2, 1, 3);
        this.scene.add(light2);
        
        // Create central vacuum chamber
        this.createVacuumChamber();
        
        // Create quantum foam particles
        this.createQuantumFoam();
        
        // Create zero-point energy visualization
        this.createZeroPointField();
        
        // Start animation
        this.animate();
        
        this.isActive = true;
    }
    
    createVacuumChamber() {
        // Glass chamber
        const geometry = new THREE.SphereGeometry(2.5, 32, 32);
        const material = new THREE.MeshPhongMaterial({
            color: 0x88aaff,
            transparent: true,
            opacity: 0.15,
            emissive: 0x112233,
            wireframe: false
        });
        const chamber = new THREE.Mesh(geometry, material);
        this.scene.add(chamber);
        
        // Wireframe overlay
        const wireframeMat = new THREE.MeshBasicMaterial({
            color: 0x3366ff,
            wireframe: true,
            transparent: true,
            opacity: 0.3
        });
        const wireframeSphere = new THREE.Mesh(geometry, wireframeMat);
        this.scene.add(wireframeSphere);
        
        // Glowing outline
        const edges = new THREE.EdgesGeometry(geometry);
        const outline = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x00aaff }));
        this.scene.add(outline);
    }
    
    createQuantumFoam() {
        const particleCount = 300;
        const geometry = new THREE.SphereGeometry(0.03, 6, 6);
        
        for (let i = 0; i < particleCount; i++) {
            // Random color from cyan to magenta
            const color = new THREE.Color().setHSL(0.5 + Math.random() * 0.3, 1, 0.5);
            const material = new THREE.MeshStandardMaterial({
                color: color,
                emissive: color,
                emissiveIntensity: 0.3
            });
            
            const particle = new THREE.Mesh(geometry, material);
            
            // Position in a sphere
            const radius = 2.2;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            particle.position.x = radius * Math.sin(phi) * Math.cos(theta);
            particle.position.y = radius * Math.sin(phi) * Math.sin(theta);
            particle.position.z = radius * Math.cos(phi);
            
            particle.userData = {
                originalPos: particle.position.clone(),
                speed: 0.5 + Math.random() * 1.5,
                phase: Math.random() * Math.PI * 2,
                amplitude: 0.05 + Math.random() * 0.1
            };
            
            this.scene.add(particle);
            this.particles.push(particle);
        }
    }
    
    createZeroPointField() {
        // Create quantum field lines
        const fieldLines = [];
        const colors = [0x33aaff, 0x44ccff, 0x55ddff];
        
        for (let i = 0; i < 50; i++) {
            const points = [];
            const radius = 2.3;
            const angle = (i / 50) * Math.PI * 2;
            
            for (let r = 0; r <= radius; r += 0.1) {
                const x = Math.cos(angle) * r;
                const y = Math.sin(angle) * r;
                points.push(new THREE.Vector3(x, y, 0));
            }
            
            const geometry = new THREE.BufferGeometry().setFromPoints(points);
            const material = new THREE.LineBasicMaterial({ color: colors[i % colors.length], transparent: true, opacity: 0.3 });
            const line = new THREE.Line(geometry, material);
            this.scene.add(line);
            this.quantumFoam.push(line);
        }
        
        // Add floating orbs
        const orbGeometry = new THREE.SphereGeometry(0.08, 16, 16);
        for (let i = 0; i < 20; i++) {
            const orbMat = new THREE.MeshStandardMaterial({
                color: 0xff33cc,
                emissive: 0xff33cc,
                emissiveIntensity: 0.5
            });
            const orb = new THREE.Mesh(orbGeometry, orbMat);
            orb.position.set(
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4,
                (Math.random() - 0.5) * 4
            );
            orb.userData = {
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 0.02,
                    (Math.random() - 0.5) * 0.02,
                    (Math.random() - 0.5) * 0.02
                )
            };
            this.scene.add(orb);
            this.particles.push(orb);
        }
    }
    
    updateQuantumFoam(time) {
        // Update particle positions with quantum fluctuations
        this.particles.forEach(particle => {
            if (particle.userData.originalPos) {
                // Quantum zero-point motion
                const x = particle.userData.amplitude * Math.sin(time * particle.userData.speed + particle.userData.phase);
                const y = particle.userData.amplitude * Math.cos(time * particle.userData.speed * 0.7 + particle.userData.phase);
                const z = particle.userData.amplitude * Math.sin(time * particle.userData.speed * 1.3 + particle.userData.phase);
                
                particle.position.x = particle.userData.originalPos.x + x;
                particle.position.y = particle.userData.originalPos.y + y;
                particle.position.z = particle.userData.originalPos.z + z;
                
                // Pulse intensity
                const intensity = 0.3 + 0.2 * Math.sin(time * 2);
                particle.material.emissiveIntensity = intensity;
            } else if (particle.userData.velocity) {
                // Orb motion
                particle.position.x += particle.userData.velocity.x;
                particle.position.y += particle.userData.velocity.y;
                particle.position.z += particle.userData.velocity.z;
                
                // Boundary check
                const bound = 3;
                if (Math.abs(particle.position.x) > bound) {
                    particle.position.x = Math.sign(particle.position.x) * bound;
                    particle.userData.velocity.x *= -1;
                }
                if (Math.abs(particle.position.y) > bound) {
                    particle.position.y = Math.sign(particle.position.y) * bound;
                    particle.userData.velocity.y *= -1;
                }
                if (Math.abs(particle.position.z) > bound) {
                    particle.position.z = Math.sign(particle.position.z) * bound;
                    particle.userData.velocity.z *= -1;
                }
            }
        });
        
        // Rotate field lines
        this.quantumFoam.forEach((line, index) => {
            line.rotation.z = time * 0.2;
            line.rotation.x = time * 0.1;
            line.rotation.y = time * 0.15;
        });
    }
    
    animate() {
        let time = 0;
        
        const animateLoop = () => {
            if (!this.isActive) return;
            
            time += 0.016; // ~60fps
            
            this.updateQuantumFoam(time);
            
            // Rotate camera slowly
            this.camera.position.x = Math.sin(time * 0.1) * 0.5;
            this.camera.position.y = Math.cos(time * 0.15) * 0.3;
            this.camera.lookAt(0, 0, 0);
            
            this.renderer.render(this.scene, this.camera);
            requestAnimationFrame(animateLoop);
        };
        
        animateLoop();
    }
    
    stop() {
        this.isActive = false;
        if (this.renderer) {
            this.renderer.dispose();
        }
    }
}

// Auto-initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    const container = document.getElementById('zero-point-container');
    if (container) {
        const animation = new ZeroPointAnimation('zero-point-container');
        animation.init();
    }
});