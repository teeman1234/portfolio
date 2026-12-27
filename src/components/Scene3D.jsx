import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import DemoStage, { useDemoActive } from "./DemoStage";

const GALAXY_DEFINITIONS = [
  { id: "diamond", name: "Diamond Glass Prism", type: "diamond", position: [0, 0, 0] },
  { id: "star", name: "Star Galaxy", type: "star", position: [-12, 5, -34] },
  { id: "hexagon", name: "Hexagon Galaxy", type: "hexagon", position: [13, 2, -46] },
  { id: "circle", name: "Circle Galaxy", type: "circle", position: [-16, -3, -54] },
];

const galaxyCrystalTemplate = new THREE.MeshPhysicalMaterial({
  color: "#8be9ff",
  emissive: "#3ac7f0",
  emissiveIntensity: 0.24,
  metalness: 0.16,
  roughness: 0.08,
  clearcoat: 1,
  clearcoatRoughness: 0.08,
  transparent: true,
  opacity: 0.22,
  transmission: 0,
  ior: 1.5,
  depthWrite: false,
  flatShading: true,
});
const galaxyEdgeMaterial = new THREE.LineBasicMaterial({
  color: "#8be9ff",
  transparent: true,
  opacity: 0.9,
  toneMapped: false,
});
const galaxyOrbitMaterial = new THREE.MeshBasicMaterial({
  color: "#42dff5",
  transparent: true,
  opacity: 0.68,
  depthWrite: false,
  toneMapped: false,
});
const galaxyParticleGeometry = new THREE.IcosahedronGeometry(0.035, 0);
const galaxyParticleMaterial = new THREE.MeshBasicMaterial({
  color: "#8be9ff",
  toneMapped: false,
});
const shockwaveGeometry = new THREE.TorusGeometry(1, 0.022, 8, 96);
const shockwaveMaterial = new THREE.MeshBasicMaterial({
  color: "#42dff5",
  transparent: true,
  opacity: 0.82,
  depthWrite: false,
  toneMapped: false,
});
const orbitGeometry = new THREE.TorusGeometry(1.15, 0.014, 8, 96);
const innerOrbitGeometry = new THREE.TorusGeometry(0.92, 0.012, 8, 72);
const ignoreRaycast = () => {};

function createStarGeometry() {
  const vertices = [];
  const front = [0, 0, 1.18];
  const back = [0, 0, -1.18];
  const outline = Array.from({ length: 10 }, (_, index) => {
    const angle = Math.PI / 2 + (index * Math.PI) / 5;
    const radius = index % 2 === 0 ? 1.58 : 0.72;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, 0];
  });

  for (let index = 0; index < outline.length; index += 1) {
    const current = outline[index];
    const next = outline[(index + 1) % outline.length];
    vertices.push(...front, ...current, ...next, ...back, ...next, ...current);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createHexagonGeometry() {
  const vertices = [];
  const top = [0, 0, 1.52];
  const bottom = [0, 0, -1.52];
  const ring = Array.from({ length: 6 }, (_, index) => {
    const angle = (index * Math.PI) / 3;
    return [Math.cos(angle) * 1.34, Math.sin(angle) * 1.34, 0];
  });

  for (let index = 0; index < ring.length; index += 1) {
    const current = ring[index];
    const next = ring[(index + 1) % ring.length];
    vertices.push(...top, ...current, ...next, ...bottom, ...next, ...current);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

const crystalGeometryFactories = {
  diamond: () => new THREE.OctahedronGeometry(1.42, 0),
  star: createStarGeometry,
  hexagon: createHexagonGeometry,
  circle: () => new THREE.IcosahedronGeometry(1.38, 1),
};

const galaxyScales = {
  diamond: 1,
  star: 1.34,
  hexagon: 1.38,
  circle: 1.42,
};

export function createCrystalGalaxy(type, position) {
  const geometryFactory = crystalGeometryFactories[type];
  if (!geometryFactory) {
    throw new Error(`Unknown crystal galaxy type: ${type}`);
  }

  const group = new THREE.Group();
  if (position instanceof THREE.Vector3) {
    group.position.copy(position);
  } else {
    group.position.set(position[0], position[1], position[2]);
  }
  group.userData.focusPosition = group.position.clone();
  group.scale.setScalar(galaxyScales[type]);
  group.userData.galaxyId = type;
  group.userData.shockwaveAge = 1;

  const crystalMaterial = galaxyCrystalTemplate.clone();
  const crystalGeometry = geometryFactory();
  const crystal = new THREE.Mesh(crystalGeometry, crystalMaterial);
  crystal.userData.disposeGeometry = true;
  group.add(crystal);

  const edgeGeometry = new THREE.EdgesGeometry(crystalGeometry, 10);
  const edges = new THREE.LineSegments(edgeGeometry, galaxyEdgeMaterial);
  edges.userData.disposeGeometry = true;
  edges.raycast = ignoreRaycast;
  group.add(edges);

  const innerGrid = new THREE.Group();
  for (let index = 0; index < 3; index += 1) {
    const ring = new THREE.Mesh(innerOrbitGeometry, galaxyOrbitMaterial);
    ring.rotation.set(0.42 + index * 0.56, 0.24 + index * 0.37, 0.18 + index * 0.31);
    ring.scale.setScalar(0.78 + index * 0.16);
    ring.raycast = ignoreRaycast;
    innerGrid.add(ring);
  }
  group.add(innerGrid);

  const orbitRings = [];
  for (let index = 0; index < 3; index += 1) {
    const ring = new THREE.Mesh(orbitGeometry, galaxyOrbitMaterial);
    ring.rotation.set(0.38 + index * 0.64, 0.28 + index * 0.43, 0.2 + index * 0.27);
    ring.scale.set(1.16 + index * 0.14, 0.78 + index * 0.08, 1);
    ring.raycast = ignoreRaycast;
    orbitRings.push(ring);
    group.add(ring);
  }

  const particleCluster = new THREE.InstancedMesh(
    galaxyParticleGeometry,
    galaxyParticleMaterial,
    24,
  );
  particleCluster.raycast = ignoreRaycast;
  const dummy = new THREE.Object3D();
  for (let index = 0; index < particleCluster.count; index += 1) {
    const angle = index * 2.399963229728653;
    const radius = 1.95 + ((index * 17) % 13) * 0.095;
    dummy.position.set(
      Math.cos(angle) * radius,
      Math.sin(angle * 1.37) * radius * 0.72,
      Math.sin(angle) * radius,
    );
    dummy.scale.setScalar(0.55 + ((index * 7) % 8) * 0.12);
    dummy.updateMatrix();
    particleCluster.setMatrixAt(index, dummy.matrix);
  }
  particleCluster.instanceMatrix.needsUpdate = true;
  group.add(particleCluster);

  const shockwave = new THREE.Group();
  const shockRing = new THREE.Mesh(shockwaveGeometry, shockwaveMaterial);
  shockRing.rotation.x = Math.PI / 2;
  shockRing.raycast = ignoreRaycast;
  shockwave.add(shockRing);
  shockwave.visible = false;
  group.add(shockwave);

  group.userData.crystalMaterial = crystalMaterial;
  group.userData.innerGrid = innerGrid;
  group.userData.orbitRings = orbitRings;
  group.userData.particleCluster = particleCluster;
  group.userData.shockwave = shockwave;
  return group;
}

function ParticleField({ spread, warpRef }) {
  const particles = useRef();
  const { camera } = useThree();
  const count = 72;
  const points = useMemo(
    () =>
      Array.from({ length: count }, (_, index) => ({
        x: Math.sin(index * 127.1) * 0.5 + 0.5,
        y: Math.sin(index * 311.7) * 0.5 + 0.5,
        z: Math.sin(index * 74.7) * 0.5 + 0.5,
        angle: Math.sin(index * 17.3) * 0.4,
        size: 0.45 + (index % 5) * 0.14,
      })),
    [],
  );
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const elapsed = useRef(0);

  useFrame((_, delta) => {
    if (!particles.current) return;
    elapsed.current += delta;
    camera.updateMatrixWorld();
    const warp = warpRef.current;
    const progress = THREE.MathUtils.clamp(warp.progress, 0, 1);
    const stretch = warp.active
      ? warp.initial
        ? THREE.MathUtils.lerp(64, 1, progress)
        : 1 + 63 * Math.sin(Math.PI * progress)
      : 1;
    const speed = warp.active ? 72 : 1.6;

    points.forEach((point, index) => {
      const z = -145 + ((point.z * 115 + elapsed.current * speed) % 115);
      dummy.position.set(
        (point.x - 0.5) * 86 * spread,
        (point.y - 0.5) * 52 * spread,
        z,
      );
      dummy.position.applyMatrix4(camera.matrixWorld);
      dummy.quaternion.copy(camera.quaternion);
      dummy.rotateZ(point.angle);
      dummy.scale.set(point.size, point.size, point.size * stretch);
      dummy.updateMatrix();
      particles.current.setMatrixAt(index, dummy.matrix);
    });
    particles.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={particles}
      args={[galaxyParticleGeometry, galaxyParticleMaterial, count]}
      frustumCulled={false}
    />
  );
}

function WarpController({ cameraControls, focusRequest, galaxies, warpRef }) {
  const { camera } = useThree();
  const tempDirection = useMemo(() => new THREE.Vector3(), []);
  const tempTarget = useMemo(() => new THREE.Vector3(), []);

  useEffect(() => {
    const controls = cameraControls.current;
    const warp = warpRef.current;
    if (controls) {
      controls.target.set(0, 0, 0);
      controls.enabled = false;
    }

    camera.position.set(0, 0.25, 6.2);
    camera.fov = 95;
    camera.updateProjectionMatrix();
    warp.fromPosition.copy(camera.position);
    warp.toPosition.copy(camera.position);
    warp.fromTarget.set(0, 0, 0);
    warp.toTarget.set(0, 0, 0);
    warp.progress = 0;
    warp.elapsed = 0;
    warp.initial = true;
    warp.active = true;
    galaxies[0].position.z = -120;
  }, [camera, cameraControls, galaxies, warpRef]);

  useEffect(() => {
    if (!focusRequest) return;

    const controls = cameraControls.current;
    const warp = warpRef.current;
    const target = focusRequest.position;
    if (warp.initial) galaxies[0].position.z = 0;
    warp.fromPosition.copy(camera.position);
    warp.fromTarget.copy(controls?.target ?? new THREE.Vector3());
    warp.toTarget.copy(target);
    tempDirection.copy(camera.position).sub(warp.fromTarget);
    if (tempDirection.lengthSq() < 0.001) tempDirection.set(0, 0, 1);
    tempDirection.normalize();
    warp.toPosition.copy(target).addScaledVector(tempDirection, 6.2);
    warp.progress = 0;
    warp.elapsed = 0;
    warp.initial = false;
    warp.active = true;
    camera.fov = 45;
    camera.updateProjectionMatrix();
    if (controls) controls.enabled = false;
  }, [camera, cameraControls, focusRequest, tempDirection, warpRef]);

  useFrame((_, delta) => {
    const warp = warpRef.current;
    if (!warp.active) return;

    warp.elapsed = Math.min(warp.elapsed + delta, warp.duration);
    const progress = THREE.MathUtils.clamp(warp.elapsed / warp.duration, 0, 1);
    const eased = progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
    warp.progress = progress;

    camera.position.lerpVectors(warp.fromPosition, warp.toPosition, eased);
    const target = tempTarget.copy(warp.fromTarget).lerp(warp.toTarget, eased);
    const controls = cameraControls.current;
    if (controls) controls.target.copy(target);
    camera.lookAt(target);

    if (warp.initial) {
      camera.fov = THREE.MathUtils.lerp(95, 45, eased);
      galaxies[0].position.z = -120 * (1 - eased);
    } else {
      camera.fov = 45 + 45 * Math.sin(Math.PI * progress);
    }
    camera.updateProjectionMatrix();

    if (progress >= 1) {
      camera.position.copy(warp.toPosition);
      camera.fov = 45;
      camera.updateProjectionMatrix();
      if (controls) {
        controls.target.copy(warp.toTarget);
        controls.enabled = true;
        controls.update();
      }
      if (warp.initial) galaxies[0].position.z = 0;
      warp.active = false;
      warp.initial = false;
      warp.progress = 1;
    }
  });

  return null;
}

function CrystalGalaxyField({ canvasElement, focusRequest, onFocus, settingsById, shockwave }) {
  const controlsRef = useRef(null);
  const warpRef = useRef({
    active: true,
    initial: true,
    elapsed: 0,
    duration: 2.2,
    progress: 0,
    fromPosition: new THREE.Vector3(),
    toPosition: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    toTarget: new THREE.Vector3(),
  });
  const galaxies = useMemo(
    () =>
      GALAXY_DEFINITIONS.map((definition) =>
        createCrystalGalaxy(definition.type, definition.position),
      ),
    [],
  );
  const shockwaveCounter = useRef(shockwave);

  useEffect(
    () => () => {
      galaxies.forEach((galaxy) => {
        galaxy.traverse((object) => {
          if (object.userData.disposeGeometry) object.geometry.dispose();
        });
        galaxy.userData.crystalMaterial.dispose();
      });
    },
    [galaxies],
  );

  useEffect(() => {
    galaxies.forEach((galaxy) => {
      const setting = settingsById[galaxy.userData.galaxyId];
      galaxy.userData.crystalMaterial.ior = setting.refractionIndex;
      galaxy.userData.particleCluster.scale.setScalar(setting.spread);
    });
  }, [galaxies, settingsById]);

  useEffect(() => {
    if (shockwaveCounter.current === shockwave) return;
    shockwaveCounter.current = shockwave;
    galaxies.forEach((galaxy) => {
      galaxy.userData.shockwaveAge = 0;
      galaxy.userData.shockwave.visible = true;
      galaxy.userData.shockwave.scale.setScalar(0.15);
    });
  }, [galaxies, shockwave]);

  useFrame((state, delta) => {
    const hue = (state.clock.elapsedTime * 0.075) % 1;
    galaxyEdgeMaterial.color.setHSL(hue, 0.92, 0.69);
    galaxyOrbitMaterial.color.setHSL((hue + 0.08) % 1, 0.94, 0.65);
    galaxyParticleMaterial.color.setHSL((hue + 0.44) % 1, 0.9, 0.78);
    shockwaveMaterial.color.setHSL((hue + 0.1) % 1, 0.95, 0.7);

    galaxies.forEach((galaxy, index) => {
      galaxy.rotation.y += delta * (index === 0 ? 0.14 : 0.075);
      galaxy.rotation.x = Math.sin(state.clock.elapsedTime * 0.18 + index) * 0.055;
      galaxy.userData.crystalMaterial.color.setHSL((hue + index * 0.035) % 1, 0.7, 0.74);
      galaxy.userData.crystalMaterial.emissive.setHSL((hue + 0.09) % 1, 0.88, 0.48);
      galaxy.userData.innerGrid.rotation.y += delta * 0.1;
      galaxy.userData.innerGrid.rotation.z -= delta * 0.06;
      galaxy.userData.orbitRings.forEach((ring, ringIndex) => {
        ring.rotation.z += delta * (ringIndex % 2 === 0 ? 0.045 : -0.035);
      });

      const age = galaxy.userData.shockwaveAge;
      if (age < 1) {
        const nextAge = Math.min(age + delta * 0.62, 1);
        galaxy.userData.shockwaveAge = nextAge;
        galaxy.userData.shockwave.scale.setScalar(0.15 + nextAge * 2.25);
        shockwaveMaterial.opacity = (1 - nextAge) * 0.82;
        galaxy.userData.shockwave.visible = nextAge < 1;
      }
    });
  });

  const focusedSpread = settingsById[focusRequest?.id ?? "diamond"]?.spread ?? 1;

  return (
    <>
      <color attach="background" args={["#050611"]} />
      <Environment preset="night" />
      <ambientLight intensity={0.55} />
      <pointLight position={[4, 3, 4]} intensity={22} color="#70eaff" />
      <pointLight position={[-4, -2, -3]} intensity={15} color="#d16bff" />
      <ParticleField spread={focusedSpread} warpRef={warpRef} />
      {galaxies.map((galaxy) => (
        <primitive
          key={galaxy.userData.galaxyId}
          object={galaxy}
          onClick={(event) => {
            event.stopPropagation();
            onFocus(galaxy.userData.galaxyId, galaxy.userData.focusPosition.clone());
          }}
          onPointerOver={(event) => {
            event.stopPropagation();
            if (canvasElement.current) canvasElement.current.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            if (canvasElement.current) canvasElement.current.style.cursor = "";
          }}
        />
      ))}
      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.08}
        minDistance={4}
        maxDistance={9}
        rotateSpeed={0.48}
      />
      <WarpController
        cameraControls={controlsRef}
        focusRequest={focusRequest}
        galaxies={galaxies}
        warpRef={warpRef}
      />
    </>
  );
}

function PrismCanvas({ focusedGalaxy, focusRequest, onFocus, settingsById, shockwave }) {
  const active = useDemoActive();
  const canvasElement = useRef(null);

  return (
    <Canvas
      onCreated={({ gl }) => {
        canvasElement.current = gl.domElement;
      }}
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.25]}
      camera={{ position: [0, 0.25, 6.2], fov: 95, near: 0.1, far: 220 }}
      gl={{ antialias: false, powerPreference: "default", alpha: false }}
    >
      <CrystalGalaxyField
        canvasElement={canvasElement}
        focusRequest={focusRequest}
        onFocus={onFocus}
        settingsById={settingsById}
        shockwave={shockwave}
      />
      <fog attach="fog" args={["#050611", 34, 180]} />
    </Canvas>
  );
}

export default function Scene3D() {
  const [focusedGalaxy, setFocusedGalaxy] = useState("diamond");
  const [focusRequest, setFocusRequest] = useState(null);
  const [shockwave, setShockwave] = useState(0);
  const [settingsById, setSettingsById] = useState(() =>
    Object.fromEntries(
      GALAXY_DEFINITIONS.map(({ id }) => [
        id,
        { refractionIndex: 1.5, spread: 1 },
      ]),
    ),
  );
  const focusSequence = useRef(0);
  const focusedSettings = settingsById[focusedGalaxy];
  const focusedName =
    GALAXY_DEFINITIONS.find(({ id }) => id === focusedGalaxy)?.name ?? "Diamond Glass Prism";

  const requestFocus = (id, position) => {
    setFocusedGalaxy(id);
    focusSequence.current += 1;
    setFocusRequest({ id, position, sequence: focusSequence.current });
  };

  const updateFocusedSetting = (key, value) => {
    setSettingsById((current) => ({
      ...current,
      [focusedGalaxy]: { ...current[focusedGalaxy], [key]: value },
    }));
  };

  return (
    <DemoStage
      title="Glass Prism"
      description={`Focused: ${focusedName}. Click a distant crystal to warp across space.`}
      className="bg-[#09090b]"
      controls={
        <>
          <label className="flex items-center gap-3 text-xs text-zinc-400">
            Refraction index
            <input
              type="range"
              min="1"
              max="2.4"
              step="0.01"
              value={focusedSettings.refractionIndex}
              onChange={(event) =>
                updateFocusedSetting("refractionIndex", Number(event.target.value))
              }
              className="accent-cyan-400"
            />
            <span className="w-8 text-right text-cyan-300">
              {focusedSettings.refractionIndex.toFixed(2)}
            </span>
          </label>
          <label className="flex items-center gap-3 text-xs text-zinc-400">
            Particle spread
            <input
              type="range"
              min="0.5"
              max="1.8"
              step="0.01"
              value={focusedSettings.spread}
              onChange={(event) => updateFocusedSetting("spread", Number(event.target.value))}
              className="accent-cyan-400"
            />
            <span className="w-8 text-right text-cyan-300">
              {focusedSettings.spread.toFixed(2)}
            </span>
          </label>
          <button
            type="button"
            onClick={() => setShockwave((value) => value + 1)}
            className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-xs font-medium text-cyan-200 transition hover:border-cyan-300/60 hover:bg-cyan-400/20 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
          >
            Click Shockwave
          </button>
        </>
      }
    >
      <PrismCanvas
        focusedGalaxy={focusedGalaxy}
        focusRequest={focusRequest}
        onFocus={requestFocus}
        settingsById={settingsById}
        shockwave={shockwave}
      />
    </DemoStage>
  );
}
