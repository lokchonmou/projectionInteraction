import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls';
import { Sky } from 'three/examples/jsm/objects/Sky';

class ProjectionApp {
    constructor() {
        this.init();
        this.setupScene();
        this.setupLights();
        this.createPlanes();
        this.createInitialObject();
        this.setupUI();
        this.animate();
    }

    init() {
        this.scene = new THREE.Scene();

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
        // Let's set the initial camera position to local (+10, +10, +10)
        // Local X -> World X
        // Local Y -> World -Z
        // Local Z -> World Y
        this.camera.position.set(15, 6, -15);

        const aspect = window.innerWidth / window.innerHeight;
        const frustumSize = 15;
        this.orthoCamera = new THREE.OrthographicCamera(
            frustumSize * aspect / -2, frustumSize * aspect / 2,
            frustumSize / 2, frustumSize / -2,
            0.1, 1000
        );

        this.activeCamera = this.camera;

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(window.devicePixelRatio);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        document.getElementById('app').appendChild(this.renderer.domElement);

        this.initSky();

        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.controls.enableDamping = true;

        window.addEventListener('resize', () => {
            const aspect = window.innerWidth / window.innerHeight;

            this.camera.aspect = aspect;
            this.camera.updateProjectionMatrix();

            const frustumSize = 15;
            this.orthoCamera.left = frustumSize * aspect / -2;
            this.orthoCamera.right = frustumSize * aspect / 2;
            this.orthoCamera.top = frustumSize / 2;
            this.orthoCamera.bottom = frustumSize / -2;
            this.orthoCamera.updateProjectionMatrix();

            this.renderer.setSize(window.innerWidth, window.innerHeight);
        });

        // Switch back to perspective camera on drag
        this.renderer.domElement.addEventListener('mousedown', (e) => {
            if (e.button === 0 && this.activeCamera === this.orthoCamera) {
                this.camera.position.copy(this.orthoCamera.position);
                this.camera.rotation.copy(this.orthoCamera.rotation);
                this.camera.up.copy(this.orthoCamera.up);
                this.activeCamera = this.camera;
                this.controls.object = this.camera;
                this.controls.update();
            }
        });
    }

    setupScene() {
        if (!this.coordSystem) {
            this.coordSystem = new THREE.Group();
            this.coordSystem.rotation.x = -Math.PI / 2;
        }
        this.scene.add(this.coordSystem);

        const axesHelper = new THREE.AxesHelper(10);
        this.coordSystem.add(axesHelper);

        // Labels for axes
        this.addLabel('X', new THREE.Vector3(11, 0, 0), '#ff0000');
        this.addLabel('Y', new THREE.Vector3(0, 11, 0), '#00ff00');
        this.addLabel('Z', new THREE.Vector3(0, 0, 11), '#4444ff');
    }

    addLabel(text, position, color) {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        canvas.width = 64;
        canvas.height = 64;
        context.fillStyle = color;
        context.font = 'Bold 48px Arial';
        context.textAlign = 'center';
        context.fillText(text, 32, 48);

        const texture = new THREE.CanvasTexture(canvas);
        const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
        const sprite = new THREE.Sprite(spriteMaterial);
        sprite.position.copy(position);
        sprite.scale.set(1, 1, 1);
        this.coordSystem.add(sprite);
    }

    initSky() {
        this.sky = new Sky();
        this.sky.scale.setScalar(450000);
        this.scene.add(this.sky);

        this.sun = new THREE.Vector3();

        const effectController = {
            turbidity: 0.1,
            rayleigh: 1.5,
            mieCoefficient: 0.005,
            mieDirectionalG: 0.7,
            elevation: 70,
            azimuth: 180,
        };

        const uniforms = this.sky.material.uniforms;
        uniforms['turbidity'].value = effectController.turbidity;
        uniforms['rayleigh'].value = effectController.rayleigh;
        uniforms['mieCoefficient'].value = effectController.mieCoefficient;
        uniforms['mieDirectionalG'].value = effectController.mieDirectionalG;

        const phi = THREE.MathUtils.degToRad(90 - effectController.elevation);
        const theta = THREE.MathUtils.degToRad(effectController.azimuth);

        this.sun.setFromSphericalCoords(1, phi, theta);
        uniforms['sunPosition'].value.copy(this.sun);

        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.8;

        // Add a directional light to simulate the sun for general visibility
        this.sunLight = new THREE.DirectionalLight(0xffffff, 0);
        this.sunLight.position.copy(this.sun).multiplyScalar(100);
        this.scene.add(this.sunLight);
    }

    setupLights() {
        const ambient = new THREE.AmbientLight(0xffffff, 0.0);
        this.scene.add(ambient);

        const lightIntensity = 3;
        const shadowMapSize = 2048;
        const lightDist = 20;
        const shadowCamSize = 10;

        // X-axis directional light
        this.lightX = new THREE.DirectionalLight(0xffffff, lightIntensity);
        this.lightX.position.set(lightDist, 4, 4);
        this.lightX.castShadow = true;
        this.lightX.shadow.mapSize.set(shadowMapSize, shadowMapSize);
        this.lightX.shadow.camera.near = 1;
        this.lightX.shadow.camera.far = 100;
        this.lightX.shadow.camera.left = -shadowCamSize;
        this.lightX.shadow.camera.right = shadowCamSize;
        this.lightX.shadow.camera.top = shadowCamSize;
        this.lightX.shadow.camera.bottom = -shadowCamSize;
        this.lightX.shadow.bias = -0.0001;
        this.coordSystem.add(this.lightX);
        this.lightXTarget = new THREE.Object3D();
        this.lightXTarget.position.set(0, 4, 4);
        this.coordSystem.add(this.lightXTarget);
        this.lightX.target = this.lightXTarget;

        // Y-axis directional light
        this.lightY = new THREE.DirectionalLight(0xffffff, lightIntensity);
        this.lightY.position.set(4, lightDist, 4);
        this.lightY.castShadow = true;
        this.lightY.shadow.mapSize.set(shadowMapSize, shadowMapSize);
        this.lightY.shadow.camera.near = 1;
        this.lightY.shadow.camera.far = 100;
        this.lightY.shadow.camera.left = -shadowCamSize;
        this.lightY.shadow.camera.right = shadowCamSize;
        this.lightY.shadow.camera.top = shadowCamSize;
        this.lightY.shadow.camera.bottom = -shadowCamSize;
        this.lightY.shadow.bias = -0.0001;
        this.coordSystem.add(this.lightY);
        this.lightYTarget = new THREE.Object3D();
        this.lightYTarget.position.set(4, 0, 4);
        this.coordSystem.add(this.lightYTarget);
        this.lightY.target = this.lightYTarget;

        // Z-axis directional light
        this.lightZ = new THREE.DirectionalLight(0xffffff, lightIntensity);
        this.lightZ.position.set(4, 4, lightDist);
        this.lightZ.castShadow = true;
        this.lightZ.shadow.mapSize.set(shadowMapSize, shadowMapSize);
        this.lightZ.shadow.camera.near = 1;
        this.lightZ.shadow.camera.far = 100;
        this.lightZ.shadow.camera.left = -shadowCamSize;
        this.lightZ.shadow.camera.right = shadowCamSize;
        this.lightZ.shadow.camera.top = shadowCamSize;
        this.lightZ.shadow.camera.bottom = -shadowCamSize;
        this.lightZ.shadow.bias = -0.0001;
        this.coordSystem.add(this.lightZ);
        this.lightZTarget = new THREE.Object3D();
        this.lightZTarget.position.set(4, 4, 0);
        this.coordSystem.add(this.lightZTarget);
        this.lightZ.target = this.lightZTarget;
    }

    createPlanes() {
        const planeSize = 10;
        // Lighter material for better shadow visibility
        const planeMaterial = new THREE.MeshStandardMaterial({
            color: 0xcccccc,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: 0.8,
            roughness: 0.8,
            metalness: 0
        });

        const xyPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeSize, planeSize), planeMaterial);
        xyPlane.position.set(planeSize / 2, planeSize / 2, 0);
        xyPlane.receiveShadow = true;
        this.coordSystem.add(xyPlane);

        const yzPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeSize, planeSize), planeMaterial);
        yzPlane.rotation.y = Math.PI / 2;
        yzPlane.position.set(0, planeSize / 2, planeSize / 2);
        yzPlane.receiveShadow = true;
        this.coordSystem.add(yzPlane);

        const xzPlane = new THREE.Mesh(new THREE.PlaneGeometry(planeSize, planeSize), planeMaterial);
        xzPlane.rotation.x = Math.PI / 2;
        xzPlane.position.set(planeSize / 2, 0, planeSize / 2);
        xzPlane.receiveShadow = true;
        this.coordSystem.add(xzPlane);

        // Grids
        const grid1 = new THREE.GridHelper(planeSize, 10, 0x000000, 0x444444);
        grid1.rotation.x = Math.PI / 2;
        grid1.position.set(planeSize / 2, planeSize / 2, 0.01);
        this.coordSystem.add(grid1);

        const grid2 = new THREE.GridHelper(planeSize, 10, 0x000000, 0x444444);
        grid2.rotation.z = Math.PI / 2;
        grid2.position.set(0.01, planeSize / 2, planeSize / 2);
        this.coordSystem.add(grid2);

        const grid3 = new THREE.GridHelper(planeSize, 10, 0x000000, 0x444444);
        grid3.position.set(planeSize / 2, 0.01, planeSize / 2);
        this.coordSystem.add(grid3);
    }

    createInitialObject() {
        const material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            roughness: 0.1,
            metalness: 0.5
        });
        const geometry = this.createLShapeGeometry();
        this.currentObject = new THREE.Mesh(geometry, material);
        this.currentObject.position.set(4, 4, 4);
        this.currentObject.castShadow = true;
        this.coordSystem.add(this.currentObject);

        // Update default camera view to look at the object
        const target = new THREE.Vector3(4, 4, 4);
        target.applyMatrix4(this.coordSystem.matrixWorld);
        this.controls.target.copy(target);
        this.controls.update();
    }

    setupUI() {
        const typeSelect = document.getElementById('object-type');
        typeSelect.addEventListener('change', (e) => {
            const type = e.target.value;
            const equationContainer = document.getElementById('equation-input-container');
            if (equationContainer) {
                equationContainer.style.display = type === 'equation' ? 'block' : 'none';
            }
            this.updateObjectType(type);
        });

        const equationInput = document.getElementById('equation-input');
        if (equationInput) {
            equationInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') {
                    this.updateObjectType('equation');
                }
            });
        }

        document.getElementById('proj-x').addEventListener('change', (e) => {
            if (this.lightX) this.lightX.visible = e.target.checked;
        });
        document.getElementById('proj-y').addEventListener('change', (e) => {
            if (this.lightY) this.lightY.visible = e.target.checked;
        });
        document.getElementById('proj-z').addEventListener('change', (e) => {
            if (this.lightZ) this.lightZ.visible = e.target.checked;
        });

        document.getElementById('view-front').addEventListener('click', () => this.setView('front'));
        document.getElementById('view-side').addEventListener('click', () => this.setView('side'));
        document.getElementById('view-top').addEventListener('click', () => this.setView('top'));

        document.getElementById('reset-rotation').addEventListener('click', () => {
            if (this.currentObject) {
                this.currentObject.rotation.set(0, 0, 0);
            }
            document.getElementById('rot-yaw').value = 0;
            document.getElementById('rot-pitch').value = 0;
            document.getElementById('rot-roll').value = 0;
        });
    }

    setView(type) {
        this.activeCamera = this.orthoCamera;
        this.controls.object = this.orthoCamera;

        // World position of the object at local (4, 4, 4)
        const target = new THREE.Vector3(4, 4, 4);
        target.applyMatrix4(this.coordSystem.matrixWorld);
        this.controls.target.copy(target);

        const dist = 20;
        if (type === 'front') {
            // Looking down X axis (from +X)
            const camPos = new THREE.Vector3(4 + dist, 4, 4);
            camPos.applyMatrix4(this.coordSystem.matrixWorld);
            this.orthoCamera.position.copy(camPos);
            this.orthoCamera.up.set(0, 1, 0); // Z is up in world Y
        } else if (type === 'side') {
            // Looking down Y axis (from +Y)
            const camPos = new THREE.Vector3(4, 4 + dist, 4);
            camPos.applyMatrix4(this.coordSystem.matrixWorld);
            this.orthoCamera.position.copy(camPos);
            this.orthoCamera.up.set(0, 1, 0); // Z is up in world Y
        } else if (type === 'top') {
            // Looking down Z axis (from +Z)
            const camPos = new THREE.Vector3(4, 4, 4 + dist);
            camPos.applyMatrix4(this.coordSystem.matrixWorld);
            this.orthoCamera.position.copy(camPos);
            // In Top view, local Y is typically screenspace up.
            // Local Y corresponds to World -Z.
            this.orthoCamera.up.set(0, 0, -1);
        }

        this.orthoCamera.lookAt(target);
        this.controls.update();
    }

    updateObjectType(type) {
        if (this.currentObject) {
            this.coordSystem.remove(this.currentObject);
            if (this.currentObject.geometry) this.currentObject.geometry.dispose();
            if (this.currentObject.material) this.currentObject.material.dispose();
        }

        let geometry;
        const material = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            side: THREE.DoubleSide,
            roughness: 0.1,
            metalness: 0.5
        });

        switch (type) {
            case 'sphere':
                geometry = new THREE.SphereGeometry(1.5, 32, 32);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'point':
                geometry = new THREE.SphereGeometry(0.2, 16, 16);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'line':
                geometry = new THREE.CylinderGeometry(0.1, 0.1, 4, 8);
                this.currentObject = new THREE.Mesh(geometry, material);
                this.currentObject.rotation.z = Math.PI / 4;
                this.currentObject.rotation.x = Math.PI / 4;
                break;
            case 'rect':
                geometry = new THREE.PlaneGeometry(3, 3);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'circle':
                geometry = new THREE.CircleGeometry(1.5, 32);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'star':
                geometry = new THREE.ShapeGeometry(this.createStarShape(1.5, 0.6, 5));
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'heart':
                const heartShape = this.createHeartShape(0.2);
                geometry = new THREE.ShapeGeometry(heartShape);
                this.currentObject = new THREE.Mesh(geometry, material);
                // Center heart
                geometry.center();
                this.currentObject.rotation.x = Math.PI;
                break;
            case 'cylinder':
                geometry = new THREE.CylinderGeometry(1, 1, 2, 32);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'cone':
                geometry = new THREE.ConeGeometry(1, 2, 32);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'pyramid':
                geometry = new THREE.ConeGeometry(1, 2, 4);
                this.currentObject = new THREE.Mesh(geometry, material);
                // Rotate to make the square base align with axes
                this.currentObject.rotation.y = Math.PI / 4;
                break;
            case 'cube':
                geometry = new THREE.BoxGeometry(2, 2, 2);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'box':
                geometry = new THREE.BoxGeometry(3, 1, 2);
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'lbox':
                geometry = this.createLShapeGeometry();
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            case 'equation':
                geometry = this.createEquationGeometry();
                this.currentObject = new THREE.Mesh(geometry, material);
                break;
            default:
                geometry = this.createLShapeGeometry();
                this.currentObject = new THREE.Mesh(geometry, material);
        }

        this.currentObject.position.set(4, 4, 4);
        this.currentObject.castShadow = true;
        this.coordSystem.add(this.currentObject);

        // Update light targets to look at the object
        if (this.lightXTarget) this.lightXTarget.position.copy(this.currentObject.position).setX(0);
        if (this.lightYTarget) this.lightYTarget.position.copy(this.currentObject.position).setY(0);
        if (this.lightZTarget) this.lightZTarget.position.copy(this.currentObject.position).setZ(0);

        // Update info text
        const info = document.getElementById('coords-info');
        if (info) {
            info.innerText = `Object: ${type.toUpperCase()} at (4, 4, 4)`;
        }
    }

    createStarShape(outerRadius, innerRadius, points) {
        const shape = new THREE.Shape();
        const angle = Math.PI / points;
        for (let i = 0; i < 2 * points; i++) {
            const radius = i % 2 === 0 ? outerRadius : innerRadius;
            const x = Math.cos(i * angle) * radius;
            const y = Math.sin(i * angle) * radius;
            if (i === 0) shape.moveTo(x, y);
            else shape.lineTo(x, y);
        }
        shape.closePath();
        return shape;
    }

    createHeartShape(size) {
        const shape = new THREE.Shape();
        const x = 0, y = 0;
        shape.moveTo(x + 5 * size, y + 5 * size);
        shape.bezierCurveTo(x + 5 * size, y + 5 * size, x + 4 * size, y + 9 * size, x, y + 9 * size);
        shape.bezierCurveTo(x - 6 * size, y + 9 * size, x - 6 * size, y + 2 * size, x - 6 * size, y + 2 * size);
        shape.bezierCurveTo(x - 6 * size, y - 1 * size, x - 4 * size, y - 5 * size, x, y - 8 * size);
        shape.bezierCurveTo(x + 7 * size, y - 5 * size, x + 11 * size, y - 1 * size, x + 11 * size, y + 2 * size);
        shape.bezierCurveTo(x + 11 * size, y + 2 * size, x + 11 * size, y + 9 * size, x + 5 * size, y + 9 * size);

        // This is a bit tricky, the heart shape above is large and uncentered
        // We might want to transform it
        return shape;
    }

    createLShapeGeometry() {
        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(2, 0);
        shape.lineTo(2, 1);
        shape.lineTo(1, 1);
        shape.lineTo(1, 3);
        shape.lineTo(0, 3);
        shape.lineTo(0, 0);

        const extrudeSettings = {
            depth: 1,
            bevelEnabled: false
        };

        const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
        geometry.center(); // Center the geometry
        return geometry;
    }

    createEquationGeometry() {
        const input = document.getElementById('equation-input').value;
        const points = [];
        const steps = 50;
        const range = 2;

        // Clean expression: y = x^2 -> x*x
        let expression = input.split('=')[1] || input;
        expression = expression.replace(/x\^2/g, '(x*x)').replace(/x\^3/g, '(x*x*x)');

        try {
            for (let i = -steps / 2; i <= steps / 2; i++) {
                const xVal = (i / steps) * range;
                // eslint-disable-next-line no-new-func
                const func = new Function('x', `return ${expression}`);
                const yVal = func(xVal);
                if (!isNaN(yVal)) {
                    points.push(new THREE.Vector2(xVal, yVal));
                }
            }

            const shape = new THREE.Shape();
            if (points.length > 0) {
                shape.moveTo(points[0].x, points[0].y);
                for (let i = 1; i < points.length; i++) {
                    shape.lineTo(points[i].x, points[i].y);
                }
                // Back to create "thickness"
                for (let i = points.length - 1; i >= 0; i--) {
                    shape.lineTo(points[i].x, points[i].y - 0.1);
                }
            }
            shape.closePath();
            return new THREE.ShapeGeometry(shape);
        } catch (e) {
            console.error("Equation error", e);
            return new THREE.SphereGeometry(0.5, 32, 32);
        }
    }

    animate() {
        requestAnimationFrame(() => this.animate());

        if (this.currentObject) {
            const yawSpeed = parseFloat(document.getElementById('rot-yaw').value) || 0;
            const pitchSpeed = parseFloat(document.getElementById('rot-pitch').value) || 0;
            const rollSpeed = parseFloat(document.getElementById('rot-roll').value) || 0;

            // Z is Yaw, X is Pitch, Y is Roll (based on our coordSystem setup)
            this.currentObject.rotation.z += yawSpeed;
            this.currentObject.rotation.x += pitchSpeed;
            this.currentObject.rotation.y += rollSpeed;
        }

        this.controls.update();
        this.renderer.render(this.scene, this.activeCamera);
    }
}

new ProjectionApp();
