import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import Stats from 'three/examples/jsm/libs/stats.module.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export default class SceneInit {
    constructor(canvasId) {
        // NOTE: Core components to initialize Three.js app.
        this.scene = undefined;
        this.camera = undefined;
        this.renderer = undefined;

        // NOTE: Camera params;
        this.fov = 45;
        this.nearPlane = 1;
        this.farPlane = 1000;
        this.canvasId = canvasId;

        // NOTE: Additional components.
        this.clock = undefined;
        this.stats = undefined;
        this.controls = undefined;

        // NOTE: Lighting is basically required.
        this.ambientLight = undefined;
        this.directionalLight = undefined;
    }

    initialize() {
        this.scene = new THREE.Scene();
        this.camera = new THREE.PerspectiveCamera(
            this.fov,
            window.innerWidth / window.innerHeight,
            1,
            1000
        );
        this.camera.position.z = 48;

        // NOTE: Specify a canvas which is already created in the HTML.
        const canvas = document.getElementById(this.canvasId);
        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            powerPreference: 'high-performance'
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.1;
        document.body.appendChild(this.renderer.domElement);

        this.clock = new THREE.Clock();
        this.controls = new OrbitControls(this.camera, this.renderer.domElement);
        this.camera.position.set(8, 5, 12);
        this.controls.target.set(0, 1, 0);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.minDistance = 4;
        this.controls.maxDistance = 50;
        this.controls.maxPolarAngle = Math.PI * 0.49;
        this.stats = Stats();
        document.body.appendChild(this.stats.dom);

        // === Showroom Lighting Rig ===
        // Environment lighting (soft indoor reflections)
        const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
        const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
        this.scene.environment = envTex;
        this.scene.background = new THREE.Color(0xf2f2f2);

        // Hemisphere light for general ambient feel
        const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.6);
        this.scene.add(hemi);

        // Key spotlight
        const keyLight = new THREE.SpotLight(0xffffff, 2.0, 0, Math.PI / 6, 0.25, 1);
        keyLight.position.set(10, 15, 10);
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(2048, 2048);
        keyLight.shadow.bias = -0.0001;
        keyLight.target.position.set(0, 1, 0);
        this.scene.add(keyLight);
        this.scene.add(keyLight.target);

        // Fill light (softer, opposite side)
        const fillLight = new THREE.SpotLight(0xffffff, 0.8, 0, Math.PI / 5, 0.4, 1);
        fillLight.position.set(-12, 8, -6);
        fillLight.castShadow = false;
        fillLight.target.position.set(0, 1, 0);
        this.scene.add(fillLight);
        this.scene.add(fillLight.target);

        // Rim light to highlight contours
        const rim = new THREE.DirectionalLight(0xffffff, 0.6);
        rim.position.set(-8, 10, 14);
        this.scene.add(rim);

        // Floor (polished showroom floor)
        const floorMat = new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            roughness: 0.6,
            metalness: 0.0,
            clearcoat: 0.2,
            clearcoatRoughness: 0.6
        });
        const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), floorMat);
        floor.rotation.x = -Math.PI / 2;
        floor.position.y = 0;
        floor.receiveShadow = true;
        this.scene.add(floor);

        // if window resizes
        window.addEventListener('resize', () => this.onWindowResize(), false);

        // NOTE: Load space background.
        // this.loader = new THREE.TextureLoader();
        // this.scene.background = this.loader.load('./pics/space.jpeg');

        // NOTE: Declare uniforms to pass into glsl shaders.
        // this.uniforms = {
        //   u_time: { type: 'f', value: 1.0 },
        //   colorB: { type: 'vec3', value: new THREE.Color(0xfff000) },
        //   colorA: { type: 'vec3', value: new THREE.Color(0xffffff) },
        // };
    }

    animate() {
        // NOTE: Window is implied.
        // requestAnimationFrame(this.animate.bind(this));
        window.requestAnimationFrame(this.animate.bind(this));
        this.render();
        this.stats.update();
        this.controls.update();
    }

    render() {
        // NOTE: Update uniform data on each render.
        // this.uniforms.u_time.value += this.clock.getDelta();
        this.renderer.render(this.scene, this.camera);
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}