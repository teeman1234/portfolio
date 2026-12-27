import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { Sky } from "three/addons/objects/Sky.js";

const DAYLIGHT_HDR_PATH = "/hdr/kloofendal_48d_partly_cloudy_puresky_1k.hdr";

export function usePbrTextureSet(
  assetName,
  repeatX,
  repeatY,
  roughnessSuffix = "rough",
  textureDirectory = "/textures",
) {
  const textures = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const loadTexture = (suffix, colorSpace) => {
      const path = `${textureDirectory}/${assetName}_${suffix}_1k.jpg`;
      const texture = loader.load(
        path,
        undefined,
        undefined,
        (error) => console.error(`Unable to load PBR texture "${path}".`, error),
      );
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
      texture.repeat.set(repeatX, repeatY);
      texture.colorSpace = colorSpace;
      texture.anisotropy = 4;
      return texture;
    };

    return {
      map: loadTexture("diff", THREE.SRGBColorSpace),
      normalMap: loadTexture("nor_gl", THREE.NoColorSpace),
      roughnessMap: loadTexture(roughnessSuffix, THREE.NoColorSpace),
    };
  }, [assetName, repeatX, repeatY, roughnessSuffix, textureDirectory]);

  useEffect(() => () => {
    Object.values(textures).forEach((texture) => texture.dispose());
  }, [textures]);

  return textures;
}

export function HDRIEnvironment({
  path = DAYLIGHT_HDR_PATH,
  intensity = 0.85,
  backgroundSky = false,
}) {
  const { gl, scene } = useThree();

  useEffect(() => {
    let disposed = false;
    let environmentTarget = null;
    const previousEnvironment = scene.environment;
    const previousBackground = scene.background;
    const previousIntensity = scene.environmentIntensity;
    const previousBackgroundBlurriness = scene.backgroundBlurriness;
    const pmremGenerator = new THREE.PMREMGenerator(gl);
    pmremGenerator.compileEquirectangularShader();
    const loader = new RGBELoader();
    const sky = backgroundSky ? new Sky() : null;

    if (sky) {
      sky.scale.setScalar(105);
      sky.material.depthWrite = false;
      sky.renderOrder = -1000;
      sky.material.uniforms.turbidity.value = 3;
      sky.material.uniforms.rayleigh.value = 1.5;
      sky.material.uniforms.mieCoefficient.value = 0.004;
      sky.material.uniforms.mieDirectionalG.value = 0.82;
      sky.material.uniforms.sunPosition.value.setFromSphericalCoords(
        1,
        THREE.MathUtils.degToRad(47),
        THREE.MathUtils.degToRad(145),
      );
      scene.add(sky);
      scene.background = new THREE.Color("#b7d2e5");
    }
    scene.backgroundBlurriness = 0;

    loader.load(
      path,
      (hdrTexture) => {
        if (disposed) {
          hdrTexture.dispose();
          pmremGenerator.dispose();
          return;
        }

        hdrTexture.mapping = THREE.EquirectangularReflectionMapping;
        environmentTarget = pmremGenerator.fromEquirectangular(hdrTexture);
        hdrTexture.dispose();
        scene.environment = environmentTarget.texture;
        if (!backgroundSky) scene.background = environmentTarget.texture;
        scene.environmentIntensity = intensity;
        pmremGenerator.dispose();
      },
      undefined,
      (error) => {
        pmremGenerator.dispose();
        console.error(`Unable to load daylight HDRI "${path}".`, error);
      },
    );

    return () => {
      disposed = true;
      if (scene.environment === environmentTarget?.texture) scene.environment = previousEnvironment;
      if (sky) scene.remove(sky);
      if (scene.background === environmentTarget?.texture || sky) scene.background = previousBackground;
      scene.environmentIntensity = previousIntensity;
      scene.backgroundBlurriness = previousBackgroundBlurriness;
      environmentTarget?.dispose();
      pmremGenerator.dispose();
    };
  }, [backgroundSky, gl, intensity, path, scene]);

  return null;
}
