import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox, useProgress } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useElementVisibility } from "../components/DemoStage.jsx";
import { HDRIEnvironment, usePbrTextureSet } from "../components/SceneAssets.jsx";

const pendingTextureDisposals = new WeakMap();
const houseModelLoads = new Map();
const furnitureModelPaths = [
  "/models/modern_wooden_cabinet/modern_wooden_cabinet_1k.gltf",
  "/models/potted_plant_04/potted_plant_04_1k.gltf",
  "/models/ceramic_vase_02/ceramic_vase_02_1k.gltf",
  "/models/standing_picture_frame_01/standing_picture_frame_01_1k.gltf",
  "/models/wall_clock/wall_clock_1k.gltf",
  "/models/sofa_01/Sofa_01_1k.gltf",
  "/models/dining_table_01/dining_table_1k.gltf",
  "/models/painted_wooden_chair_01/painted_wooden_chair_01_1k.gltf",
  "/models/metal_stool_01/metal_stool_01_1k.gltf",
  "/models/electric_stove/electric_stove_1k.gltf",
];
const perimeterTrees = [
  { position: [-19, -0.18, -17], height: 8.4, rotationY: 0.25 },
  { position: [18, -0.18, -16], height: 7.4, rotationY: 5.2 },
  { position: [-20, -0.18, -6], height: 7.8, rotationY: 2.8 },
  { position: [20, -0.18, -2], height: 8.6, rotationY: 0.9 },
];

function loadHouseGltf(url) {
  let load = houseModelLoads.get(url);
  if (!load) {
    load = new GLTFLoader().loadAsync(url);
    houseModelLoads.set(url, load);
    load.catch(() => houseModelLoads.delete(url));
  }
  return load;
}

function disposeCachedHouseModels() {
  const pendingLoads = [...houseModelLoads.values()];
  houseModelLoads.clear();
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  Promise.all(pendingLoads.map((load) => load.then(
    (gltf) => ({ gltf }),
    (error) => ({ error }),
  ))).then((results) => {
    results.forEach((result) => {
      if (result.error) {
        console.error("Unable to release cached house model resources.", result.error);
        return;
      }
      const { gltf } = result;
      gltf.scenes.forEach((scene) => {
        scene.traverse((node) => {
          if (!node.isMesh) return;
          geometries.add(node.geometry);
          const meshMaterials = Array.isArray(node.material) ? node.material : [node.material];
          meshMaterials.forEach((material) => {
            if (!material) return;
            materials.add(material);
            Object.values(material).forEach((value) => {
              if (value?.isTexture) textures.add(value);
            });
          });
        });
      });
    });
    geometries.forEach((geometry) => geometry.dispose());
    textures.forEach((texture) => texture.dispose());
    materials.forEach((material) => material.dispose());
  });
}

async function loadGroundedModel(url, {
  targetHeight,
  targetSize,
  position,
  rotationY = 0,
  surfaceY = position[1],
}) {
  const gltf = await loadHouseGltf(url);
  const model = gltf.scene.clone(true);
  model.traverse((node) => {
    if (!node.isMesh) return;
    node.castShadow = true;
    node.receiveShadow = true;
  });

  model.position.set(0, 0, 0);
  model.rotation.y = rotationY;
  model.updateMatrixWorld(true);
  const initialBounds = new THREE.Box3().setFromObject(model);
  const size = initialBounds.getSize(new THREE.Vector3());
  if (!Number.isFinite(size.y) || size.y <= 0) {
    throw new Error(`The model at ${url} has no measurable height.`);
  }

  const uniformScale = targetHeight / size.y;
  model.scale.set(
    targetSize?.width ? targetSize.width / size.x : uniformScale,
    targetSize?.height ? targetSize.height / size.y : uniformScale,
    targetSize?.depth ? targetSize.depth / size.z : uniformScale,
  );
  if (url === "/models/dining_table_01/dining_table_1k.gltf") {
    model.traverse((node) => {
      if (node.name === "dining_table_cloth") node.position.y += 0.005 / model.scale.y;
    });
  }
  model.updateMatrixWorld(true);
  const scaledBounds = new THREE.Box3().setFromObject(model);
  model.position.set(position[0], surfaceY - scaledBounds.min.y, position[2]);
  model.updateMatrixWorld(true);
  return model;
}

function colorDistanceSquared(first, second) {
  const red = first.r - second.r;
  const green = first.g - second.g;
  const blue = first.b - second.b;
  return red * red + green * green + blue * blue;
}

function GroundedModel({
  url,
  targetHeight,
  targetSize,
  position,
  rotationY = 0,
  surfaceY,
  customizeMaterials = false,
  materialRole,
  materialColor,
  materialRoughness,
  materialMetalness,
}) {
  const [model, setModel] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const customizedMaterials = useRef(new Set());
  const targetColor = useMemo(
    () => new THREE.Color(materialColor ?? "#ffffff"),
    [materialColor],
  );

  useEffect(() => () => {
    customizedMaterials.current.forEach((material) => material.dispose());
    customizedMaterials.current.clear();
  }, []);

  useEffect(() => {
    let active = true;
    setModel(null);
    setLoadError(null);
    loadGroundedModel(url, { targetHeight, targetSize, position, rotationY, surfaceY })
      .then((loadedModel) => {
        if (!active) return;
        if (customizeMaterials || materialRole) {
          loadedModel.traverse((node) => {
            if (!node.isMesh) return;
            if (materialRole) node.userData.role = materialRole;
            if (customizeMaterials) {
              const cloneMaterial = (material) => {
                const clone = material.clone();
                customizedMaterials.current.add(clone);
                if (materialRole) clone.userData.role = materialRole;
                return clone;
              };
              node.material = Array.isArray(node.material)
                ? node.material.map(cloneMaterial)
                : cloneMaterial(node.material);
            } else if (materialRole) {
              const materials = Array.isArray(node.material) ? node.material : [node.material];
              materials.forEach((material) => {
                if (material) material.userData.role = materialRole;
              });
            }
          });
        }
        setModel(loadedModel);
      })
      .catch((error) => {
        if (active) {
          setLoadError(error);
          console.error(`Unable to load house model "${url}".`, error);
        }
      });
    return () => {
      active = false;
    };
  }, [
    customizeMaterials,
    materialRole,
    position[0],
    position[1],
    position[2],
    rotationY,
    surfaceY,
    targetHeight,
    targetSize?.depth,
    targetSize?.height,
    targetSize?.width,
    url,
  ]);

  useFrame((_, delta) => {
    if (!model || !customizeMaterials || !materialColor) return;
    const amount = 1 - Math.exp(-delta * 6);
    let transitioning = false;
    customizedMaterials.current.forEach((material) => {
      if (!material.color) return;
      if (!material.userData.houseColorInitialized) {
        material.color.copy(targetColor);
        material.userData.houseColorInitialized = true;
      } else if (colorDistanceSquared(material.color, targetColor) > 0.000004) {
        material.color.lerp(targetColor, amount);
        transitioning = true;
      }
      if (materialRoughness !== undefined && Math.abs(material.roughness - materialRoughness) > 0.001) {
        material.roughness = THREE.MathUtils.damp(material.roughness, materialRoughness, 6, delta);
        transitioning = true;
      }
      if (materialMetalness !== undefined && Math.abs(material.metalness - materialMetalness) > 0.001) {
        material.metalness = THREE.MathUtils.damp(material.metalness, materialMetalness, 6, delta);
        transitioning = true;
      }
    });
    if (transitioning) _.invalidate();
  });

  if (loadError || !model) return null;
  return <primitive object={model} dispose={null} />;
}

function InstancedLandscapeTrees() {
  const [treeMeshes, setTreeMeshes] = useState([]);

  useEffect(() => {
    let active = true;
    const geometries = [];

    loadHouseGltf("/models/tree_small_02/tree_small_02_1k.gltf")
      .then((gltf) => {
        if (!active) return;
        gltf.scene.updateMatrixWorld(true);
        const sourceMeshes = [];
        gltf.scene.traverse((node) => {
          if (node.isMesh) sourceMeshes.push(node);
        });
        if (sourceMeshes.length === 0) {
          throw new Error("The landscape tree model contains no meshes.");
        }

        const instances = sourceMeshes.map((source) => {
          const geometry = source.geometry.clone();
          geometry.applyMatrix4(source.matrixWorld);
          geometry.computeBoundingBox();
          const bounds = geometry.boundingBox;
          const size = bounds.getSize(new THREE.Vector3());
          if (!Number.isFinite(size.y) || size.y <= 0) {
            geometry.dispose();
            throw new Error("The landscape tree model has no measurable height.");
          }
          geometries.push(geometry);

          const instancedMesh = new THREE.InstancedMesh(
            geometry,
            source.material,
            perimeterTrees.length,
          );
          const transform = new THREE.Object3D();
          perimeterTrees.forEach((tree, index) => {
            const scale = tree.height / size.y;
            transform.position.set(
              tree.position[0],
              tree.position[1] - bounds.min.y * scale,
              tree.position[2],
            );
            transform.rotation.set(0, tree.rotationY, 0);
            transform.scale.setScalar(scale);
            transform.updateMatrix();
            instancedMesh.setMatrixAt(index, transform.matrix);
          });
          instancedMesh.instanceMatrix.needsUpdate = true;
          instancedMesh.computeBoundingSphere();
          instancedMesh.castShadow = false;
          instancedMesh.receiveShadow = false;
          instancedMesh.name = `instanced-landscape-${source.name}`;
          return instancedMesh;
        });

        if (!active) {
          geometries.forEach((geometry) => geometry.dispose());
          return;
        }
        setTreeMeshes(instances);
      })
      .catch((error) => {
        if (active) console.error("Unable to load perimeter tree models.", error);
      });

    return () => {
      active = false;
      geometries.forEach((geometry) => geometry.dispose());
    };
  }, []);

  return (
    <group name="perimeter-trees">
      {treeMeshes.map((treeMesh) => (
        <primitive key={treeMesh.uuid} object={treeMesh} dispose={null} />
      ))}
    </group>
  );
}

function InstancedForestBackdrop() {
  const invalidate = useThree((state) => state.invalidate);
  const treeCount = 48;
  const trees = useMemo(() => Array.from({ length: treeCount }, (_, index) => {
    const row = Math.floor(index / 24);
    const column = index % 24;
    const jitter = Math.sin(index * 12.9898) * 0.5 + 0.5;
    const stagger = row === 1 ? 1.8 : 0;
    return {
      x: THREE.MathUtils.clamp(
        -45 + column * (90 / 23) + stagger + (jitter - 0.5) * 1.2,
        -45,
        45,
      ),
      z: row === 0 ? -27 - jitter * 2 : -40 - jitter * 5,
      scale: 0.8 + (Math.sin(index * 7.123) * 0.5 + 0.5) * 0.7,
      rotation: jitter * Math.PI * 2,
      palette: index % 3,
    };
  }), []);
  const palettes = useMemo(() => ["#23421b", "#2e5424", "#1b3615"].map((color) => new THREE.Color(color)), []);
  const trunkGeometry = useMemo(() => new THREE.CylinderGeometry(0.16, 0.25, 2.8, 7), []);
  const canopyGeometries = useMemo(() => [
    new THREE.ConeGeometry(2.35, 3.8, 7),
    new THREE.ConeGeometry(1.85, 3.3, 7),
    new THREE.ConeGeometry(1.35, 2.8, 7),
  ], []);
  const trunkMaterial = useMemo(() => new THREE.MeshStandardMaterial({ color: "#493b2d", roughness: 1 }), []);
  const canopyMaterial = useMemo(() => new THREE.MeshStandardMaterial({ roughness: 1 }), []);
  const trunkMesh = useRef(null);
  const canopyMeshes = useRef([]);
  const transform = useMemo(() => new THREE.Object3D(), []);

  useEffect(() => {
    const applyInstances = (mesh, tier = -1) => {
      if (!mesh) return;
      trees.forEach((tree, index) => {
        const offsetY = tier < 0 ? 1.4 : [3.15, 4.85, 6.35][tier];
        transform.position.set(tree.x, -0.18 + offsetY * tree.scale, tree.z);
        transform.rotation.set(0, tree.rotation, 0);
        transform.scale.setScalar(tree.scale);
        transform.updateMatrix();
        mesh.setMatrixAt(index, transform.matrix);
        if (tier >= 0) mesh.setColorAt(index, palettes[tree.palette]);
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.castShadow = false;
      mesh.receiveShadow = false;
    };

    applyInstances(trunkMesh.current);
    canopyMeshes.current.forEach((mesh, tier) => applyInstances(mesh, tier));
    invalidate();
  }, [invalidate, palettes, transform, trees]);

  return (
    <group name="instanced-forest-backdrop">
      <instancedMesh ref={trunkMesh} args={[trunkGeometry, trunkMaterial, treeCount]} />
      {canopyGeometries.map((geometry, tier) => (
        <instancedMesh
          key={`forest-canopy-tier-${tier}`}
          ref={(mesh) => { canopyMeshes.current[tier] = mesh; }}
          args={[geometry, canopyMaterial, treeCount]}
        />
      ))}
    </group>
  );
}

function SmoothStandardMaterial({ color, roughness, metalness = 0, role, ...properties }) {
  const materialRef = useRef(null);
  const targetColor = useMemo(() => new THREE.Color(color), [color]);

  useLayoutEffect(() => {
    const material = materialRef.current;
    if (!material) return;
    if (role) material.userData.role = role;
    if (material.userData.houseColorInitialized) return;
    material.color.copy(targetColor);
    material.roughness = roughness;
    material.metalness = metalness;
    material.userData.houseColorInitialized = true;
  }, []);

  useFrame((state, delta) => {
    const material = materialRef.current;
    if (!material) return;
    const amount = 1 - Math.exp(-delta * 6);
    let transitioning = false;
    if (colorDistanceSquared(material.color, targetColor) > 0.000004) {
      material.color.lerp(targetColor, amount);
      transitioning = true;
    }
    if (Math.abs(material.roughness - roughness) > 0.001) {
      material.roughness = THREE.MathUtils.damp(material.roughness, roughness, 6, delta);
      transitioning = true;
    }
    if (Math.abs(material.metalness - metalness) > 0.001) {
      material.metalness = THREE.MathUtils.damp(material.metalness, metalness, 6, delta);
      transitioning = true;
    }
    if (transitioning) state.invalidate();
  });

  return (
    <meshStandardMaterial
      ref={materialRef}
      userData={role ? { role } : undefined}
      {...properties}
    />
  );
}

function scheduleTextureDisposal(texture) {
  const pending = pendingTextureDisposals.get(texture);
  if (pending) window.clearTimeout(pending);
  const timer = window.setTimeout(() => {
    if (pendingTextureDisposals.get(texture) !== timer) return;
    pendingTextureDisposals.delete(texture);
    texture.dispose();
  }, 0);
  pendingTextureDisposals.set(texture, timer);
}

function cancelTextureDisposal(texture) {
  const pending = pendingTextureDisposals.get(texture);
  if (!pending) return;
  window.clearTimeout(pending);
  pendingTextureDisposals.delete(texture);
}

const sofaFinishes = [
  { name: "Warm Cream", color: "#e7dfd2" },
  { name: "Charcoal Slate", color: "#3d4348" },
  { name: "Terracotta", color: "#b5654d" },
  { name: "Olive Sage", color: "#747b5e" },
];

const finishCategories = [
  { id: "sofa", label: "Sofa upholstery", finishes: sofaFinishes },
  {
    id: "timber",
    label: "Dining chairs & table wood",
    finishes: [
      { name: "Smoked Walnut", color: "#4b3428" },
      { name: "Natural Cedar", color: "#9b6844" },
      { name: "White Oak", color: "#c4a982" },
      { name: "Matte Espresso", color: "#272320" },
    ],
  },
  {
    id: "concrete",
    label: "Architectural concrete",
    finishes: [
      { name: "Warm Limestone", color: "#d9cfc1" },
      { name: "Raw Desert Concrete", color: "#9e9a93" },
      { name: "Sandstone", color: "#c9ae8c" },
    ],
  },
  {
    id: "accent",
    label: "Area rugs",
    finishes: [
      { name: "Warm Sand", color: "#cdbda6" },
      { name: "Terracotta Clay", color: "#ae624b" },
      { name: "Deep Charcoal", color: "#3d4145" },
      { name: "Natural Jute", color: "#9c815b" },
    ],
  },
  {
    id: "metalFrames",
    label: "Exterior roof & window frames",
    finishes: [
      { name: "Charcoal Metal", color: "#2b2e33" },
      { name: "Matte Black", color: "#18191b" },
      { name: "Warm Bronze", color: "#4a3c31" },
    ],
  },
];

const colorSchemes = [
  {
    id: "desert-limestone",
    name: "Desert Limestone",
    colors: {
      concrete: "#d9cfc1",
      timber: "#5c3d28",
      sofa: "#d8cfc2",
      accent: "#b5654d",
      metalFrames: "#181a1d",
    },
    materials: {
      concrete: { roughness: 0.88, metalness: 0.01 },
      timber: { roughness: 0.62, metalness: 0.02 },
      sofa: { roughness: 0.9, metalness: 0.01 },
      accent: { roughness: 0.94, metalness: 0 },
      metalFrames: { roughness: 0.55, metalness: 0.62 },
    },
  },
  {
    id: "warm-minimalist",
    name: "Warm Minimalist",
    colors: {
      concrete: "#ebe7e0",
      timber: "#b89772",
      sofa: "#cfc5b4",
      accent: "#6b745c",
      metalFrames: "#6d665c",
    },
    materials: {
      concrete: { roughness: 0.84, metalness: 0 },
      timber: { roughness: 0.64, metalness: 0.01 },
      sofa: { roughness: 0.92, metalness: 0 },
      accent: { roughness: 0.94, metalness: 0 },
      metalFrames: { roughness: 0.31, metalness: 0.42 },
    },
  },
  {
    id: "obsidian-modern",
    name: "Obsidian Modern",
    colors: {
      concrete: "#383a3e",
      timber: "#26211d",
      sofa: "#474b52",
      accent: "#8c6d46",
      metalFrames: "#25292d",
    },
    materials: {
      concrete: { roughness: 0.78, metalness: 0.08 },
      timber: { roughness: 0.54, metalness: 0.04 },
      sofa: { roughness: 0.88, metalness: 0.01 },
      accent: { roughness: 0.84, metalness: 0.12 },
      metalFrames: { roughness: 0.22, metalness: 0.86 },
    },
  },
  {
    id: "sonoran-terracotta",
    name: "Sonoran Terracotta",
    colors: {
      concrete: "#cfa888",
      timber: "#7a492e",
      sofa: "#e5dfd5",
      accent: "#9e4732",
      metalFrames: "#6f4a35",
    },
    materials: {
      concrete: { roughness: 0.9, metalness: 0 },
      timber: { roughness: 0.65, metalness: 0.02 },
      sofa: { roughness: 0.94, metalness: 0 },
      accent: { roughness: 0.93, metalness: 0 },
      metalFrames: { roughness: 0.34, metalness: 0.58 },
    },
  },
];

const initialFurniture = {
  seating: "sectional",
  cabinet: true,
  plant: true,
  decor: true,
  stools: true,
  patio: true,
};

const cameraPath = [
  { at: 0, position: [-14, 2.5, 24], look: [0, 2.5, 0] },
  { at: 0.18, position: [12, 6.2, 14], look: [0, 4.4, 0] },
  { at: 0.34, position: [4.5, 3.1, 6.3], look: [0, 1.7, -1] },
  { at: 0.46, position: [1.2, 2.5, 1.1], look: [0, 1.7, -2] },
  { at: 0.55, position: [-4, 2.8, 3.2], look: [0, 2, 0] },
  { at: 0.65, position: [0, 4.5, 10], look: [0, 4.2, 0] },
  { at: 1, position: [0, 4.5, 10], look: [0, 4.2, 0] },
];

const roomShots = [
  { id: "exterior", name: "Exterior", position: [-14, 2.5, 24], look: [0, 2.5, 0] },
  { id: "living", name: "Living room", position: [0.6, 4.2, 7.2], look: [-3.2, 1.05, -0.55] },
  { id: "tv", name: "TV area", position: [-0.5, 2.5, 1.2], look: [-2.8, 1.7, -4.3] },
  { id: "dining", name: "Dining room", position: [5.1, 2.7, 1.7], look: [2.1, 1.1, -1.2] },
  { id: "kitchen", name: "Kitchen", position: [5.62, 3.4, 7], look: [5.62, 1.55, 0.95] },
  { id: "bedroom", name: "Bedroom", position: [-10.5, 7.2, -1.6], look: [-2.65, 5.45, 0.25] },
  { id: "bathroom", name: "Bathroom", position: [10, 6.6, 9.5], look: [5.45, 5.6, 1.65] },
];

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function SinglePassGlassMaterial({ opacity = 0.18, roughness = 0.1, metalness = 0.8 }) {
  return (
    <meshStandardMaterial
      color="#E9F1EF"
      transparent
      opacity={opacity}
      roughness={roughness}
      metalness={metalness}
      depthWrite={false}
      side={THREE.DoubleSide}
    />
  );
}

function pathPoint(progress, key, target) {
  let start = cameraPath[0];
  let end = cameraPath[cameraPath.length - 1];
  for (let index = 0; index < cameraPath.length - 1; index += 1) {
    if (progress <= cameraPath[index + 1].at) {
      start = cameraPath[index];
      end = cameraPath[index + 1];
      break;
    }
  }
  const amount = clamp((progress - start.at) / Math.max(0.0001, end.at - start.at));
  target.set(
    THREE.MathUtils.lerp(start[key][0], end[key][0], amount),
    THREE.MathUtils.lerp(start[key][1], end[key][1], amount),
    THREE.MathUtils.lerp(start[key][2], end[key][2], amount),
  );
  return target;
}

function HouseCamera({ targetProgress, tourRoom, tourAnimating, controlsRef, onTourComplete }) {
  const desiredPosition = useMemo(() => new THREE.Vector3(), []);
  const desiredLook = useMemo(() => new THREE.Vector3(), []);
  const parallax = useMemo(() => new THREE.Vector3(), []);
  const currentLook = useMemo(() => new THREE.Vector3(0, 2.5, 0), []);
  const activeTourId = useRef(null);
  const completed = useRef(false);

  useFrame((state, delta) => {
    if (tourRoom) {
      if (!tourAnimating) {
        if (controlsRef.current) currentLook.copy(controlsRef.current.target);
        activeTourId.current = tourRoom.id;
        completed.current = false;
        return;
      }
      if (activeTourId.current !== tourRoom.id) {
        activeTourId.current = tourRoom.id;
        completed.current = false;
      }
      const easing = 1 - Math.exp(-delta * 2.4);
      desiredPosition.set(...tourRoom.position);
      desiredLook.set(...tourRoom.look);
      state.camera.position.lerp(desiredPosition, easing);
      currentLook.lerp(desiredLook, easing);
      state.camera.lookAt(currentLook);
      if (!completed.current
        && state.camera.position.distanceToSquared(desiredPosition) < 0.0025
        && currentLook.distanceToSquared(desiredLook) < 0.0025) {
        state.camera.position.copy(desiredPosition);
        currentLook.copy(desiredLook);
        state.camera.lookAt(currentLook);
        controlsRef.current?.target.copy(desiredLook);
        controlsRef.current?.update();
        completed.current = true;
        onTourComplete();
      } else {
        state.invalidate();
      }
      return;
    }
    activeTourId.current = null;
    completed.current = false;
    const progress = targetProgress.current;
    pathPoint(progress, "position", desiredPosition);
    pathPoint(progress, "look", desiredLook);
    if (progress > 0) {
      parallax.set(state.pointer.x * 0.24, state.pointer.y * 0.12, 0);
      desiredPosition.add(parallax);
    }
    state.camera.position.lerp(desiredPosition, 1 - Math.exp(-delta * 5));
    state.camera.lookAt(desiredLook);
    currentLook.copy(desiredLook);
    if (state.camera.position.distanceToSquared(desiredPosition) > 0.0001) {
      state.invalidate();
    }
  });

  return null;
}

function StaticShadowMap({ refreshKey }) {
  const { gl } = useThree();
  const { active } = useProgress();

  useEffect(() => {
    if (active) {
      gl.shadowMap.autoUpdate = true;
      return;
    }

    gl.shadowMap.needsUpdate = true;
    gl.shadowMap.autoUpdate = false;
  }, [active, gl, refreshKey]);

  return null;
}

function DampedProgress({ source, target }) {
  useFrame((state, delta) => {
    target.current = THREE.MathUtils.lerp(
      target.current,
      source.current,
      1 - Math.exp(-delta * 5),
    );
    if (Math.abs(source.current - target.current) > 0.0001) state.invalidate();
  });
  return null;
}

function createTimberTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the procedural timber texture.");
  const random = (() => {
    let seed = 0xC0FFEE;
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  const gradient = context.createLinearGradient(0, 0, 0, canvas.height);
  gradient.addColorStop(0, "#503728");
  gradient.addColorStop(0.5, "#79563e");
  gradient.addColorStop(1, "#503728");
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 720; index += 1) {
    const y = random() * canvas.height;
    const drift = random() * 12 - 6;
    context.beginPath();
    context.moveTo(0, y);
    context.bezierCurveTo(170, y + drift, 340, y - drift, canvas.width, y + drift * 0.45);
    context.strokeStyle = random() > 0.62 ? "rgba(224,184,137,0.13)" : "rgba(25,17,13,0.18)";
    context.lineWidth = random() * 1.5 + 0.25;
    context.stroke();
  }
  [[128, 82], [382, 192]].forEach(([x, y]) => {
    context.save();
    context.translate(x, y);
    context.scale(1.8, 0.55);
    for (let ring = 0; ring < 5; ring += 1) {
      context.beginPath();
      context.ellipse(0, 0, 3 + ring * 4, 2 + ring * 3, 0, 0, Math.PI * 2);
      context.strokeStyle = `rgba(31,20,14,${0.35 - ring * 0.035})`;
      context.lineWidth = 1.2;
      context.stroke();
    }
    context.restore();
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createConcreteTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Unable to create the procedural concrete texture.");
  const random = (() => {
    let seed = 0xB04D;
    return () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  })();
  context.fillStyle = "#b8b1a6";
  context.fillRect(0, 0, canvas.width, canvas.height);
  for (let index = 0; index < 4200; index += 1) {
    const shade = random() > 0.5 ? 255 : 38;
    context.fillStyle = `rgba(${shade},${shade},${shade},${random() * 0.1})`;
    context.fillRect(random() * canvas.width, random() * canvas.height, random() * 2 + 0.4, random() * 2 + 0.4);
  }
  for (let y = 24; y < canvas.height; y += 46) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(canvas.width, y + random() * 2 - 1);
    context.strokeStyle = "rgba(59,52,45,0.12)";
    context.lineWidth = 1;
    context.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function PoolWater({ normalMap }) {
  const material = useRef(null);
  const water = useRef(null);
  const frustum = useMemo(() => new THREE.Frustum(), []);
  const viewProjection = useMemo(() => new THREE.Matrix4(), []);

  useFrame((state, delta) => {
    if (!material.current?.normalMap || !water.current) return;
    state.camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    if (!frustum.intersectsObject(water.current)) return;
    material.current.normalMap.offset.x += delta * 0.014;
    material.current.normalMap.offset.y -= delta * 0.009;
    state.invalidate();
  });

  return (
    <mesh ref={water} position={[0, 0.108, 7.15]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[9.05, 1.68]} />
      <meshStandardMaterial
        ref={material}
        color="#1b4d5c"
        normalMap={normalMap}
        normalScale={[0.2, 0.2]}
        metalness={0.1}
        roughness={0.08}
        transparent
        opacity={0.78}
        depthWrite={false}
      />
    </mesh>
  );
}

function PatioPavers({ maps, concreteFinish }) {
  const pavers = useRef(null);
  const positions = useMemo(() => {
    const tiles = [];
    for (let x = -7.1; x <= 7.1; x += 1.02) {
      for (let z = 5.35; z <= 12.5; z += 0.92) {
        if (Math.abs(x) < 5.05 && z > 5.85 && z < 8.42) continue;
        tiles.push([x, -0.12, z]);
      }
    }
    return tiles;
  }, []);

  useLayoutEffect(() => {
    if (!pavers.current) return;
    const tile = new THREE.Object3D();
    positions.forEach((position, index) => {
      tile.position.set(...position);
      tile.updateMatrix();
      pavers.current.setMatrixAt(index, tile.matrix);
    });
    pavers.current.instanceMatrix.needsUpdate = true;
    pavers.current.computeBoundingSphere();
  }, [positions]);

  return (
    <instancedMesh ref={pavers} args={[undefined, undefined, positions.length]} castShadow receiveShadow>
      <boxGeometry args={[0.96, 0.12, 0.86]} />
      <SmoothStandardMaterial
        map={maps.map}
        normalMap={maps.normalMap}
        roughnessMap={maps.roughnessMap}
        {...concreteFinish}
      />
    </instancedMesh>
  );
}

function CoffeeTable({ position, materialFinish }) {
  return (
    <group position={position} name="living-room-coffee-table">
      <RoundedBox position={[0, 0.4, 0]} args={[1.55, 0.09, 0.92]} radius={0.08} smoothness={4} castShadow receiveShadow>
        <SmoothStandardMaterial {...materialFinish} />
      </RoundedBox>
      {[-0.56, 0.56].flatMap((x) => [-0.3, 0.3].map((z) => (
        <mesh key={`coffee-table-leg-${x}-${z}`} position={[x, 0.19, z]} castShadow receiveShadow>
          <boxGeometry args={[0.08, 0.38, 0.08]} />
          <SmoothStandardMaterial {...materialFinish} />
        </mesh>
      )))}
    </group>
  );
}

function GardenLandscape({
  floorMaps,
  gravelMaps,
  barkMaps,
  timberMaterialProps,
  corrugatedMaps,
  roofColor,
  timberColor,
  concreteColor,
}) {
  const drivewayGeometry = useMemo(() => {
    const shape = new THREE.Shape();
    shape.moveTo(-14, -3);
    shape.lineTo(-7, -3);
    shape.quadraticCurveTo(-6.2, -7.4, -9.3, -11.4);
    shape.quadraticCurveTo(-12.4, -14.5, -10.8, -18);
    shape.lineTo(-16.2, -18);
    shape.quadraticCurveTo(-15, -12.2, -13, -8.8);
    shape.quadraticCurveTo(-11.2, -5.5, -14, -3);
    return new THREE.ShapeGeometry(shape, 32);
  }, []);
  const waterNormal = useMemo(() => {
    const size = 128;
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const u = (x / size) * Math.PI * 2;
        const v = (y / size) * Math.PI * 2;
        const dx = Math.cos(u * 2 + Math.sin(v)) * 0.24;
        const dy = Math.cos(v * 2 + Math.sin(u)) * 0.24;
        const length = Math.hypot(dx, dy, 1);
        const offset = (y * size + x) * 4;
        data[offset] = ((-dx / length) * 0.5 + 0.5) * 255;
        data[offset + 1] = ((-dy / length) * 0.5 + 0.5) * 255;
        data[offset + 2] = ((1 / length) * 0.5 + 0.5) * 255;
        data[offset + 3] = 255;
      }
    }
    const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 1);
    texture.needsUpdate = true;
    return texture;
  }, []);

  useEffect(() => () => {
    drivewayGeometry.dispose();
    waterNormal.dispose();
  }, [drivewayGeometry, waterNormal]);

  const fencePosts = Array.from({ length: 13 }, (_, index) => -22 + index * 3.67);
  const fenceBoards = [0.42, 0.82, 1.22, 1.62];
  const fernPositions = [
    [-8.4, -0.18, -8], [-9.8, -0.18, 1.5], [8.6, -0.18, -8.5],
    [9.4, -0.18, 2], [-7.2, -0.18, 12], [7.4, -0.18, 12.3],
  ];

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.18, 0]} receiveShadow>
        <planeGeometry args={[400, 400]} />
        <meshStandardMaterial
          color="#3a5f27"
          roughness={0.95}
          metalness={0}
          envMapIntensity={0.15}
        />
      </mesh>
      <mesh
        geometry={drivewayGeometry}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.155, 0]}
        receiveShadow
      >
        <meshStandardMaterial
          map={gravelMaps.map}
          normalMap={gravelMaps.normalMap}
          roughnessMap={gravelMaps.roughnessMap}
          color="#d5c4a5"
          roughness={0.88}
        />
      </mesh>
      {[
        { position: [-10.7, 0.02, -19.1], size: [14.6, 0.04, 0.9] },
        { position: [9.5, 0.02, 17.8], size: [24.5, 0.04, 0.8] },
        { position: [-21.9, 0.02, -1], size: [0.8, 0.04, 35] },
        { position: [21.9, 0.02, -1], size: [0.8, 0.04, 35] },
      ].map((bed, index) => (
        <mesh key={`mulch-bed-${index}`} position={bed.position} receiveShadow>
          <boxGeometry args={bed.size} />
          <meshStandardMaterial
            map={barkMaps.map}
            normalMap={barkMaps.normalMap}
            roughnessMap={barkMaps.roughnessMap}
            roughness={0.96}
          />
        </mesh>
      ))}
      {[
        { position: [-4.9, 0.11, 7.15], size: [0.14, 0.15, 2.25] },
        { position: [4.9, 0.11, 7.15], size: [0.14, 0.15, 2.25] },
        { position: [0, 0.11, 6.05], size: [9.95, 0.15, 0.14] },
        { position: [0, 0.11, 8.25], size: [9.95, 0.15, 0.14] },
      ].map((edge, index) => (
        <mesh key={`pool-limestone-coping-${index}`} position={edge.position} castShadow receiveShadow>
          <boxGeometry args={edge.size} />
          <meshStandardMaterial
            map={floorMaps.map}
            normalMap={floorMaps.normalMap}
            roughnessMap={floorMaps.roughnessMap}
            color="#e8e1d4"
            roughness={0.56}
          />
        </mesh>
      ))}
      <mesh position={[0, -0.005, 7.15]} receiveShadow>
        <boxGeometry args={[9.65, 0.22, 2.12]} />
        <meshStandardMaterial color="#1b2930" roughness={0.44} metalness={0.08} />
      </mesh>
      <PoolWater normalMap={waterNormal} />
      <pointLight position={[-3.2, 0.02, 7.15]} intensity={0.75} color="#9bd6d6" distance={3.8} />
      <pointLight position={[3.2, 0.02, 7.15]} intensity={0.75} color="#f2c18c" distance={3.8} />
      <PatioPavers
        maps={floorMaps}
        concreteFinish={{ role: "concrete", color: concreteColor, roughness: 0.82, metalness: 0 }}
      />

      {fencePosts.map((x) => (
        <mesh key={`rear-fence-post-${x}`} position={[x, 0.72, -22]} castShadow receiveShadow>
          <boxGeometry args={[0.16, 1.8, 0.16]} />
          <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.72} />
        </mesh>
      ))}
      {fenceBoards.map((y) => (
        <mesh key={`rear-fence-board-${y}`} position={[0, y, -22]} castShadow receiveShadow>
          <boxGeometry args={[44, 0.2, 0.12]} />
          <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.68} />
        </mesh>
      ))}
      {[-22, 22].map((x) => (
        <group key={`side-fence-${x}`}>
          {Array.from({ length: 11 }, (_, index) => -18 + index * 3.5).map((z) => (
            <mesh key={`post-${z}`} position={[x, 0.72, z]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 1.8, 0.16]} />
              <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.72} />
            </mesh>
          ))}
          {fenceBoards.map((y) => (
            <mesh key={`board-${y}`} position={[x, y, -1]} castShadow receiveShadow>
              <boxGeometry args={[0.12, 0.2, 35]} />
              <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.68} />
            </mesh>
          ))}
        </group>
      ))}

      <group name="timber-pergola" position={[0, 0, 0]}>
        {[-3.55, 3.55].flatMap((x) => [8.62, 12.08].map((z) => (
          <mesh key={`pergola-post-${x}-${z}`} position={[x, 1.38, z]} castShadow receiveShadow>
            <boxGeometry args={[0.18, 3, 0.18]} />
            <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.66} />
          </mesh>
        )))}
        {[-3.55, 3.55].map((x) => (
          <mesh key={`pergola-beam-${x}`} position={[x, 2.83, 10.35]} castShadow receiveShadow>
            <boxGeometry args={[0.2, 0.22, 3.62]} />
            <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.66} />
          </mesh>
        ))}
        <mesh position={[0, 2.83, 8.62]} castShadow receiveShadow>
          <boxGeometry args={[7.2, 0.22, 0.2]} />
          <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.66} />
        </mesh>
        <mesh position={[0, 2.83, 12.08]} castShadow receiveShadow>
          <boxGeometry args={[7.2, 0.22, 0.2]} />
          <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.66} />
        </mesh>
        {Array.from({ length: 13 }, (_, index) => (
          <mesh key={`pergola-slat-${index}`} position={[-3.25 + index * 0.54, 2.92, 10.35]} castShadow receiveShadow>
            <boxGeometry args={[0.1, 0.1, 3.5]} />
            <SmoothStandardMaterial {...timberMaterialProps} role="timber" color={timberColor} roughness={0.66} />
          </mesh>
        ))}
      </group>

      <group name="left-covered-carport">
        {[-13.8, -7.7].map((x) => [-2.3, 3.25].map((z) => (
          <mesh key={`carport-post-${x}-${z}`} position={[x, 1.72, z]} castShadow receiveShadow>
            <boxGeometry args={[0.2, 3.44, 0.2]} />
            <SmoothStandardMaterial {...timberMaterialProps} role="timber" color="#5c3d28" roughness={0.68} />
          </mesh>
        )))}
        <mesh position={[-10.75, 3.47, 0.48]} rotation={[0, 0, -0.025]} castShadow receiveShadow>
          <boxGeometry args={[6.55, 0.17, 7.75]} />
          <SmoothStandardMaterial
            role="metalFrames"
            color={roofColor}
            roughness={0.35}
            metalness={0.6}
            {...corrugatedMaps}
          />
        </mesh>
        {Array.from({ length: 11 }, (_, index) => (
          <mesh key={`carport-seam-${index}`} position={[-13.8 + index * 0.61, 3.57, 0.48]} castShadow>
            <boxGeometry args={[0.035, 0.035, 7.72]} />
            <SmoothStandardMaterial role="metalFrames" color={roofColor} metalness={0.6} roughness={0.35} />
          </mesh>
        ))}
      </group>

      <InstancedLandscapeTrees />
      <InstancedForestBackdrop />
      {fernPositions.map((position, index) => (
        <GroundedModel
          key={`fern-garden-${index}`}
          url="/models/fern_02/fern_02_1k.gltf"
          targetHeight={0.9}
          position={position}
          rotationY={index * 1.07}
          surfaceY={-0.18}
        />
      ))}
    </group>
  );
}

function createShowerCurtainGeometry() {
  const geometry = new THREE.PlaneGeometry(1.72, 1.78, 12, 8);
  const positions = geometry.attributes.position;
  for (let index = 0; index < positions.count; index += 1) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    positions.setZ(
      index,
      0.055 * Math.cos((x + 0.86) * Math.PI * 6)
        + 0.018 * Math.sin((y + 0.89) * Math.PI * 3),
    );
  }
  positions.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

function UpperStory({ finishes, materialProfiles, timberMaterialProps, floorMaps, corrugatedMaps }) {
  const concreteFinish = {
    role: "concrete",
    color: finishes.concrete,
    ...materialProfiles.concrete,
  };
  const timberFinish = {
    role: "timber",
    color: finishes.timber,
    ...materialProfiles.timber,
  };
  const upholsteryFinish = {
    role: "upholstery",
    color: finishes.sofa,
    ...materialProfiles.sofa,
  };
  const accentFinish = {
    role: "accent",
    color: finishes.accent,
    ...materialProfiles.accent,
  };
  const metalFrameFinish = {
    role: "metalFrames",
    color: finishes.metalFrames,
    roughness: 0.55,
    metalness: 0.62,
  };
  const floorSlabs = [
    { position: [-4.425, 4.49, -0.15], size: [6.35, 0.28, 10.4] },
    { position: [4.425, 4.49, -0.15], size: [6.35, 0.28, 10.4] },
    { position: [0, 4.49, 2.7], size: [2.5, 0.28, 5.0] },
    { position: [0, 4.49, -4.7], size: [2.5, 0.28, 1.0] },
  ];
  const stairSteps = Array.from({ length: 17 }, (_, index) => ({
    y: 0.44 + (index + 0.5) * ((4.63 - 0.44) / 17),
    z: 0.25 - (index + 0.5) * (4.45 / 17),
  }));
  const stairLength = Math.hypot(4.19, 4.45);
  const stairAngle = -Math.atan2(4.45, 4.19);
  const showerCurtainGeometry = useMemo(createShowerCurtainGeometry, []);

  return (
    <group name="two-story-pavilion">
      {floorSlabs.map((slab, index) => (
        <mesh key={`upper-floor-slab-${index}`} position={slab.position} castShadow receiveShadow>
          <boxGeometry args={slab.size} />
          <SmoothStandardMaterial
            map={floorMaps.map}
            normalMap={floorMaps.normalMap}
            roughnessMap={floorMaps.roughnessMap}
            {...concreteFinish}
          />
        </mesh>
      ))}

      <mesh position={[0, 6.55, -4.69]}>
        <boxGeometry args={[13.8, 3.78, 0.055]} />
        <SinglePassGlassMaterial />
      </mesh>
      {[-6.92, 6.92].map((x) => (
        <mesh key={`upper-side-glass-${x}`} position={[x, 6.55, 0]}>
          <boxGeometry args={[0.055, 3.78, 9.25]} />
          <SinglePassGlassMaterial />
        </mesh>
      ))}
      <mesh position={[0, 6.55, 4.68]}>
        <boxGeometry args={[13.8, 3.78, 0.055]} />
        <SinglePassGlassMaterial />
      </mesh>

      {[-6.9, -3.45, 0, 3.45, 6.9].map((x) => (
        <group key={`upper-front-frame-${x}`}>
          <mesh position={[x, 6.55, 4.63]} castShadow>
            <boxGeometry args={[0.075, 3.95, 0.1]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
          <mesh position={[x, 6.55, -4.63]} castShadow>
            <boxGeometry args={[0.075, 3.95, 0.1]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        </group>
      ))}
      {[4.63, -4.63].map((z) => (
        <group key={`upper-horizontal-frame-${z}`}>
          {[4.78, 8.42].map((y) => (
            <mesh key={`upper-horizontal-${z}-${y}`} position={[0, y, z]} castShadow>
              <boxGeometry args={[14.1, 0.09, 0.1]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
          ))}
        </group>
      ))}
      {[-6.9, 6.9].map((x) => (
        <group key={`upper-side-frame-${x}`}>
          {[-4.63, -2.3, 0, 2.3, 4.63].map((z) => (
            <mesh key={`upper-side-post-${x}-${z}`} position={[x, 6.55, z]} castShadow>
              <boxGeometry args={[0.1, 3.95, 0.075]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
          ))}
          {[4.78, 8.42].map((y) => (
            <mesh key={`upper-side-rail-${x}-${y}`} position={[x, y, 0]} castShadow>
              <boxGeometry args={[0.1, 0.09, 9.4]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
          ))}
        </group>
      ))}

      <group name="upstairs-bathroom-glass-partition">
        {[-2.55, 2.55].map((z) => (
          <mesh key={`bathroom-partition-glass-${z}`} position={[2.45, 6.55, z]}>
            <boxGeometry args={[0.045, 3.7, 3.05]} />
            <SinglePassGlassMaterial />
          </mesh>
        ))}
        {[-4.08, -1.025, 1.025, 4.08].map((z) => (
          <mesh key={`bathroom-partition-post-${z}`} position={[2.45, 6.55, z]} castShadow>
            <boxGeometry args={[0.075, 3.86, 0.075]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        ))}
        {[4.78, 8.38].map((y) => (
          <mesh key={`bathroom-partition-rail-${y}`} position={[2.45, y, 0]} castShadow>
            <boxGeometry args={[0.075, 0.075, 8.2]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        ))}
      </group>

      <mesh position={[0, 8.48, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[15.2, 0.08, 10.4]} />
        <SmoothStandardMaterial {...timberMaterialProps} {...timberFinish} />
      </mesh>
      <mesh position={[0, 8.68, -0.15]} castShadow receiveShadow>
        <boxGeometry args={[18.4, 0.3, 11]} />
        <SmoothStandardMaterial
          role="metalFrames"
          map={corrugatedMaps.map}
          normalMap={corrugatedMaps.normalMap}
          roughnessMap={corrugatedMaps.roughnessMap}
          color={finishes.metalFrames}
          metalness={0.6}
          roughness={0.35}
        />
      </mesh>

      <group name="central-open-tread-staircase">
        {stairSteps.map((step, index) => (
          <mesh key={`stair-tread-${index}`} position={[0, step.y, step.z]} castShadow receiveShadow>
            <boxGeometry args={[1.55, 0.09, 0.42]} />
            <SmoothStandardMaterial {...timberFinish} />
          </mesh>
        ))}
        {[-0.82, 0.82].map((x) => (
          <group key={`stair-steel-stringer-${x}`}>
            <mesh position={[x, 2.535, -1.975]} rotation={[stairAngle, 0, 0]} castShadow>
              <boxGeometry args={[0.12, stairLength, 0.13]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
            <mesh position={[x, 3.16, -1.975]} rotation={[stairAngle, 0, 0]} castShadow>
              <boxGeometry args={[0.055, stairLength, 0.055]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
            {[2, 6, 10, 14].map((stepIndex) => {
              const step = stairSteps[stepIndex];
              return (
                <mesh
                  key={`stair-railing-post-${stepIndex}`}
                  position={[x, step.y + 0.34, step.z]}
                  castShadow
                >
                  <boxGeometry args={[0.055, 0.68, 0.055]} />
                  <SmoothStandardMaterial {...metalFrameFinish} />
                </mesh>
              );
            })}
          </group>
        ))}
        <mesh position={[0, 4.58, -4.45]} castShadow receiveShadow>
          <boxGeometry args={[2.5, 0.1, 0.5]} />
          <SmoothStandardMaterial
            map={floorMaps.map}
            normalMap={floorMaps.normalMap}
            roughnessMap={floorMaps.roughnessMap}
            {...concreteFinish}
          />
        </mesh>
        {[-1.28, 1.28].map((x) => (
          <mesh key={`stair-opening-glass-rail-${x}`} position={[x, 5.14, -1.95]}>
            <boxGeometry args={[0.045, 0.96, 4.25]} />
            <SinglePassGlassMaterial />
          </mesh>
        ))}
        {[-1.28, 1.28].map((x) => (
          <mesh key={`stair-opening-handrail-${x}`} position={[x, 5.66, -1.95]} castShadow>
            <boxGeometry args={[0.07, 0.07, 4.25]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        ))}
      </group>

      <group name="primary-bedroom">
        <mesh position={[-2.65, 4.65, 0.1]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.7, 4.1]} />
          <SmoothStandardMaterial {...accentFinish} />
        </mesh>
        <mesh position={[-2.65, 4.84, 0.15]} castShadow receiveShadow>
          <boxGeometry args={[2.48, 0.36, 2.55]} />
          <SmoothStandardMaterial {...timberFinish} />
        </mesh>
        <mesh position={[-2.65, 5.08, 0.15]} castShadow receiveShadow>
          <boxGeometry args={[2.38, 0.2, 2.43]} />
          <SmoothStandardMaterial {...upholsteryFinish} />
        </mesh>
        <RoundedBox position={[-2.65, 5.2, 0.56]} args={[2.28, 0.12, 1.55]} radius={0.08} smoothness={4} castShadow receiveShadow>
          <SmoothStandardMaterial {...upholsteryFinish} />
        </RoundedBox>
        <RoundedBox position={[-2.65, 5.28, -1.08]} args={[2.55, 1.12, 0.16]} radius={0.08} smoothness={4} castShadow receiveShadow>
          <SmoothStandardMaterial {...upholsteryFinish} />
        </RoundedBox>
        {[-3.32, -1.98].map((x) => (
          <RoundedBox key={`bed-pillow-${x}`} position={[x, 5.31, -0.72]} args={[0.92, 0.16, 0.48]} radius={0.09} smoothness={4} castShadow receiveShadow>
            <SmoothStandardMaterial {...accentFinish} />
          </RoundedBox>
        ))}
        {[-4.45, -0.85].map((x) => (
          <group key={`bedside-nightstand-${x}`}>
            <mesh position={[x, 4.96, -1.08]} castShadow receiveShadow>
              <boxGeometry args={[0.72, 0.62, 0.62]} />
              <SmoothStandardMaterial {...timberFinish} />
            </mesh>
            <mesh position={[x, 5.3, -1.08]} castShadow>
              <cylinderGeometry args={[0.17, 0.21, 0.22, 20]} />
              <SmoothStandardMaterial role="metalFrames" color="#b69a72" roughness={0.42} metalness={0.35} />
            </mesh>
            <mesh position={[x, 5.51, -1.08]} castShadow>
              <cylinderGeometry args={[0.1, 0.22, 0.25, 20]} />
              <SmoothStandardMaterial role="accent" color="#eadbbd" roughness={0.7} />
            </mesh>
            <pointLight position={[x, 5.58, -1.08]} intensity={0.55} color="#ffd8a1" distance={3.5} />
          </group>
        ))}
      </group>

      <group name="primary-en-suite-bathroom">
        <RoundedBox position={[4.55, 4.94, 0.15]} args={[1.9, 0.58, 1.12]} radius={0.2} smoothness={6} castShadow receiveShadow>
          <SmoothStandardMaterial role="concrete" color="#f2f1ed" roughness={0.24} metalness={0.02} />
        </RoundedBox>
        <RoundedBox position={[4.55, 5.09, 0.15]} args={[1.55, 0.25, 0.78]} radius={0.2} smoothness={6}>
          <meshStandardMaterial color="#d9e0df" roughness={0.2} metalness={0.04} />
        </RoundedBox>
        <mesh position={[5.43, 5.23, 0.15]} castShadow>
          <cylinderGeometry args={[0.035, 0.035, 0.38, 12]} />
          <SmoothStandardMaterial {...metalFrameFinish} />
        </mesh>
        <group name="low-poly-toilet">
          <RoundedBox position={[5.95, 4.94, -1.78]} args={[0.48, 0.46, 0.66]} radius={0.16} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#f2f1ed" roughness={0.28} />
          </RoundedBox>
          <RoundedBox position={[5.95, 5.2, -1.7]} args={[0.58, 0.16, 0.68]} radius={0.08} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#faf9f6" roughness={0.24} />
          </RoundedBox>
          <RoundedBox position={[5.95, 5.28, -2.14]} args={[0.52, 0.72, 0.2]} radius={0.06} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#f2f1ed" roughness={0.28} />
          </RoundedBox>
        </group>
        <mesh position={[4.78, 4.96, -3.72]} castShadow receiveShadow>
          <boxGeometry args={[3.25, 0.62, 0.68]} />
          <SmoothStandardMaterial {...timberFinish} />
        </mesh>
        <mesh position={[4.78, 5.32, -3.72]} castShadow receiveShadow>
          <boxGeometry args={[3.38, 0.12, 0.82]} />
          <SmoothStandardMaterial map={floorMaps.map} {...concreteFinish} />
        </mesh>
        {[-0.78, 0.78].map((offset) => (
          <group key={`vanity-sink-${offset}`}>
            <RoundedBox position={[4.78 + offset, 5.405, -3.72]} args={[0.88, 0.09, 0.5]} radius={0.12} smoothness={4} castShadow>
              <meshStandardMaterial color="#dce3e1" roughness={0.2} metalness={0.04} />
            </RoundedBox>
            <mesh position={[4.78 + offset, 5.52, -3.87]} castShadow>
              <cylinderGeometry args={[0.025, 0.025, 0.22, 12]} />
              <SmoothStandardMaterial {...metalFrameFinish} />
            </mesh>
          </group>
        ))}
        <mesh position={[4.78, 6.3, -4.46]} castShadow>
          <boxGeometry args={[3.28, 1.42, 0.08]} />
          <SmoothStandardMaterial {...metalFrameFinish} />
        </mesh>
        <mesh position={[4.78, 6.3, -4.405]}>
          <boxGeometry args={[3.12, 1.25, 0.025]} />
          <meshPhysicalMaterial color="#b9c5c6" metalness={0.82} roughness={0.12} />
        </mesh>

        <mesh position={[5.45, 4.7, 2.85]} castShadow receiveShadow>
          <boxGeometry args={[1.8, 0.12, 2.05]} />
          <SmoothStandardMaterial {...concreteFinish} />
        </mesh>
        <mesh position={[5.45, 5.65, 3.82]}>
          <boxGeometry args={[1.8, 1.9, 0.045]} />
          <SinglePassGlassMaterial />
        </mesh>
        <mesh position={[4.53, 5.65, 2.85]}>
          <boxGeometry args={[0.045, 1.9, 1.9]} />
          <SinglePassGlassMaterial />
        </mesh>
        <mesh position={[5.45, 6.5, 1.98]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.82, 8]} />
          <SmoothStandardMaterial {...metalFrameFinish} />
        </mesh>
        <mesh position={[5.45, 5.62, 1.98]} geometry={showerCurtainGeometry} castShadow>
          <meshStandardMaterial color="#e9e2d7" roughness={0.94} side={THREE.DoubleSide} />
        </mesh>
        {[
          { position: [5.45, 5.65, 3.82], size: [0.07, 1.98, 0.07] },
          { position: [4.53, 5.65, 2.85], size: [0.07, 1.98, 0.07] },
          { position: [6.37, 5.65, 2.85], size: [0.07, 1.98, 0.07] },
          { position: [4.53, 6.62, 2.85], size: [0.07, 0.07, 2.0] },
          { position: [6.37, 6.62, 2.85], size: [0.07, 0.07, 2.0] },
          { position: [5.45, 6.62, 1.85], size: [1.9, 0.07, 0.07] },
          { position: [5.45, 6.62, 3.85], size: [1.9, 0.07, 0.07] },
        ].map((frame, index) => (
          <mesh key={`shower-frame-${index}`} position={frame.position} castShadow>
            <boxGeometry args={frame.size} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function HouseArchitecture({ finishes, materialProfiles, furniture }) {
  const architecture = useRef(null);
  const timberTexture = useMemo(createTimberTexture, []);
  const concreteTexture = useMemo(createConcreteTexture, []);
  const floorMaps = usePbrTextureSet("floor_tiles_04", 4, 4);
  const marbleMaps = usePbrTextureSet("marble_01", 2, 2);
  const woodMaps = usePbrTextureSet("coated_pine", 6, 4, "arm");
  const gravelMaps = usePbrTextureSet(
    "gravel_ground_01",
    6,
    6,
    "rough",
    "/models/gravel_ground_01/textures",
  );
  const barkMaps = usePbrTextureSet(
    "bark_brown_01",
    4,
    2,
    "rough",
    "/models/bark_brown_01/textures",
  );
  const corrugatedMaps = usePbrTextureSet(
    "corrugated_iron",
    4,
    6,
    "arm",
    "/models/corrugated_iron/textures",
  );
  const timberMaterialProps = {
    map: woodMaps.map,
    normalMap: woodMaps.normalMap,
    roughnessMap: woodMaps.roughnessMap,
  };
  const concreteFinish = {
    role: "concrete",
    color: finishes.concrete,
    ...materialProfiles.concrete,
  };
  const timberFinish = {
    role: "timber",
    color: finishes.timber,
    ...materialProfiles.timber,
  };
  const upholsteryFinish = {
    role: "upholstery",
    color: finishes.sofa,
    ...materialProfiles.sofa,
  };
  const accentFinish = {
    role: "accent",
    color: finishes.accent,
    ...materialProfiles.accent,
  };
  const metalFrameFinish = {
    role: "metalFrames",
    color: finishes.metalFrames,
    ...materialProfiles.metalFrames,
  };
  useEffect(() => {
    cancelTextureDisposal(timberTexture);
    cancelTextureDisposal(concreteTexture);
    return () => {
      scheduleTextureDisposal(timberTexture);
      scheduleTextureDisposal(concreteTexture);
    };
  }, [concreteTexture, timberTexture]);

  useEffect(() => {
    furnitureModelPaths.forEach((url) => {
      loadHouseGltf(url).catch((error) => {
        console.error(`Unable to preload house furniture model "${url}".`, error);
      });
    });
  }, []);

  useLayoutEffect(() => {
    architecture.current?.traverse((node) => {
      if (!node.isMesh) return;
      const materials = Array.isArray(node.material) ? node.material : [node.material];
      const roles = [...new Set(materials.map((material) => material?.userData?.role).filter(Boolean))];
      if (roles.length === 1) node.userData.role = roles[0];
      else if (roles.length > 1) node.userData.roles = roles;
    });
  }, []);

  return (
    <group ref={architecture}>
      <GardenLandscape
        floorMaps={floorMaps}
        gravelMaps={gravelMaps}
        barkMaps={barkMaps}
        timberMaterialProps={timberMaterialProps}
        corrugatedMaps={corrugatedMaps}
        roofColor={finishes.metalFrames}
        timberColor={finishes.timber}
        concreteColor={finishes.concrete}
      />

      <mesh position={[0, 0.22, 0]} receiveShadow castShadow>
        <boxGeometry args={[15.2, 0.44, 10.4]} />
        <SmoothStandardMaterial
          map={floorMaps.map}
          normalMap={floorMaps.normalMap}
          roughnessMap={floorMaps.roughnessMap}
          {...concreteFinish}
        />
      </mesh>
      <mesh position={[6.72, 2.34, -1.72]} receiveShadow castShadow>
        <boxGeometry args={[0.2, 2.45, 2.65]} />
        <SmoothStandardMaterial map={concreteTexture} bumpMap={concreteTexture} bumpScale={0.02} {...concreteFinish} />
      </mesh>
      <group name="media-cabinet" visible={furniture.cabinet}>
        <GroundedModel
          url="/models/modern_wooden_cabinet/modern_wooden_cabinet_1k.gltf"
          targetHeight={0.78}
          position={[-2.8, 0.44, -4.16]}
          surfaceY={0.44}
          customizeMaterials
          materialRole="timber"
          materialColor={finishes.timber}
          materialRoughness={materialProfiles.timber.roughness}
          materialMetalness={materialProfiles.timber.metalness}
        />
      </group>
      <group name="living-room-plant" visible={furniture.plant}>
        <GroundedModel
          url="/models/potted_plant_04/potted_plant_04_1k.gltf"
          targetHeight={1.15}
          position={[-6.05, 0.44, 3.48]}
          rotationY={0.35}
          surfaceY={0.44}
        />
      </group>
      <group name="media-wall-styling" visible={furniture.decor}>
        <GroundedModel
          url="/models/wall_clock/wall_clock_1k.gltf"
          targetHeight={0.42}
          position={[6.59, 2.52, -1.72]}
          rotationY={-Math.PI / 2}
          surfaceY={2.52}
          customizeMaterials
          materialRole="metalFrames"
          materialColor={finishes.metalFrames}
          materialRoughness={materialProfiles.metalFrames.roughness}
          materialMetalness={materialProfiles.metalFrames.metalness}
        />
        <GroundedModel
          url="/models/ceramic_vase_02/ceramic_vase_02_1k.gltf"
          targetHeight={0.32}
          position={[3.45, 1.44, 2.48]}
          surfaceY={1.44}
          customizeMaterials
          materialRole="accent"
          materialColor={finishes.accent}
          materialRoughness={materialProfiles.accent.roughness}
          materialMetalness={materialProfiles.accent.metalness}
        />
        <group visible={furniture.cabinet}>
          <GroundedModel
            url="/models/ceramic_vase_02/ceramic_vase_02_1k.gltf"
            targetHeight={0.32}
            position={[-3.15, 1.22, -4.13]}
            rotationY={0.6}
            surfaceY={1.22}
            customizeMaterials
            materialRole="accent"
            materialColor={finishes.accent}
            materialRoughness={materialProfiles.accent.roughness}
            materialMetalness={materialProfiles.accent.metalness}
          />
          <GroundedModel
            url="/models/standing_picture_frame_01/standing_picture_frame_01_1k.gltf"
            targetHeight={0.28}
            position={[-2.15, 1.22, -4.13]}
            rotationY={0.18}
            surfaceY={1.22}
            customizeMaterials
            materialRole="timber"
            materialColor={finishes.timber}
            materialRoughness={materialProfiles.timber.roughness}
            materialMetalness={materialProfiles.timber.metalness}
          />
        </group>
      </group>
      <UpperStory
        finishes={finishes}
        materialProfiles={materialProfiles}
        timberMaterialProps={timberMaterialProps}
        floorMaps={floorMaps}
        corrugatedMaps={corrugatedMaps}
      />
      <mesh position={[0, 4.27, 5.25]} castShadow>
        <boxGeometry args={[18.4, 0.15, 0.18]} />
        <SmoothStandardMaterial {...timberMaterialProps} {...timberFinish} />
      </mesh>

      {[-7.05, 7.05].map((x) => [-4.72, 4.72].map((z) => (
        <mesh key={`${x}-${z}`} position={[x, 2.32, z]} castShadow>
          <boxGeometry args={[0.18, 4.28, 0.18]} />
          <SmoothStandardMaterial {...timberMaterialProps} {...timberFinish} />
        </mesh>
      )))}
      {[-3.2, 0, 3.2].map((z) => (
        <mesh key={`beam-${z}`} position={[0, 4.23, z]} castShadow>
          <boxGeometry args={[15.3, 0.13, 0.13]} />
          <SmoothStandardMaterial {...timberMaterialProps} {...timberFinish} />
        </mesh>
      ))}

      <mesh position={[0, 2.33, -4.69]}>
        <boxGeometry args={[13.8, 3.92, 0.055]} />
        <SinglePassGlassMaterial />
      </mesh>
      {[-6.92, 6.92].map((x) => (
        <mesh key={`side-glass-${x}`} position={[x, 2.33, 0]}>
          <boxGeometry args={[0.055, 3.92, 9.25]} />
          <SinglePassGlassMaterial />
        </mesh>
      ))}
      {[-4.75, 4.75].map((x) => (
        <mesh key={`front-glass-${x}`} position={[x, 2.33, 4.68]}>
          <boxGeometry args={[4.15, 3.92, 0.055]} />
          <SinglePassGlassMaterial />
        </mesh>
      ))}
      <mesh position={[2.0, 2.33, 4.64]} rotation={[0, -0.12, 0]}>
        <boxGeometry args={[3.5, 3.92, 0.055]} />
        <SinglePassGlassMaterial />
      </mesh>
      {[-6.9, -2.3, 2.3, 6.9].map((x) => (
        <mesh key={`bronze-mullion-${x}`} position={[x, 2.33, 4.63]} castShadow>
          <boxGeometry args={[0.065, 4.08, 0.09]} />
          <SmoothStandardMaterial {...metalFrameFinish} />
        </mesh>
      ))}
      <mesh position={[0, 4.29, 4.62]} castShadow>
        <boxGeometry args={[14.1, 0.09, 0.09]} />
        <SmoothStandardMaterial {...metalFrameFinish} />
      </mesh>
      <mesh position={[0, 4.12, -4.26]} castShadow>
        <boxGeometry args={[14.2, 0.32, 0.42]} />
        <SmoothStandardMaterial
          {...timberMaterialProps}
          {...timberFinish}
        />
      </mesh>

      {Array.from({ length: 22 }, (_, index) => (
        <mesh key={`slat-${index}`} position={[-4.9 + index * 0.22, 2.23, -4.35]}>
          <boxGeometry args={[0.075, 3.45, 0.12]} />
          <SmoothStandardMaterial
            {...timberMaterialProps}
            {...timberFinish}
          />
        </mesh>
      ))}

      <group name="l-shape-sectional-layout" visible={furniture.seating === "sectional"}>
        <mesh position={[-3.2, 0.48, -0.45]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5.1, 3.7]} />
          <SmoothStandardMaterial {...accentFinish} />
        </mesh>
        <GroundedModel
          url="/models/sofa_01/Sofa_01_1k.gltf"
          targetHeight={1.08}
          position={[-2.8, 0.44, 0.25]}
          rotationY={Math.PI}
          surfaceY={0.44}
          customizeMaterials
          materialRole="upholstery"
          materialColor={finishes.sofa}
          materialRoughness={materialProfiles.sofa.roughness}
          materialMetalness={materialProfiles.sofa.metalness}
        />
        <GroundedModel
          url="/models/sofa_01/Sofa_01_1k.gltf"
          targetHeight={1.08}
          position={[-5.45, 0.44, 1.2]}
          rotationY={Math.PI / 2}
          surfaceY={0.44}
          customizeMaterials
          materialRole="upholstery"
          materialColor={finishes.sofa}
          materialRoughness={materialProfiles.sofa.roughness}
          materialMetalness={materialProfiles.sofa.metalness}
        />
        <CoffeeTable position={[-3.2, 0.44, -0.95]} materialFinish={metalFrameFinish} />
      </group>
      <group name="minimal-sofa-lounge-chair-layout" visible={furniture.seating === "minimalist"}>
        <mesh position={[-3.2, 0.48, -0.45]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[4.8, 3.5]} />
          <SmoothStandardMaterial {...accentFinish} />
        </mesh>
        <GroundedModel
          url="/models/sofa_01/Sofa_01_1k.gltf"
          targetHeight={0.98}
          position={[-3.1, 0.44, 0.25]}
          rotationY={Math.PI}
          surfaceY={0.44}
          customizeMaterials
          materialRole="upholstery"
          materialColor={finishes.sofa}
          materialRoughness={materialProfiles.sofa.roughness}
          materialMetalness={materialProfiles.sofa.metalness}
        />
        <group position={[-5.45, 0.44, 0.9]} rotation={[0, 0.46, 0]} name="lounge-chair">
          <RoundedBox position={[0, 0.5, 0]} args={[0.92, 0.18, 0.84]} radius={0.1} smoothness={4} castShadow receiveShadow>
            <SmoothStandardMaterial {...upholsteryFinish} />
          </RoundedBox>
          <RoundedBox position={[0, 0.96, -0.34]} args={[0.92, 0.86, 0.16]} radius={0.1} smoothness={4} castShadow receiveShadow>
            <SmoothStandardMaterial {...upholsteryFinish} />
          </RoundedBox>
          {[-0.34, 0.34].flatMap((x) => [-0.29, 0.29].map((z) => (
            <mesh key={`lounge-chair-leg-${x}-${z}`} position={[x, 0.24, z]} castShadow receiveShadow>
              <boxGeometry args={[0.07, 0.48, 0.07]} />
              <SmoothStandardMaterial {...timberFinish} />
            </mesh>
          )))}
        </group>
        <CoffeeTable position={[-3.2, 0.44, -0.95]} materialFinish={metalFrameFinish} />
      </group>
      <group name="living-room-tv-wall">
        <mesh position={[-2.8, 2.2, -4.48]} castShadow>
          <boxGeometry args={[4.15, 2.55, 0.16]} />
          <SmoothStandardMaterial map={timberTexture} {...timberFinish} />
        </mesh>
        <mesh position={[-2.8, 2.32, -4.36]} castShadow>
          <boxGeometry args={[2.55, 1.48, 0.13]} />
          <meshStandardMaterial color="#05090D" metalness={0.42} roughness={0.24} />
        </mesh>
        <mesh position={[-2.8, 2.32, -4.285]}>
          <boxGeometry args={[2.42, 1.35, 0.015]} />
          <meshStandardMaterial color="#06121A" emissive="#0C3D4C" emissiveIntensity={0.35} roughness={0.2} />
        </mesh>
      </group>
      <group name="bedroom-tv-console">
        <mesh position={[-2.65, 4.98, 2.62]} castShadow receiveShadow>
          <boxGeometry args={[2.35, 0.52, 0.48]} />
          <SmoothStandardMaterial {...timberFinish} />
        </mesh>
        {[-3.52, -1.78].map((x) => (
          <mesh key={`bedroom-tv-console-leg-${x}`} position={[x, 4.79, 2.62]} castShadow>
            <boxGeometry args={[0.08, 0.38, 0.4]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
        ))}
        <mesh position={[-2.65, 5.98, 2.82]} castShadow>
          <boxGeometry args={[2.15, 1.2, 0.1]} />
          <meshStandardMaterial color="#05090D" metalness={0.42} roughness={0.24} />
        </mesh>
        <mesh position={[-2.65, 5.98, 2.755]}>
          <boxGeometry args={[2.04, 1.08, 0.015]} />
          <meshStandardMaterial color="#06121A" emissive="#0C3D4C" emissiveIntensity={0.25} roughness={0.2} />
        </mesh>
      </group>
      <mesh position={[2.1, 0.49, -1.2]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.1, 2.5]} />
        <SmoothStandardMaterial {...accentFinish} />
      </mesh>
      <GroundedModel
        url="/models/dining_table_01/dining_table_1k.gltf"
        targetHeight={0.76}
        position={[2.1, 0.44, -1.2]}
        surfaceY={0.44}
        customizeMaterials
        materialRole="timber"
        materialColor={finishes.timber}
        materialRoughness={materialProfiles.timber.roughness}
        materialMetalness={materialProfiles.timber.metalness}
      />
      <group name="painted-dining-chairs">
        {[
          [1.45, 0.44, -0.48],
          [2.75, 0.44, -0.48],
          [1.45, 0.44, -1.92],
          [2.75, 0.44, -1.92],
          [0.9, 0.44, -1.2],
          [3.3, 0.44, -1.2],
        ].map((position, index) => (
          <GroundedModel
            key={`painted-dining-chair-${index}`}
            url="/models/painted_wooden_chair_01/painted_wooden_chair_01_1k.gltf"
            targetHeight={0.92}
            position={position}
            rotationY={Math.atan2(2.1 - position[0], -1.2 - position[2])}
            surfaceY={0.44}
            customizeMaterials
            materialRole="timber"
            materialColor={finishes.timber}
            materialRoughness={materialProfiles.timber.roughness}
            materialMetalness={materialProfiles.timber.metalness}
          />
        ))}
      </group>
      <mesh position={[2.1, 4.05, -1.2]}>
        <cylinderGeometry args={[0.014, 0.014, 0.68, 8]} />
        <meshStandardMaterial color="#73543F" metalness={0.62} roughness={0.3} />
      </mesh>
      <mesh position={[2.1, 3.67, -1.2]} castShadow>
        <cylinderGeometry args={[0.34, 0.18, 0.28, 20, 1, true]} />
        <meshStandardMaterial color="#C9B8A1" roughness={0.58} side={THREE.DoubleSide} />
      </mesh>

      <group name="kitchen-island-and-cabinetry">
        <mesh position={[3.45, 0.78, 2.48]} castShadow>
          <boxGeometry args={[2.9, 1.12, 1.1]} />
          <SmoothStandardMaterial map={timberTexture} {...timberFinish} />
        </mesh>
        <mesh position={[3.45, 1.38, 2.48]} castShadow>
          <boxGeometry args={[3.18, 0.12, 1.34]} />
          <meshPhysicalMaterial
            map={marbleMaps.map}
            normalMap={marbleMaps.normalMap}
            roughnessMap={marbleMaps.roughnessMap}
            color="#FFFFFF"
            roughness={0.15}
            metalness={0.04}
            clearcoat={0.32}
          />
        </mesh>
        {[
          { position: [5.62, 0.8, 0.025], size: [1.15, 1.38, 1.05] },
          { position: [5.62, 0.8, 1.85], size: [1.15, 1.38, 1.0] },
        ].map((cabinet, index) => (
          <mesh key={`back-kitchen-cabinet-${index}`} position={cabinet.position} castShadow>
            <boxGeometry args={cabinet.size} />
            <SmoothStandardMaterial map={timberTexture} {...timberFinish} />
          </mesh>
        ))}
        {[
          { position: [5.62, 1.54, 0.025], size: [1.35, 0.12, 1.05] },
          { position: [5.62, 1.54, 1.85], size: [1.35, 0.12, 1.0] },
        ].map((counter, index) => (
          <mesh key={`back-kitchen-counter-${index}`} position={counter.position} castShadow>
            <boxGeometry args={counter.size} />
            <SmoothStandardMaterial map={concreteTexture} {...concreteFinish} />
          </mesh>
        ))}
        <GroundedModel
          url="/models/electric_stove/electric_stove_1k.gltf"
          targetHeight={0.92}
          targetSize={{ width: 0.85, height: 0.92, depth: 0.75 }}
          position={[5.62, 0.68, 0.95]}
          surfaceY={0.68}
        />
        <mesh position={[5.62, 2.22, 0.95]} castShadow receiveShadow>
          <boxGeometry args={[1.02, 0.14, 0.82]} />
          <SmoothStandardMaterial role="metalFrames" color="#b9c0c0" roughness={0.3} metalness={0.82} />
        </mesh>
        <mesh position={[5.62, 2.74, 0.95]} castShadow receiveShadow>
          <boxGeometry args={[0.24, 0.9, 0.24]} />
          <SmoothStandardMaterial role="metalFrames" color="#aab2b4" roughness={0.34} metalness={0.78} />
        </mesh>
        <mesh position={[5.62, 2.58, -0.36]} castShadow>
          <boxGeometry args={[1.1, 1.12, 0.82]} />
          <SmoothStandardMaterial map={timberTexture} {...timberFinish} />
        </mesh>
        <mesh position={[6.15, 1.48, 0.15]} castShadow>
          <boxGeometry args={[0.82, 2.35, 0.76]} />
          <SmoothStandardMaterial {...metalFrameFinish} />
        </mesh>
        <mesh position={[5.72, 0.85, 2.48]} castShadow>
          <boxGeometry args={[0.72, 0.62, 0.08]} />
          <meshStandardMaterial color="#101719" metalness={0.48} roughness={0.27} />
        </mesh>
        <mesh position={[5.72, 1.51, 2.48]}>
          <boxGeometry args={[0.74, 0.06, 0.08]} />
          <meshStandardMaterial color="#D4E2E1" metalness={0.7} roughness={0.2} />
        </mesh>
        <mesh position={[3.6, 1.7, 2.48]}>
          <cylinderGeometry args={[0.035, 0.035, 0.58, 10]} />
          <meshStandardMaterial color="#B8C9C7" metalness={0.72} roughness={0.23} />
        </mesh>
      </group>
      <group name="three-modern-counter-stools" visible={furniture.stools}>
        {[2.4, 3.45, 4.5].map((x) => (
          <GroundedModel
            key={`metal-stool-${x}`}
            url="/models/metal_stool_01/metal_stool_01_1k.gltf"
            targetHeight={0.82}
            position={[x, 0.44, 3.62]}
            surfaceY={0.44}
            customizeMaterials
            materialRole="metalFrames"
            materialColor={finishes.metalFrames}
            materialRoughness={materialProfiles.metalFrames.roughness}
            materialMetalness={materialProfiles.metalFrames.metalness}
          />
        ))}
      </group>
      <group name="patio-lounge-and-fire-pit" visible={furniture.patio}>
        {[-2.35, 2.35].map((x, index) => (
          <group
            key={`patio-chair-${index}`}
            position={[x, -0.06, 9.05]}
            rotation={[0, index === 0 ? 0.18 : -0.18, 0]}
            name={`patio-lounge-chair-${index + 1}`}
          >
            <RoundedBox position={[0, 0.4, 0]} args={[1.02, 0.16, 0.9]} radius={0.09} smoothness={3} castShadow receiveShadow>
              <SmoothStandardMaterial {...upholsteryFinish} />
            </RoundedBox>
            <RoundedBox position={[0, 0.78, -0.34]} args={[1.02, 0.66, 0.15]} radius={0.08} smoothness={3} castShadow receiveShadow>
              <SmoothStandardMaterial {...upholsteryFinish} />
            </RoundedBox>
            {[-0.38, 0.38].map((legX) => (
              <mesh key={`patio-chair-leg-${legX}`} position={[legX, 0.2, 0.29]} castShadow receiveShadow>
                <boxGeometry args={[0.07, 0.4, 0.07]} />
                <SmoothStandardMaterial {...timberFinish} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh position={[0, 0.08, 10.75]} castShadow receiveShadow>
          <boxGeometry args={[1.25, 0.28, 0.82]} />
          <SmoothStandardMaterial {...concreteFinish} />
        </mesh>
        <mesh position={[0, 0.245, 10.75]} receiveShadow>
          <boxGeometry args={[0.78, 0.035, 0.26]} />
          <meshStandardMaterial color="#F6A44B" emissive="#F28C28" emissiveIntensity={2.2} roughness={0.32} />
        </mesh>
        <pointLight position={[0, 0.88, 10.75]} intensity={0.8} color="#F7A65A" distance={4} />
      </group>
      {[2.35, 4.55].map((x) => (
        <group key={`pendant-${x}`} position={[x, 0, 2.48]}>
          <mesh position={[0, 3.75, 0]}>
            <cylinderGeometry args={[0.012, 0.012, 0.74, 8]} />
            <SmoothStandardMaterial {...metalFrameFinish} />
          </mesh>
          <mesh position={[0, 3.28, 0]} castShadow>
            <cylinderGeometry args={[0.34, 0.18, 0.28, 20, 1, true]} />
            <meshPhysicalMaterial color="#E6C985" metalness={0.14} roughness={0.28} emissive="#FBBF24" emissiveIntensity={0.8} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, 3.12, 0]} intensity={1.4} color="#FBBF24" distance={4} />
        </group>
      ))}

      <mesh position={[0, 4.13, -1.9]}>
        <boxGeometry args={[5.8, 0.035, 0.08]} />
        <meshStandardMaterial color="#FBBF24" emissive="#FBBF24" emissiveIntensity={2.1} />
      </mesh>
      <mesh position={[-5.1, 4.12, 0.2]}>
        <boxGeometry args={[0.07, 0.03, 6.4]} />
        <meshStandardMaterial color="#FBBF24" emissive="#FBBF24" emissiveIntensity={1.8} />
      </mesh>
      <mesh position={[4.3, 4.12, 1.2]}>
        <boxGeometry args={[0.055, 0.03, 5.2]} />
        <meshStandardMaterial color="#FBBF24" emissive="#FBBF24" emissiveIntensity={1.7} />
      </mesh>
      <pointLight position={[0, 3.7, -1]} intensity={6} color="#FBBF24" distance={13} />
      <pointLight position={[2.1, 3.45, -1.2]} intensity={2.5} color="#FBBF24" distance={5} />
      <pointLight position={[4.5, 3.5, 2.3]} intensity={2.1} color="#FBBF24" distance={6} />
    </group>
  );
}

function createPortalGeometry() {
  const outer = new THREE.Shape();
  const inner = new THREE.Path();
  const points = 16;
  for (let index = 0; index < points; index += 1) {
    const angle = (index / points) * Math.PI * 2;
    const radius = index % 2 === 0 ? 1 : 0.58;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) outer.moveTo(x, y);
    else outer.lineTo(x, y);
  }
  outer.closePath();
  for (let index = points - 1; index >= 0; index -= 1) {
    const angle = (index / points) * Math.PI * 2;
    const radius = index % 2 === 0 ? 0.48 : 0.28;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === points - 1) inner.moveTo(x, y);
    else inner.lineTo(x, y);
  }
  inner.closePath();
  outer.holes.push(inner);
  return new THREE.ExtrudeGeometry(outer, { depth: 0.14, bevelEnabled: true, bevelSegments: 2, bevelSize: 0.025, bevelThickness: 0.025 });
}

function StarPortal({ targetProgress }) {
  const portal = useRef(null);
  const geometry = useMemo(createPortalGeometry, []);
  const frustum = useMemo(() => new THREE.Frustum(), []);
  const viewProjection = useMemo(() => new THREE.Matrix4(), []);

  useFrame((state, delta) => {
    if (!portal.current) return;
    const progress = clamp((targetProgress.current - 0.65) / 0.2);
    portal.current.visible = targetProgress.current > 0.6;
    portal.current.scale.setScalar(0.75 + progress * 27);
    if (!portal.current.visible) return;
    portal.current.updateMatrixWorld();
    state.camera.updateMatrixWorld();
    viewProjection.multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(viewProjection);
    if (!frustum.intersectsObject(portal.current)) return;
    portal.current.rotation.z += delta * 0.035;
    state.invalidate();
  });

  return (
    <mesh ref={portal} position={[0, 2.3, 1]} geometry={geometry} visible={false}>
      <meshPhysicalMaterial color="#C87D55" metalness={0.88} roughness={0.22} clearcoat={0.7} side={THREE.DoubleSide} />
    </mesh>
  );
}

function HouseScene({
  progress,
  finishes,
  materialProfiles,
  furniture,
  tourRoom,
  tourAnimating,
  onTourComplete,
  isActive,
  invalidateRef,
}) {
  const dampedProgress = useRef(0);
  const controlsRef = useRef(null);
  return (
    <Canvas
      shadows
      dpr={[1, 1.25]}
      frameloop={isActive ? "demand" : "never"}
      camera={{ position: [-14, 2.5, 24], fov: 42, near: 0.1, far: 120 }}
      gl={{
        antialias: false,
        alpha: false,
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1,
        powerPreference: "default",
      }}
      onCreated={({ gl }) => {
        gl.setClearColor("#EAE5DA", 1);
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.shadowMap.autoUpdate = true;
      }}
    >
      <fog attach="fog" args={["#D8C6AA", 42, 150]} />
      <HDRIEnvironment path="/hdr/meadow_2_1k.hdr" intensity={0.9} backgroundSky />
      <hemisphereLight args={["#FFF8EE", "#665E51", 0.38]} />
      <directionalLight
        position={[16, 12, 10]}
        intensity={2.8}
        color="#FFF4E1"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-28}
        shadow-camera-right={28}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-bias={-0.0005}
      />
      <pointLight position={[-5, 3, 5]} intensity={1.4} color="#FFDDA4" distance={22} />
      <HouseArchitecture finishes={finishes} materialProfiles={materialProfiles} furniture={furniture} />
      <ContactShadows
        position={[0, 0.455, 0]}
        opacity={0.34}
        scale={22}
        blur={2.2}
        far={4}
        resolution={512}
        frames={1}
      />
      <StarPortal targetProgress={dampedProgress} />
      <DampedProgress source={progress} target={dampedProgress} />
      <HouseCamera
        targetProgress={dampedProgress}
        tourRoom={tourRoom}
        tourAnimating={tourAnimating}
        controlsRef={controlsRef}
        onTourComplete={onTourComplete}
      />
      <StaticShadowMap refreshKey={furniture} />
      <HouseInvalidation invalidateRef={invalidateRef} isActive={isActive} />
      <OrbitControls
        ref={controlsRef}
        target={[0, 2.5, 0]}
        enabled={Boolean(tourRoom) && !tourAnimating}
        enableDamping
        dampingFactor={0.08}
        enablePan
        minDistance={2.2}
        maxDistance={30}
      />
    </Canvas>
  );
}

function HouseInvalidation({ invalidateRef, isActive }) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidateRef.current = isActive ? invalidate : null;
    if (isActive) invalidate();
    return () => {
      if (invalidateRef.current === invalidate) invalidateRef.current = null;
    };
  }, [invalidate, invalidateRef, isActive]);

  return null;
}

function useScrollProgress(trackRef, viewportRef, progressRef, invalidateRef) {
  useEffect(() => {
    let frameId = 0;
    const update = (startAtZero = false) => {
      frameId = 0;
      const track = trackRef.current;
      const viewport = viewportRef.current;
      if (!track || !viewport) return;
      const bounds = track.getBoundingClientRect();
      const travel = Math.max(1, track.offsetHeight - window.innerHeight);
      const progress = startAtZero ? 0 : clamp(-bounds.top / travel);
      progressRef.current = progress;
      invalidateRef.current?.();
      const panel = clamp((progress - 0.25) / 0.2);
      const stats = clamp((progress - 0.45) / 0.2);
      const showreel = clamp((progress - 0.65) / 0.2);
      const footer = clamp((progress - 0.85) / 0.15);
      const metric = Math.round(stats * 2);
      const metrics = [
        `${Math.round(14200 * stats).toLocaleString("en-US")} SQ FT`,
        `${Math.round(38 * stats)} FT CANTILEVER`,
        `${Math.round(100 * stats)}% PASSIVE SOLAR`,
      ];
      viewport.style.setProperty("--intro-opacity", String(clamp(1 - progress / 0.25)));
      viewport.style.setProperty("--intro-shift", `${progress * -40}px`);
      viewport.style.setProperty("--intro-shift-positive", `${progress * 40}px`);
      viewport.style.setProperty("--panel-opacity", String(panel * clamp((0.47 - progress) / 0.06)));
      viewport.style.setProperty("--panel-shift", `${(1 - panel) * 38}vh`);
      viewport.style.setProperty("--stats-opacity", String(stats * clamp((0.69 - progress) / 0.05)));
      viewport.style.setProperty("--reel-entry", `${(1 - showreel) * 100}vh`);
      viewport.style.setProperty("--reel-curtain", `${footer * -105}vh`);
      viewport.style.setProperty("--footer-progress", String(footer));
      viewport.style.setProperty("--footer-shift", `${(1 - footer) * 110}vh`);
      viewport.style.setProperty("--portal-progress", String(clamp((progress - 0.65) / 0.2)));
      viewport.style.setProperty("--metrics-shift", `${-metric * 68}px`);
      const stage = progress < 0.25 ? "intro" : progress < 0.45 ? "interior" : progress < 0.65 ? "metrics" : progress < 0.85 ? "reel" : "footer";
      viewport.dataset.stage = stage;
      const materialPanel = viewport.querySelector(".copperline-material-panel");
      if (materialPanel) {
        materialPanel.inert = stage !== "interior" && viewport.dataset.customizerOpen !== "true";
      }
      const showreelElement = viewport.querySelector(".copperline-showreel");
      const footerElement = viewport.querySelector(".copperline-footer");
      if (showreelElement) {
        const showreelActive = progress >= 0.71 && progress < 0.86;
        showreelElement.dataset.active = String(showreelActive);
        showreelElement.inert = !showreelActive;
      }
      if (footerElement) {
        const footerActive = progress >= 0.9;
        footerElement.dataset.active = String(footerActive);
        footerElement.inert = !footerActive;
      }
      viewport.querySelectorAll("[data-metric]").forEach((item) => {
        const index = Number(item.dataset.metric);
        item.dataset.focused = String(index === metric);
        item.textContent = metrics[index];
      });
      viewport.querySelectorAll(".copperline-film-frame").forEach((frame, index) => {
        const zoom = clamp((showreel - index * 0.12) / 0.88);
        frame.style.setProperty("--film-depth", `${zoom * 210}px`);
        frame.style.setProperty("--film-scale", String(1 + zoom * 0.2));
      });
      viewport.querySelectorAll(".copperline-wordmark span").forEach((letter) => {
        letter.style.setProperty("--letter-rise", `${100 - footer * 100}%`);
        letter.style.setProperty("--letter-opacity", String(footer));
      });
    };
    const onScroll = () => {
      if (!frameId) frameId = window.requestAnimationFrame(update);
    };
    progressRef.current = 0;
    update(true);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, [invalidateRef, progressRef, trackRef, viewportRef]);
}

const showreelProjects = [
  { title: "Desert House", style: "desert", detail: "A shaded courtyard shaped around the evening light." },
  { title: "Casa del Sol", style: "courtyard", detail: "Quiet rooms gathered around a reflecting pool." },
  { title: "Saguaro Retreat", style: "retreat", detail: "A low pavilion set between stone and desert." },
];

export default function CopperlineHouseSite() {
  const trackRef = useRef(null);
  const viewportRef = useRef(null);
  const progressRef = useRef(0);
  const invalidateRef = useRef(null);
  const isActive = useElementVisibility(viewportRef);
  const [finishes, setFinishes] = useState(() => ({ ...colorSchemes[0].colors }));
  const [materialProfiles, setMaterialProfiles] = useState(() => ({ ...colorSchemes[0].materials }));
  const [activeScheme, setActiveScheme] = useState(colorSchemes[0].id);
  const [furniture, setFurniture] = useState(initialFurniture);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [tourRoomId, setTourRoomId] = useState(null);
  const [tourAnimating, setTourAnimating] = useState(false);
  const tourRoom = roomShots.find((room) => room.id === tourRoomId) ?? null;
  useScrollProgress(trackRef, viewportRef, progressRef, invalidateRef);
  useEffect(() => () => disposeCachedHouseModels(), []);
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    viewport.dataset.customizerOpen = String(customizerOpen);
    const panel = viewport.querySelector(".copperline-material-panel");
    if (panel) {
      panel.inert = !customizerOpen && viewport.dataset.stage !== "interior";
    }
  }, [customizerOpen]);

  return (
    <main className="copperline-track" ref={trackRef}>
      <div className="copperline-viewport" ref={viewportRef}>
        <div className="copperline-canvas">
          <HouseScene
            progress={progressRef}
            finishes={finishes}
            materialProfiles={materialProfiles}
            furniture={furniture}
            tourRoom={tourRoom}
            tourAnimating={tourAnimating}
            isActive={isActive}
            invalidateRef={invalidateRef}
            onTourComplete={() => setTourAnimating(false)}
          />
        </div>

        <div className="copperline-intro" aria-label="Copperline glass house in Scottsdale, Arizona">
          <span className="copperline-corner copperline-corner--tl">COPPERLINE</span>
          <span className="copperline-corner copperline-corner--tr">GLASS &amp; TIMBER</span>
          <span className="copperline-corner copperline-corner--bl">CANTILEVERED</span>
          <span className="copperline-corner copperline-corner--br">SCOTTSDALE, AZ</span>
        </div>

        <nav className="copperline-tour-controls" aria-label="Guided room tour">
          <span>Guided tour</span>
          {roomShots.map((room) => (
            <button
              type="button"
              key={room.id}
              aria-pressed={tourRoomId === room.id}
              onClick={() => {
                setTourRoomId(room.id);
                setTourAnimating(true);
              }}
            >
              {room.name}
            </button>
          ))}
          <button
            type="button"
            className="copperline-tour-scroll"
            aria-pressed={tourRoomId === null}
            onClick={() => {
              setTourRoomId(null);
              setTourAnimating(false);
            }}
          >
            Follow scroll
          </button>
          <button
            type="button"
            className="copperline-customizer-nav"
            aria-expanded={customizerOpen}
            aria-controls="copperline-finish-options"
            onClick={() => setCustomizerOpen((open) => !open)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            Customize
          </button>
        </nav>

        <section className="copperline-material-panel" aria-label="House finish customizer">
          <h2>Light moves through. The landscape stays close.</h2>
          <p>Designed for quiet mornings, long afternoons, and a lighter footprint on the land.</p>
          <button
            className="copperline-customizer-toggle"
            type="button"
            aria-expanded={customizerOpen}
            aria-controls="copperline-finish-options"
            onClick={() => setCustomizerOpen((open) => !open)}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Studio customizer</span>
            <ChevronDown className={customizerOpen ? "is-open" : ""} size={14} aria-hidden="true" />
          </button>
          <div className="copperline-customizer-options" id="copperline-finish-options" hidden={!customizerOpen}>
              <section className="copperline-customizer-section" aria-label="Architectural color schemes">
                <h3>Architectural palettes</h3>
                <div className="copperline-preset-grid">
                  {colorSchemes.map((scheme) => (
                    <button
                      className="copperline-preset-button"
                      type="button"
                      key={scheme.id}
                      aria-pressed={activeScheme === scheme.id}
                      onClick={() => {
                        setFinishes({ ...scheme.colors });
                        setMaterialProfiles({ ...scheme.materials });
                        setActiveScheme(scheme.id);
                      }}
                    >
                      <span className="copperline-preset-colors" aria-hidden="true">
                        {[scheme.colors.concrete, scheme.colors.timber, scheme.colors.sofa, scheme.colors.accent].map((color) => (
                          <i key={color} style={{ backgroundColor: color }} />
                        ))}
                      </span>
                      <span>{scheme.name}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="copperline-customizer-section" aria-label="Individual finish colors">
                <h3>Fine-tune finishes</h3>
                <div className="copperline-finish-groups">
                  {finishCategories.map((category) => (
                    <div className="copperline-customizer-group" role="group" aria-label={category.label} key={category.id}>
                      <span>{category.label}</span>
                      <div>
                        {category.finishes.map((finish) => (
                          <button
                            className="copperline-finish-swatch"
                            type="button"
                            key={finish.name}
                            aria-label={`${category.label}: ${finish.name}`}
                            aria-pressed={finishes[category.id] === finish.color}
                            onClick={() => {
                              setFinishes((current) => ({ ...current, [category.id]: finish.color }));
                              setActiveScheme(null);
                            }}
                          >
                            <i style={{ backgroundColor: finish.color }} />
                            <span>{finish.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              <section className="copperline-customizer-section" aria-label="Furniture layouts and visibility">
                <h3>Furniture &amp; layouts</h3>
                <div className="copperline-layout-control" role="group" aria-label="Living room seating layout">
                  <span>Living room seating</span>
                  <div>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={furniture.seating === "sectional"}
                      onClick={() => setFurniture((current) => ({ ...current, seating: "sectional" }))}
                    >
                      L-shape sectional
                    </button>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={furniture.seating === "minimalist"}
                      onClick={() => setFurniture((current) => ({ ...current, seating: "minimalist" }))}
                    >
                      Sofa + lounge chair
                    </button>
                  </div>
                </div>
                <div className="copperline-layout-control" role="group" aria-label="Media wall styling preset">
                  <span>Media wall styling</span>
                  <div>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={furniture.cabinet && !furniture.plant && !furniture.decor}
                      onClick={() => setFurniture((current) => ({ ...current, cabinet: true, plant: false, decor: false }))}
                    >
                      Minimalist
                    </button>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={furniture.cabinet && furniture.plant && furniture.decor}
                      onClick={() => setFurniture((current) => ({ ...current, cabinet: true, plant: true, decor: true }))}
                    >
                      Styled
                    </button>
                  </div>
                </div>
                <div className="copperline-layout-toggles" role="group" aria-label="Furniture visibility">
                  <button
                    type="button"
                    className="copperline-layout-toggle"
                    aria-pressed={furniture.cabinet}
                    onClick={() => setFurniture((current) => ({ ...current, cabinet: !current.cabinet }))}
                  >
                    <span>Fluted walnut cabinet</span><strong>{furniture.cabinet ? "On" : "Off"}</strong>
                  </button>
                  <button
                    type="button"
                    className="copperline-layout-toggle"
                    aria-pressed={furniture.plant}
                    onClick={() => setFurniture((current) => ({ ...current, plant: !current.plant }))}
                  >
                    <span>Corner potted plant</span><strong>{furniture.plant ? "On" : "Off"}</strong>
                  </button>
                  <button
                    type="button"
                    className="copperline-layout-toggle"
                    aria-pressed={furniture.decor}
                    onClick={() => setFurniture((current) => ({ ...current, decor: !current.decor }))}
                  >
                    <span>Ceramic vases &amp; framed art</span><strong>{furniture.decor ? "On" : "Off"}</strong>
                  </button>
                </div>
                <div className="copperline-layout-control" role="group" aria-label="Kitchen island seating">
                  <span>Kitchen island stools</span>
                  <div>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={furniture.stools}
                      onClick={() => setFurniture((current) => ({ ...current, stools: true }))}
                    >
                      3 modern counter stools
                    </button>
                    <button
                      type="button"
                      className="copperline-layout-option"
                      aria-pressed={!furniture.stools}
                      onClick={() => setFurniture((current) => ({ ...current, stools: false }))}
                    >
                      No stools
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="copperline-layout-toggle"
                  aria-pressed={furniture.patio}
                  onClick={() => setFurniture((current) => ({ ...current, patio: !current.patio }))}
                >
                  <span>Patio lounge chairs &amp; fire pit</span><strong>{furniture.patio ? "On" : "Off"}</strong>
                </button>
              </section>
          </div>
        </section>

        <section className="copperline-stats" aria-label="Architectural details">
          <div className="copperline-stats-label">A house measured in light, space, and intention</div>
          <div className="copperline-stat-drum">
            <span data-metric="0">14,200 SQ FT</span>
            <span data-metric="1">38 FT CANTILEVER</span>
            <span data-metric="2">100% PASSIVE SOLAR</span>
          </div>
        </section>

        <section className="copperline-showreel" aria-label="Architectural showreel" data-active="false" inert>
          <p className="copperline-showreel-heading">Spaces shaped by light and material</p>
          {showreelProjects.map((project) => (
            <article
              key={project.title}
              className="copperline-film-frame"
              tabIndex={0}
              aria-label={`${project.title}: ${project.detail}`}
            >
              <span>{project.title}</span>
              <small>{project.detail}</small>
            </article>
          ))}
        </section>

        <footer className="copperline-footer" data-active="false" inert>
          <p className="copperline-footer-copy">Desert-modern architecture, made to endure.</p>
          <h2 className="copperline-wordmark" aria-label="Copperline">
              {"COPPERLINE".split("").map((letter, index) => (
                <span key={`${letter}-${index}`} style={{ "--letter-index": index }}>{letter}</span>
              ))}
          </h2>
          <Link className="copperline-footer-link" to="/">EXPLORE ALL WEBSITES →</Link>
        </footer>
      </div>
    </main>
  );
}
