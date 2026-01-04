(function () {

  const container = document.getElementById('scene-container');

  /* ================= SCENE ================= */
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.015);

  const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.z = 60;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  container.appendChild(renderer.domElement);

  /* ================= LIGHT ================= */
  scene.add(new THREE.AmbientLight(0x0b1020, 0.25));

  const coreLight = new THREE.PointLight(0x4080ff, 5, 220);
  coreLight.position.set(0, 0, 0);
  scene.add(coreLight);

  /* ================= PARTICLE TEXTURE ================= */
  function createParticleTexture() {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, size, size);

    // strong core
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,1)';
    ctx.fill();

    // soft falloff
    const g = ctx.createRadialGradient(
      size / 2, size / 2, size * 0.18,
      size / 2, size / 2, size * 0.5
    );
    g.addColorStop(0, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');

    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.5, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.minFilter = THREE.LinearMipMapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = true;

    return texture;
  }

  /* ================= SUN = PARTICLE CORE ================= */
  const sunParticleCount = 900;
  const sunPositions = new Float32Array(sunParticleCount * 3);
  const sunRadius = [];

  for (let i = 0; i < sunParticleCount; i++) {
    const i3 = i * 3;
    const r = Math.pow(Math.random(), 0.6) * 4.5;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI;

    sunPositions[i3]     = r * Math.sin(phi) * Math.cos(theta);
    sunPositions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    sunPositions[i3 + 2] = r * Math.cos(phi);

    sunRadius.push(r);
  }

  const sunGeometry = new THREE.BufferGeometry();
  sunGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(sunPositions, 3)
  );

  const sunMaterial = new THREE.PointsMaterial({
    color: 0x4080ff,
    size: 2.6,
    map: createParticleTexture(),
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });

  const sun = new THREE.Points(sunGeometry, sunMaterial);
  scene.add(sun);

  /* ================= OUTER PARTICLES ================= */
  const particleCount = 2000;
  const positions = new Float32Array(particleCount * 3);
  const baseRadius = new Float32Array(particleCount);

  for (let i = 0; i < particleCount; i++) {
    const i3 = i * 3;

    const r = Math.pow(Math.random(), 1.8) * 55 + 8;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * Math.PI;

    positions[i3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i3 + 2] = r * Math.cos(phi);

    baseRadius[i] = r;
  }

  const particleGeometry = new THREE.BufferGeometry();
  particleGeometry.setAttribute(
    'position',
    new THREE.BufferAttribute(positions, 3)
  );

  const particleMaterial = new THREE.PointsMaterial({
    color: 0x4080ff,
    size: 1.1,
    map: createParticleTexture(),
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true
  });

  const particles = new THREE.Points(particleGeometry, particleMaterial);
  scene.add(particles);

  /* ================= MOUSE CAMERA ================= */
  const mouse = { x: 0, y: 0 };
  window.addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  });

  /* ================= ANIMATION ================= */
  let time = 0;
  function animate() {
    requestAnimationFrame(animate);
    time += 0.012;

    // camera drift
    camera.position.x += (mouse.x * 10 - camera.position.x) * 0.045;
    camera.position.y += (mouse.y * 10 - camera.position.y) * 0.045;
    camera.lookAt(0, 0, 0);

    // sun breathing
    sun.scale.setScalar(1 + Math.sin(time * 1.6) * 0.08);
    coreLight.intensity = 4.8 + Math.sin(time * 1.6) * 2;

    // outer particle flow
    const pos = particleGeometry.attributes.position.array;
    for (let i = 0; i < particleCount; i++) {
      const i3 = i * 3;
      const r = baseRadius[i] + Math.sin(time + i * 0.03) * 1.6;

      const x = pos[i3];
      const y = pos[i3 + 1];
      const z = pos[i3 + 2];
      const len = Math.sqrt(x * x + y * y + z * z) || 1;

      pos[i3]     = (x / len) * r;
      pos[i3 + 1] = (y / len) * r;
      pos[i3 + 2] = (z / len) * r;
    }
    particleGeometry.attributes.position.needsUpdate = true;

    particles.rotation.y += 0.00045;
    sun.rotation.y += 0.0008;

    renderer.render(scene, camera);
  }
  animate();

  /* ================= RESIZE ================= */
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

})();
