// frontend/js/classical/electron_simulation.js
import * as THREE from 'three';

export class ParticleSimulation {
    constructor(canvas) {
        this.canvas = canvas;
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.electrons = [];
        this.holes = [];
        this.dopants = [];
        this.temperature = 300;
        this.resistance = 1000;
        this.material = 'doped_silicon';
    }
    
    init(temperature, resistance, material) {
        this.temperature = temperature;
        this.resistance = resistance;
        this.material = material;
        
        // Setup Three.js scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x050510);
        
        // Setup camera
        this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
        this.camera.position.set(5, 5, 10);
        this.camera.lookAt(0, 0, 0);
        
        // Setup renderer
        this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas });
        this.renderer.setSize(this.canvas.width, this.canvas.height);
        
        // Add lighting
        const ambientLight = new THREE.AmbientLight(0x404060);
        this.scene.add(ambientLight);
        
        const directionalLight = new THREE.DirectionalLight(0xffffff, 1);
        directionalLight.position.set(5, 10, 7);
        this.scene.add(directionalLight);
        
        const backLight = new THREE.PointLight(0x3366ff, 0.5);
        backLight.position.set(-2, 0, -5);
        this.scene.add(backLight);
        
        // Add boundary box
        this.addBoundaryBox();
        
        // Create particles
        this.createParticles();
        
        // Start animation
        this.animate();
    }
    
    addBoundaryBox() {
        const boxSize = 8;
        const boxGeometry = new THREE.BoxGeometry(boxSize, boxSize, boxSize);
        const boxEdges = new THREE.EdgesGeometry(boxGeometry);
        const boxFrame = new THREE.LineSegments(boxEdges, new THREE.LineBasicMaterial({ color: 0x3366ff }));
        this.scene.add(boxFrame);
        
        // Add grid floor
        const gridHelper = new THREE.GridHelper(15, 20, 0x3366ff, 0x2244aa);
        gridHelper.position.y = -4;
        this.scene.add(gridHelper);
    }
    
    createParticles() {
        // Create electrons (blue)
        const nElectrons = this.material === 'metal' ? 200 : 150;
        const electronGeometry = new THREE.SphereGeometry(0.15, 16, 16);
        const electronMaterial = new THREE.MeshStandardMaterial({ color: 0x00aaff, emissive: 0x004466 });
        
        for (let i = 0; i < nElectrons; i++) {
            const electron = new THREE.Mesh(electronGeometry, electronMaterial.clone());
            electron.position.set(
                (Math.random() - 0.5) * 14,
                (Math.random() - 0.5) * 14,
                (Math.random() - 0.5) * 14
            );
            electron.userData = {
                velocity: new THREE.Vector3(
                    (Math.random() - 0.5) * 0.05,
                    (Math.random() - 0.5) * 0.05,
                    (Math.random() - 0.5) * 0.05
                ),
                type: 'electron'
            };
            this.scene.add(electron);
            this.electrons.push(electron);
        }
        
        // Create holes (orange) - only for semiconductors
        if (this.material !== 'metal') {
            const nHoles = 80;
            const holeGeometry = new THREE.SphereGeometry(0.18, 16, 16);
            const holeMaterial = new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0x442200 });
            
            for (let i = 0; i < nHoles; i++) {
                const hole = new THREE.Mesh(holeGeometry, holeMaterial.clone());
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
                    type: 'hole'
                };
                this.scene.add(hole);
                this.holes.push(hole);
            }
        }
        
        // Create dopants (red/purple) - for doped semiconductors
        if (this.material === 'doped_silicon') {
            const nDopants = Math.floor(30 * (this.resistance / 1000));
            const dopantGeometry = new THREE.SphereGeometry(0.22, 8, 8);
            
            for (let i = 0; i < nDopants; i++) {
                const color = Math.random() > 0.5 ? 0xff3366 : 0xaa44ff;
                const dopantMaterial = new THREE.MeshStandardMaterial({ color: color, emissive: 0x220022 });
                const dopant = new THREE.Mesh(dopantGeometry, dopantMaterial);
                dopant.position.set(
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12
                );
                dopant.userData = { type: 'dopant', fixed: true };
                this.scene.add(dopant);
                this.dopants.push(dopant);
            }
        }
    }
    
    update() {
        // Update electron positions based on temperature
        const speed = Math.min(0.2, this.temperature / 3000);
        
        this.electrons.forEach(electron => {
            // Random walk with temperature dependence
            electron.userData.velocity.x += (Math.random() - 0.5) * speed * 0.1;
            electron.userData.velocity.y += (Math.random() - 0.5) * speed * 0.1;
            electron.userData.velocity.z += (Math.random() - 0.5) * speed * 0.1;
            
            // Limit velocity
            electron.userData.velocity.clampLength(0, speed);
            
            // Update position
            electron.position.x += electron.userData.velocity.x;
            electron.position.y += electron.userData.velocity.y;
            electron.position.z += electron.userData.velocity.z;
            
            // Boundary check
            const bound = 6.5;
            if (Math.abs(electron.position.x) > bound) {
                electron.position.x = Math.sign(electron.position.x) * bound;
                electron.userData.velocity.x *= -0.8;
            }
            if (Math.abs(electron.position.y) > bound) {
                electron.position.y = Math.sign(electron.position.y) * bound;
                electron.userData.velocity.y *= -0.8;
            }
            if (Math.abs(electron.position.z) > bound) {
                electron.position.z = Math.sign(electron.position.z) * bound;
                electron.userData.velocity.z *= -0.8;
            }
            
            // Update color based on temperature
            const tempFactor = this.temperature / 300;
            const r = Math.min(1, tempFactor);
            const g = Math.min(1, 0.5 + tempFactor * 0.5);
            const b = Math.max(0, 1 - tempFactor);
            electron.material.color.setRGB(r, g, b);
        });
        
        // Update holes
        this.holes.forEach(hole => {
            const speed = Math.min(0.15, this.temperature / 4000);
            hole.userData.velocity.x += (Math.random() - 0.5) * speed * 0.08;
            hole.userData.velocity.y += (Math.random() - 0.5) * speed * 0.08;
            hole.userData.velocity.z += (Math.random() - 0.5) * speed * 0.08;
            hole.userData.velocity.clampLength(0, speed);
            
            hole.position.x += hole.userData.velocity.x;
            hole.position.y += hole.userData.velocity.y;
            hole.position.z += hole.userData.velocity.z;
            
            // Boundary check
            const bound = 6.5;
            if (Math.abs(hole.position.x) > bound) hole.position.x = Math.sign(hole.position.x) * bound;
            if (Math.abs(hole.position.y) > bound) hole.position.y = Math.sign(hole.position.y) * bound;
            if (Math.abs(hole.position.z) > bound) hole.position.z = Math.sign(hole.position.z) * bound;
        });
    }
    
    draw() {
        if (this.renderer && this.scene && this.camera) {
            this.renderer.render(this.scene, this.camera);
        }
    }
    
    animate() {
        const animateLoop = () => {
            this.update();
            this.draw();
            requestAnimationFrame(animateLoop);
        };
        animateLoop();
    }
    
    updateTemperature(temp) {
        this.temperature = temp;
    }
    
    updateResistance(res) {
        this.resistance = res;
        // Update dopant density based on resistance
        if (this.material === 'doped_silicon') {
            const targetDopants = Math.floor(30 * (res / 1000));
            while (this.dopants.length > targetDopants) {
                const dopant = this.dopants.pop();
                this.scene.remove(dopant);
            }
            while (this.dopants.length < targetDopants) {
                const dopantGeometry = new THREE.SphereGeometry(0.22, 8, 8);
                const color = Math.random() > 0.5 ? 0xff3366 : 0xaa44ff;
                const dopantMaterial = new THREE.MeshStandardMaterial({ color: color, emissive: 0x220022 });
                const dopant = new THREE.Mesh(dopantGeometry, dopantMaterial);
                dopant.position.set(
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12,
                    (Math.random() - 0.5) * 12
                );
                dopant.userData = { type: 'dopant', fixed: true };
                this.scene.add(dopant);
                this.dopants.push(dopant);
            }
        }
    }
    
    updateMaterial(material) {
        this.material = material;
        // Clear existing particles
        this.electrons.forEach(e => this.scene.remove(e));
        this.holes.forEach(h => this.scene.remove(h));
        this.dopants.forEach(d => this.scene.remove(d));
        this.electrons = [];
        this.holes = [];
        this.dopants = [];
        // Recreate particles
        this.createParticles();
    }
}