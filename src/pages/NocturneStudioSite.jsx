import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Center, OrbitControls, Resize, useGLTF, useProgress } from "@react-three/drei";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import DemoStage, { useDemoActive } from "../components/DemoStage.jsx";
import { HDRIEnvironment, usePbrTextureSet } from "../components/SceneAssets.jsx";

const CITY_PACK_PATH = "/models/city-pack-3.glb";
const CAR_MODEL_PATH = "/models/nocturne-concept-car.glb";
const TREE_MODEL_PATH = "/models/quiver_tree_02/quiver_tree_02_1k.gltf";
const ROAD_HALF_WIDTH = 9;
const ROAD_GRID_EDGE = 260;
const TREE_SIDEWALK_TOP_Y = 0.3;
const STREET_COORDINATES = Array.from({ length: 9 }, (_, index) => (index - 4) * 60);
const CITY_BLOCK_RUNS = (() => {
  const runs = [];
  let start = -300;
  STREET_COORDINATES.forEach((coordinate) => {
    const end = coordinate - 9;
    if (end > start) runs.push([(start + end) / 2, end - start]);
    start = coordinate + 9;
  });
  if (start < 300) runs.push([(start + 300) / 2, 300 - start]);
  return runs;
})();
const TREE_PLACEMENTS = STREET_COORDINATES
  .filter((coordinate) => Math.abs(coordinate) <= 120)
  .flatMap((street, streetIndex) => [-1, 1].flatMap((side) => [-90, 30].flatMap((blockCenter, blockIndex) => [
    {
      position: [blockCenter, TREE_SIDEWALK_TOP_Y, street + side * 11.05],
      rotationY: (streetIndex + blockIndex) * 0.73,
    },
    {
      position: [street + side * 11.05, TREE_SIDEWALK_TOP_Y, blockCenter],
      rotationY: (streetIndex + blockIndex + 1) * 0.91,
    },
  ])));
const pendingDisposals = new WeakMap();
const cityMeshBounds = new WeakMap();
let gltfCacheClearTimer = null;

function getCityMeshBounds(mesh) {
  let bounds = cityMeshBounds.get(mesh);
  if (!bounds) {
    mesh.updateWorldMatrix(true, false);
    bounds = new THREE.Box3().setFromObject(mesh);
    cityMeshBounds.set(mesh, bounds);
  }
  return bounds;
}

function isBuildingCollisionCandidate(mesh) {
  const bounds = getCityMeshBounds(mesh);
  return bounds.max.y - bounds.min.y > 2.5
    && bounds.max.x - bounds.min.x < 55
    && bounds.max.z - bounds.min.z < 55;
}

function hasBuildingCollision(cityMeshes, carBounds) {
  for (let index = 0; index < cityMeshes.length; index += 1) {
    const mesh = cityMeshes[index];
    if (!isBuildingCollisionCandidate(mesh)) continue;
    const bounds = getCityMeshBounds(mesh);
    if (
      bounds.max.y > carBounds.min.y + 0.15
      && bounds.min.y < carBounds.max.y
      && bounds.max.x > carBounds.min.x
      && bounds.min.x < carBounds.max.x
      && bounds.max.z > carBounds.min.z
      && bounds.min.z < carBounds.max.z
    ) return true;
  }
  return false;
}

function isWithinStreetGrid(x, z, halfWidth, halfDepth) {
  if (
    Math.abs(x) > ROAD_GRID_EDGE - halfWidth
    || Math.abs(z) > ROAD_GRID_EDGE - halfDepth
  ) return false;

  for (let index = 0; index < STREET_COORDINATES.length; index += 1) {
    const coordinate = STREET_COORDINATES[index];
    if (
      Math.abs(x - coordinate) <= ROAD_HALF_WIDTH - halfWidth
      || Math.abs(z - coordinate) <= ROAD_HALF_WIDTH - halfDepth
    ) return true;
  }
  return false;
}

function setCarBounds(target, center, modelBounds, x, y, z, heading, extentX, extentZ) {
  const cosine = Math.cos(heading);
  const sine = Math.sin(heading);
  const centerX = x + center.x * cosine + center.z * sine;
  const centerZ = z - center.x * sine + center.z * cosine;
  target.min.set(centerX - extentX, y + modelBounds.min.y, centerZ - extentZ);
  target.max.set(centerX + extentX, y + modelBounds.max.y, centerZ + extentZ);
}

function scheduleDisposal(resource, dispose) {
  const pending = pendingDisposals.get(resource);
  if (pending) window.clearTimeout(pending);
  const timer = window.setTimeout(() => {
    if (pendingDisposals.get(resource) !== timer) return;
    pendingDisposals.delete(resource);
    dispose();
  }, 0);
  pendingDisposals.set(resource, timer);
}

function cancelScheduledDisposal(resource) {
  const pending = pendingDisposals.get(resource);
  if (!pending) return;
  window.clearTimeout(pending);
  pendingDisposals.delete(resource);
}

function disposeObject3DResources(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  root.traverse((node) => {
    if (!node.isMesh) return;
    geometries.add(node.geometry);
    const meshMaterials = Array.isArray(node.material) ? node.material : [node.material];
    meshMaterials.forEach((material) => {
      if (!material) return;
      materials.add(material);
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) textures.add(value);
      });
    });
  });
  textures.forEach((texture) => texture.dispose());
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}

function Cityscape({ cityMeshes }) {
  const { scene } = useGLTF(CITY_PACK_PATH);
  const gl = useThree((state) => state.gl);

  useEffect(() => {
    cancelScheduledDisposal(scene);
    return () => scheduleDisposal(scene, () => disposeObject3DResources(scene));
  }, [scene]);

  useEffect(() => {
    const meshes = [];
    scene.parent?.updateWorldMatrix(true, false);
    scene.traverse((node) => {
      if (node.isLine || node.isLineSegments || node.isPoints) {
        node.visible = false;
        return;
      }
      if (!node.isMesh) return;
      if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
      node.updateWorldMatrix(true, false);
      const bounds = new THREE.Box3().setFromObject(node);
      cityMeshBounds.set(node, bounds);
      const size = bounds.getSize(new THREE.Vector3());
      const isBuilding = size.y > 2.5 && size.x < 55 && size.z < 55;
      const isMergedStructure = size.x >= 55 || size.z >= 55;
      const overlapsSpawnCorridor = (
        bounds.min.x < 12
        && bounds.max.x > -12
        && bounds.min.z < 24
        && bounds.max.z > -24
      );
      const overlapsStreet = STREET_COORDINATES.some((coordinate) => (
        (bounds.min.x < coordinate + 9 && bounds.max.x > coordinate - 9)
        || (bounds.min.z < coordinate + 9 && bounds.max.z > coordinate - 9)
      ));
      const intersectsRoadNetwork = overlapsStreet || overlapsSpawnCorridor;
      const isReplaceableRoadSurface = size.y <= 2.5 && intersectsRoadNetwork;
      node.visible = !(isReplaceableRoadSurface
        || ((isBuilding || isMergedStructure) && intersectsRoadNetwork));
      if (!node.visible) return;
      node.receiveShadow = true;
      node.castShadow = true;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      materials.forEach((material) => {
        if (!material) return;
        if ("envMapIntensity" in material) material.envMapIntensity = 0.35;
        material.side = THREE.FrontSide;
        if ("wireframe" in material) material.wireframe = false;
        material.depthWrite = true;
        const isGlass = /glass|window/i.test(material.name);
        if (material.opacity >= 0.9 || !isGlass) material.transparent = false;
        material.needsUpdate = true;
      });
      meshes.push(node);
    });
    cityMeshes.current = meshes;
    gl.shadowMap.needsUpdate = true;
    gl.shadowMap.autoUpdate = false;
    return () => {
      cityMeshes.current = [];
    };
  }, [cityMeshes, gl, scene]);

  return (
    <Resize scale={320}>
      <Center disableY>
        <primitive object={scene} />
      </Center>
    </Resize>
  );
}

function QuiverTreeSidewalks() {
  const { scene } = useGLTF(TREE_MODEL_PATH);
  const instancedTrees = useRef(null);
  const treeMesh = useMemo(() => {
    let result = null;
    scene.traverse((node) => {
      if (!result && node.isMesh) result = node;
    });
    return result;
  }, [scene]);
  const treeBounds = useMemo(() => {
    scene.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(scene);
  }, [scene]);

  useLayoutEffect(() => {
    if (!instancedTrees.current || !treeMesh) return;
    const height = treeBounds.max.y - treeBounds.min.y;
    if (!Number.isFinite(height) || height <= 0) {
      throw new Error(`The sidewalk tree asset at ${TREE_MODEL_PATH} has no measurable height.`);
    }

    scene.updateMatrixWorld(true);
    const scale = 5.4 / height;
    const center = treeBounds.getCenter(new THREE.Vector3());
    const sourceMatrix = treeMesh.matrixWorld.clone();
    const instance = new THREE.Object3D();
    TREE_PLACEMENTS.forEach(({ position, rotationY }, index) => {
      instance.position.set(
        position[0] - center.x * scale,
        position[1] - treeBounds.min.y * scale,
        position[2] - center.z * scale,
      );
      instance.rotation.set(0, rotationY, 0);
      instance.scale.setScalar(scale);
      instance.updateMatrix();
      instance.matrix.multiply(sourceMatrix);
      instancedTrees.current.setMatrixAt(index, instance.matrix);
    });
    instancedTrees.current.instanceMatrix.setUsage(THREE.StaticDrawUsage);
    instancedTrees.current.instanceMatrix.needsUpdate = true;
    instancedTrees.current.computeBoundingSphere();
  }, [scene, treeBounds, treeMesh]);

  if (!treeMesh) return null;
  return (
    <instancedMesh
      ref={instancedTrees}
      args={[treeMesh.geometry, treeMesh.material, TREE_PLACEMENTS.length]}
      castShadow
      receiveShadow
      dispose={null}
    />
  );
}

function CityRoadSurface({ streetY }) {
  const asphaltMaps = usePbrTextureSet("worn_asphalt", 120, 120, "arm");
  return (
    <group>
      {STREET_COORDINATES.flatMap((coordinate) => [
        <mesh
          key={`road-north-south-${coordinate}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[coordinate, streetY + 0.01, 0]}
          receiveShadow
          renderOrder={1}
        >
          <planeGeometry args={[18, 600]} />
          <meshStandardMaterial
            map={asphaltMaps.map}
            normalMap={asphaltMaps.normalMap}
            roughnessMap={asphaltMaps.roughnessMap}
            color="#22252a"
            roughness={1}
            metalness={0}
            envMapIntensity={0}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>,
        <mesh
          key={`road-east-west-${coordinate}`}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, streetY + 0.01, coordinate]}
          receiveShadow
          renderOrder={1}
        >
          <planeGeometry args={[600, 18]} />
          <meshStandardMaterial
            map={asphaltMaps.map}
            normalMap={asphaltMaps.normalMap}
            roughnessMap={asphaltMaps.roughnessMap}
            color="#22252a"
            roughness={1}
            metalness={0}
            envMapIntensity={0}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>,
      ])}
    </group>
  );
}

function CityGroundFallback() {
  const asphaltMaps = usePbrTextureSet("worn_asphalt", 120, 120, "arm");
  const lamps = [
    [-26, -36], [26, -36], [-62, 4], [62, 4],
    [-26, 36], [26, 36], [-62, 68], [62, 68],
  ];
  return (
    <group position={[0, -0.02, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        receiveShadow
        renderOrder={0}
      >
        <planeGeometry args={[600, 600]} />
        <meshStandardMaterial map={asphaltMaps.map} normalMap={asphaltMaps.normalMap} roughnessMap={asphaltMaps.roughnessMap} color="#22252a" roughness={1} metalness={0} envMapIntensity={0} />
      </mesh>
      {STREET_COORDINATES.flatMap((fixed) => [-1, 1].flatMap((side) => (
        CITY_BLOCK_RUNS.flatMap(([center, length], index) => [
          <mesh
            key={`sidewalk-h-${fixed}-${side}-${index}`}
            position={[center, 0.16, fixed + side * 11.05]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[length, 0.28, 4.1]} />
            <meshStandardMaterial color="#AEB4B5" roughness={0.78} metalness={0.02} />
          </mesh>,
          <mesh
            key={`sidewalk-v-${fixed}-${side}-${index}`}
            position={[fixed + side * 11.05, 0.16, center]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[4.1, 0.28, length]} />
            <meshStandardMaterial color="#AEB4B5" roughness={0.78} metalness={0.02} />
          </mesh>,
          <mesh
            key={`curb-h-${fixed}-${side}-${index}`}
            position={[center, 0.31, fixed + side * 9]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[length, 0.22, 0.28]} />
            <meshStandardMaterial color="#D4D8D7" roughness={0.72} />
          </mesh>,
          <mesh
            key={`curb-v-${fixed}-${side}-${index}`}
            position={[fixed + side * 9, 0.31, center]}
            receiveShadow
            castShadow
          >
            <boxGeometry args={[0.28, 0.22, length]} />
            <meshStandardMaterial color="#D4D8D7" roughness={0.72} />
          </mesh>,
        ])
      )))}
      <QuiverTreeSidewalks />
      {lamps.map(([x, z], index) => (
        <group key={`lamp-${index}`} position={[x, 0.28, z]}>
          <mesh position={[0, 2.15, 0]} castShadow>
            <cylinderGeometry args={[0.045, 0.065, 4.3, 8]} />
            <meshStandardMaterial color="#263238" metalness={0.72} roughness={0.32} />
          </mesh>
          <mesh position={[0.42, 4.28, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.045, 0.045, 0.9, 8]} />
            <meshStandardMaterial color="#263238" metalness={0.72} roughness={0.32} />
          </mesh>
          <mesh position={[0.86, 4.22, 0]} castShadow>
            <boxGeometry args={[0.52, 0.12, 0.28]} />
            <meshStandardMaterial color="#FFF8DC" emissive="#FFF8DC" emissiveIntensity={1.4} roughness={0.22} />
          </mesh>
        </group>
      ))}
      {[-30, 30].flatMap((x) => [-30, 30].map((z) => (
        <group key={`signal-${x}-${z}`} position={[x, 0.34, z]}>
          <mesh position={[0, 1.7, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 3.4, 8]} />
            <meshStandardMaterial color="#263238" metalness={0.7} roughness={0.34} />
          </mesh>
          <mesh position={[0, 3.2, 0]} castShadow>
            <boxGeometry args={[0.38, 0.82, 0.28]} />
            <meshStandardMaterial color="#111827" roughness={0.32} />
          </mesh>
          <mesh position={[0, 3.38, -0.16]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshStandardMaterial color="#EF4444" emissive="#EF4444" emissiveIntensity={1.8} />
          </mesh>
          <mesh position={[0, 3.07, -0.16]}>
            <sphereGeometry args={[0.09, 8, 8]} />
            <meshStandardMaterial color="#22C55E" emissive="#22C55E" emissiveIntensity={1.2} />
          </mesh>
        </group>
      )))}
    </group>
  );
}

function createLaneGeometry(lanes) {
  const positions = [];
  lanes.forEach(({ x, z, width, length }) => {
    const minX = x - width / 2;
    const maxX = x + width / 2;
    const minZ = z - length / 2;
    const maxZ = z + length / 2;
    const y = 0.008;
    positions.push(
      minX, y, minZ, minX, y, maxZ, maxX, y, maxZ,
      minX, y, minZ, maxX, y, maxZ, maxX, y, minZ,
    );
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createFixedStreetLanes() {
  const yellow = [];
  const white = [];
  const add = (target, x, z, width, length) => {
    target.push({ x, z, width, length });
  };

  STREET_COORDINATES.forEach((coordinate) => {
    [-0.18, 0.18].forEach((offset) => {
      add(yellow, coordinate + offset, 0, 0.14, 600);
      add(yellow, 0, coordinate + offset, 600, 0.14);
    });
    for (let along = -294; along <= 294; along += 12) {
      [-4.5, 4.5].forEach((offset) => {
        add(white, coordinate + offset, along, 0.14, 4);
        add(white, along, coordinate + offset, 4, 0.14);
      });
    }
    STREET_COORDINATES.forEach((crossing) => {
      for (let stripe = -3; stripe <= 3; stripe += 1) {
        add(white, crossing + stripe * 2, coordinate - 10, 0.6, 14);
        add(white, crossing + stripe * 2, coordinate + 10, 0.6, 14);
        add(white, coordinate - 10, crossing + stripe * 2, 14, 0.6);
        add(white, coordinate + 10, crossing + stripe * 2, 14, 0.6);
      }
    });
  });

  return [
    ...yellow.map((lane) => ({ ...lane, color: "#FACC15" })),
    ...white.map((lane) => ({ ...lane, color: "#F8FAFC" })),
  ];
}

function CityRoadLanes({ streetY }) {
  const lanes = useMemo(
    () => createFixedStreetLanes(),
    [],
  );
  const yellowGeometry = useMemo(
    () => createLaneGeometry(lanes.filter((lane) => lane.color === "#FACC15")),
    [lanes],
  );
  const whiteGeometry = useMemo(
    () => createLaneGeometry(lanes.filter((lane) => lane.color === "#F8FAFC")),
    [lanes],
  );
  useEffect(() => {
    cancelScheduledDisposal(yellowGeometry);
    cancelScheduledDisposal(whiteGeometry);
    return () => {
      scheduleDisposal(yellowGeometry, () => yellowGeometry.dispose());
      scheduleDisposal(whiteGeometry, () => whiteGeometry.dispose());
    };
  }, [whiteGeometry, yellowGeometry]);
  return (
    <group position={[0, streetY + 0.01, 0]}>
      {yellowGeometry.attributes.position.count > 0 && (
        <mesh geometry={yellowGeometry} renderOrder={3}>
          <meshBasicMaterial
            color="#FACC15"
            toneMapped={false}
            polygonOffset
            polygonOffsetFactor={-1}
            depthWrite={false}
          />
        </mesh>
      )}
      {whiteGeometry.attributes.position.count > 0 && (
        <mesh geometry={whiteGeometry} renderOrder={3}>
          <meshBasicMaterial
            color="#F8FAFC"
            toneMapped={false}
            polygonOffset
            polygonOffsetFactor={-1}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}

function CityWorld({ cityMeshes, streetLayout }) {
  return (
    <>
      <Cityscape cityMeshes={cityMeshes} />
      <CityGroundFallback />
      {streetLayout && (
        <>
          <CityRoadSurface streetY={streetLayout.streetY} />
          <CityRoadLanes streetY={streetLayout.streetY} />
        </>
      )}
    </>
  );
}

function CityCar({ controls, carRef, cityMeshes, onSpawnLocated }) {
  const car = useRef(null);
  const speed = useRef(0);
  const heading = useRef(0);
  const initialSpawnRef = useRef(null);
  const spawnInitialized = useRef(false);
  const physics = useMemo(() => ({
    carBounds: new THREE.Box3(),
    carSize: new THREE.Vector3(),
    carCenter: new THREE.Vector3(),
  }), []);
  const { scene } = useGLTF(CAR_MODEL_PATH);
  useEffect(() => {
    cancelScheduledDisposal(scene);
    return () => scheduleDisposal(scene, () => disposeObject3DResources(scene));
  }, [scene]);
  const model = useMemo(() => {
    const clone = scene.clone(true);
    const shadowMeshes = [];
    clone.traverse((node) => {
      if (node.name.toLowerCase().includes("shadow")) shadowMeshes.push(node);
    });
    shadowMeshes.forEach((node) => node.parent?.remove(node));
    clone.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(clone);
    const size = bounds.getSize(new THREE.Vector3());
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = 3.75 / Math.max(size.x, size.z);
    clone.position.set(-center.x, -bounds.min.y, -center.z);

    const heading = new THREE.Group();
    heading.rotation.y = Math.PI;
    heading.scale.setScalar(scale);
    heading.add(clone);
    heading.updateMatrixWorld(true);
    const scaledBounds = new THREE.Box3().setFromObject(heading);

    const wheels = [];
    clone.traverse((node) => {
      if (/^tire_001_R17\.\d+$/i.test(node.name)) wheels.push(node);
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    return { root: heading, wheels, groundOffset: -scaledBounds.min.y, bounds: scaledBounds };
  }, [scene]);

  useEffect(() => {
    if (spawnInitialized.current) return;
    const spawn = {
      x: 6.75,
      z: 0,
      surfaceY: 0.01,
      y: 0.01 + model.groundOffset,
      streetY: 0,
    };
    spawnInitialized.current = true;
    initialSpawnRef.current = spawn;
    car.current?.position.set(spawn.x, spawn.y, spawn.z);
    onSpawnLocated(spawn);
  }, [model, onSpawnLocated]);

  useFrame((_, delta) => {
    if (!car.current) return;
    const frameDelta = Math.min(delta, 1 / 30);
    const input = controls.current;
    const steer = input.keyboardSteer || input.touchSteer;
    if (!initialSpawnRef.current) return;
    if (input.resetCar) {
      input.resetCar = false;
      car.current.position.set(
        initialSpawnRef.current.x,
        initialSpawnRef.current.y,
        initialSpawnRef.current.z,
      );
      heading.current = 0;
      speed.current = 0;
    }
    const drift = input.drift;
    const maxSpeed = drift ? 54 : 34;
    const throttle = Number(input.keyboardForward || input.touchForward)
      - Number(input.keyboardReverse || input.touchReverse);
    if (throttle > 0) speed.current = Math.min(maxSpeed, speed.current + frameDelta * (drift ? 26 : 17));
    else if (throttle < 0) speed.current = Math.max(-12, speed.current - frameDelta * 22);
    else speed.current = THREE.MathUtils.damp(speed.current, 0, 1.2, frameDelta);

    const speedRatio = Math.max(
      THREE.MathUtils.clamp(Math.abs(speed.current) / 34, 0, 1),
      Math.abs(steer) > 0.01 ? 0.3 : 0,
    );
    heading.current -= steer * speedRatio * (drift ? 1.75 : 1.25) * frameDelta * Math.sign(speed.current || 1);
    const currentX = car.current.position.x;
    const currentY = car.current.position.y;
    const currentZ = car.current.position.z;
    const { carBounds, carSize, carCenter } = physics;
    model.bounds.getSize(carSize);
    model.bounds.getCenter(carCenter);
    const halfWidth = carSize.x / 2;
    const halfDepth = carSize.z / 2;
    const cosine = Math.cos(heading.current);
    const sine = Math.sin(heading.current);
    const extentX = Math.abs(cosine) * halfWidth + Math.abs(sine) * halfDepth;
    const extentZ = Math.abs(sine) * halfWidth + Math.abs(cosine) * halfDepth;
    let nextX = THREE.MathUtils.clamp(
      currentX - Math.sin(heading.current) * speed.current * frameDelta,
      -ROAD_GRID_EDGE + extentX,
      ROAD_GRID_EDGE - extentX,
    );
    let nextZ = THREE.MathUtils.clamp(
      currentZ - Math.cos(heading.current) * speed.current * frameDelta,
      -ROAD_GRID_EDGE + extentZ,
      ROAD_GRID_EDGE - extentZ,
    );

    if (!isWithinStreetGrid(nextX, nextZ, extentX, extentZ)) {
      if (isWithinStreetGrid(nextX, currentZ, extentX, extentZ)) {
        nextZ = currentZ;
      } else if (isWithinStreetGrid(currentX, nextZ, extentX, extentZ)) {
        nextX = currentX;
      } else {
        nextX = currentX;
        nextZ = currentZ;
      }
      speed.current = THREE.MathUtils.damp(speed.current, 0, 9, frameDelta);
    }

    setCarBounds(carBounds, carCenter, model.bounds, nextX, currentY, nextZ, heading.current, extentX, extentZ);
    if (cityMeshes.current.length && hasBuildingCollision(cityMeshes.current, carBounds)) {
      setCarBounds(carBounds, carCenter, model.bounds, nextX, currentY, currentZ, heading.current, extentX, extentZ);
      if (!hasBuildingCollision(cityMeshes.current, carBounds)) {
        nextZ = currentZ;
      } else {
        setCarBounds(carBounds, carCenter, model.bounds, currentX, currentY, nextZ, heading.current, extentX, extentZ);
        if (!hasBuildingCollision(cityMeshes.current, carBounds)) {
          nextX = currentX;
        } else {
          nextX = currentX;
          nextZ = currentZ;
        }
      }
      speed.current = THREE.MathUtils.damp(speed.current, 0, 9, frameDelta);
    }

    car.current.position.x = nextX;
    car.current.position.y = initialSpawnRef.current.y;
    car.current.position.z = nextZ;
    car.current.rotation.y = heading.current;
    car.current.rotation.z = THREE.MathUtils.damp(car.current.rotation.z, -steer * (drift ? 0.14 : 0.055), 7, frameDelta);
    input.speedMph = Math.round(Math.abs(speed.current) * 1.55);
    carRef.current = car.current;

    for (let index = 0; index < model.wheels.length; index += 1) {
      model.wheels[index].rotation.x -= speed.current * frameDelta * 1.6;
    }
  });
  return (
    <group ref={car}>
      <primitive object={model.root} />
    </group>
  );
}

function CarPlaceholder() {
  return (
    <group position={[0, 0.15, 0]}>
      <mesh position={[0, 0.38, 0]} castShadow>
        <boxGeometry args={[3.6, 0.65, 1.7]} />
        <meshStandardMaterial color="#A5F3FC" roughness={0.28} metalness={0.72} />
      </mesh>
      <mesh position={[-0.15, 0.86, 0]} castShadow>
        <boxGeometry args={[1.8, 0.52, 1.48]} />
        <meshStandardMaterial color="#172033" roughness={0.24} metalness={0.48} />
      </mesh>
      {[-1.05, 1.05].flatMap((x) => [-0.78, 0.78].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 0.12, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.38, 0.38, 0.22, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.72} />
        </mesh>
      )))}
    </group>
  );
}

function ChaseCamera({ carRef, controls, drone }) {
  const boom = useMemo(() => ({
    target: new THREE.Vector3(),
    ideal: new THREE.Vector3(),
  }), []);

  useFrame((state, delta) => {
    const car = carRef.current;
    if (drone || !car) return;
    const frameDelta = Math.min(delta, 1 / 30);
    const heading = car.rotation.y;
    const followDistance = 11;
    const { target, ideal } = boom;
    target.set(car.position.x, car.position.y + 1.3, car.position.z);
    ideal.set(
      car.position.x + Math.sin(heading) * followDistance + state.pointer.x * 0.4,
      car.position.y + 4 + state.pointer.y * 0.35,
      car.position.z + Math.cos(heading) * followDistance,
    );
    state.camera.position.lerp(ideal, 1 - Math.exp(-frameDelta * 3.6));
    state.camera.lookAt(
      car.position.x - Math.sin(heading) * 2,
      car.position.y + 1.1,
      car.position.z - Math.cos(heading) * 2,
    );
    if (state.camera instanceof THREE.PerspectiveCamera) {
      const targetFov = 48 + THREE.MathUtils.clamp(Math.abs(controls.current.speedMph) / 90, 0, 1) * 6;
      state.camera.fov = THREE.MathUtils.damp(state.camera.fov, targetFov, 4, frameDelta);
      state.camera.updateProjectionMatrix();
    }
  });
  return null;
}

function StudioScene({ controls, carRef, drone }) {
  const cityMeshes = useRef([]);
  const [streetLayout, setStreetLayout] = useState(null);
  const isActive = useDemoActive();

  return (
    <Canvas
      shadows
      frameloop={isActive ? "always" : "never"}
      camera={{ position: [0, 4.2, 12], near: 0.5, far: 450, fov: 48 }}
      dpr={1}
      gl={{
        antialias: false,
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1,
        powerPreference: "default",
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#CBD5E1");
        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = true;
      }}
    >
      <fog attach="fog" args={["#CBD5E1", 90, 280]} />
      <HDRIEnvironment />
      <hemisphereLight args={["#7DD3FC", "#334155", 0.9]} />
      <directionalLight
        position={[50, 80, 40]}
        intensity={3.2}
        color="#FFFBEB"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-60}
        shadow-camera-right={60}
        shadow-camera-top={60}
        shadow-camera-bottom={-60}
        shadow-bias={-0.0002}
      />
      <Suspense fallback={<CarPlaceholder />}>
        <CityWorld cityMeshes={cityMeshes} streetLayout={streetLayout} />
        <CityCar
          controls={controls}
          carRef={carRef}
          cityMeshes={cityMeshes}
          onSpawnLocated={setStreetLayout}
        />
      </Suspense>
      <ChaseCamera carRef={carRef} controls={controls} drone={drone} />
      <OrbitControls enabled={drone} enableDamping dampingFactor={0.08} minDistance={4} maxDistance={90} />
    </Canvas>
  );
}

function MobileDriveControls({ controls }) {
  const press = (control, value) => (event) => {
    event.preventDefault();
    controls.current[control] = value;
    if (event.currentTarget.setPointerCapture) {
      event.currentTarget.setPointerCapture(event.pointerId);
    }
  };
  const release = (control) => () => {
    controls.current[control] = control === "touchSteer" ? 0 : false;
  };
  const preventContextMenu = (event) => event.preventDefault();

  return (
    <div
      className="nocturne-mobile-controls"
      role="group"
      aria-label="Touch driving controls"
      onContextMenu={preventContextMenu}
    >
      <div className="nocturne-direction-pad" aria-label="Steering controls">
        <button
          className="nocturne-drive-control nocturne-direction-pad__left"
          type="button"
          aria-label="Steer left"
          onPointerDown={press("touchSteer", -1)}
          onPointerUp={release("touchSteer")}
          onPointerCancel={release("touchSteer")}
          onLostPointerCapture={release("touchSteer")}
          onContextMenu={preventContextMenu}
        >←</button>
        <button
          className="nocturne-drive-control nocturne-direction-pad__right"
          type="button"
          aria-label="Steer right"
          onPointerDown={press("touchSteer", 1)}
          onPointerUp={release("touchSteer")}
          onPointerCancel={release("touchSteer")}
          onLostPointerCapture={release("touchSteer")}
          onContextMenu={preventContextMenu}
        >→</button>
      </div>
      <div className="nocturne-pedal-bank" aria-label="Drive pedals">
        <button
          className="nocturne-pedal nocturne-pedal--reverse"
          type="button"
          aria-label="Reverse"
          onPointerDown={press("touchReverse", true)}
          onPointerUp={release("touchReverse")}
          onPointerCancel={release("touchReverse")}
          onLostPointerCapture={release("touchReverse")}
          onContextMenu={preventContextMenu}
        >
          <span>R</span>
        </button>
        <button
          className="nocturne-pedal nocturne-pedal--gas"
          type="button"
          aria-label="Gas forward"
          onPointerDown={press("touchForward", true)}
          onPointerUp={release("touchForward")}
          onPointerCancel={release("touchForward")}
          onLostPointerCapture={release("touchForward")}
          onContextMenu={preventContextMenu}
        >
          <span>GAS</span>
        </button>
      </div>
    </div>
  );
}

function CityLoading() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div className="nocturne-loading" role="status">
      <span>LOADING MIAMI CITY</span>
      <strong>{Math.round(progress)}%</strong>
      <div><i style={{ width: `${progress}%` }} /></div>
    </div>
  );
}

export default function NocturneStudioSite() {
  const carRef = useRef(null);
  const controls = useRef({
    keyboardSteer: 0,
    touchSteer: 0,
    keyboardForward: false,
    keyboardReverse: false,
    touchForward: false,
    touchReverse: false,
    drift: false,
    resetCar: false,
    speedMph: 0,
  });
  const [drone, setDrone] = useState(false);
  const [speedMph, setSpeedMph] = useState(0);
  useEffect(() => {
    if (gltfCacheClearTimer !== null) {
      window.clearTimeout(gltfCacheClearTimer);
      gltfCacheClearTimer = null;
    }
    return () => {
      gltfCacheClearTimer = window.setTimeout(() => {
        gltfCacheClearTimer = null;
        useGLTF.clear(CITY_PACK_PATH);
        useGLTF.clear(CAR_MODEL_PATH);
      }, 0);
    };
  }, []);

  useEffect(() => {
    const pressedKeys = new Set();
    const driveKeys = new Set([
      "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown",
      "KeyA", "KeyD", "KeyS", "KeyW", "Space",
    ]);
    const syncKeys = () => {
      controls.current.keyboardSteer =
        Number(pressedKeys.has("ArrowRight") || pressedKeys.has("KeyD"))
        - Number(pressedKeys.has("ArrowLeft") || pressedKeys.has("KeyA"));
      controls.current.keyboardForward = pressedKeys.has("ArrowUp") || pressedKeys.has("KeyW");
      controls.current.keyboardReverse = pressedKeys.has("ArrowDown") || pressedKeys.has("KeyS");
      controls.current.drift = pressedKeys.has("Space");
    };
    const onKeyDown = (event) => {
      if (!driveKeys.has(event.code)) return;
      if (event.target instanceof HTMLElement && event.target.closest("input,textarea,select,[contenteditable='true']")) return;
      event.preventDefault();
      pressedKeys.add(event.code);
      syncKeys();
    };
    const onKeyUp = (event) => {
      if (!driveKeys.has(event.code)) return;
      pressedKeys.delete(event.code);
      syncKeys();
    };
    const onBlur = () => {
      pressedKeys.clear();
      controls.current.touchSteer = 0;
      controls.current.touchForward = false;
      controls.current.touchReverse = false;
      controls.current.drift = false;
      syncKeys();
    };

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      onBlur();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const currentSpeed = controls.current.speedMph;
      setSpeedMph((previousSpeed) => (
        previousSpeed === currentSpeed ? previousSpeed : currentSpeed
      ));
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <DemoStage
        className="nocturne-demo"
        title="City Drive"
        description="Take the wheel through a sunlit Miami streetscape with a responsive chase camera."
        controls={(
          <>
            <div className="nocturne-speed-readout" aria-live="polite">
              <strong>{speedMph}</strong><span>mph</span>
            </div>
            <p className="nocturne-drive-hint">WASD or arrow keys to drive</p>
            <button className="demo-control-button" type="button" onClick={() => { controls.current.resetCar = true; }}>
              Reset car to street
            </button>
            <div className="demo-segmented-control" role="group" aria-label="Camera view">
              <button type="button" className={!drone ? "is-selected" : ""} aria-pressed={!drone} onClick={() => setDrone(false)}>
                Chase
              </button>
              <button type="button" className={drone ? "is-selected" : ""} aria-pressed={drone} onClick={() => setDrone(true)}>
                Free orbit
              </button>
            </div>
          </>
        )}
      >
        <>
          <StudioScene controls={controls} carRef={carRef} drone={drone} />
          <CityLoading />
        </>
      </DemoStage>
      <MobileDriveControls controls={controls} />
    </>
  );
}

useGLTF.preload(CITY_PACK_PATH);
useGLTF.preload(CAR_MODEL_PATH);
useGLTF.preload(TREE_MODEL_PATH);
