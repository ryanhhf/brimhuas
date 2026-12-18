import * as THREE from "three";
import { getBrushedRoughnessTexture } from "@/three/canGeometry";

export interface LabelUniforms {
  uSpot: { value: number };
  uLitRow: { value: number };
  uFrost: { value: number };
  uCondData: { value: THREE.Texture | null };
  uCondMist: { value: THREE.Texture | null };
}

export function createLabelMaterial(
  labelTex: THREE.Texture
): { material: THREE.MeshPhysicalMaterial; uniforms: LabelUniforms } {
  const uniforms: LabelUniforms = {
    uSpot: { value: 0 },
    uLitRow: { value: 0.35 },
    uFrost: { value: 0 },
    uCondData: { value: null },
    uCondMist: { value: null },
  };

  const material = new THREE.MeshPhysicalMaterial({
    map: labelTex,
    roughnessMap: getBrushedRoughnessTexture(),
    metalness: 0.15,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });

  material.customProgramCacheKey = () => "kilnhouse-label-v1";

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSpot = uniforms.uSpot;
    shader.uniforms.uLitRow = uniforms.uLitRow;
    shader.uniforms.uFrost = uniforms.uFrost;
    shader.uniforms.uCondData = uniforms.uCondData;
    shader.uniforms.uCondMist = uniforms.uCondMist;

    shader.fragmentShader =
      `
      uniform float uSpot;
      uniform float uLitRow;
      uniform float uFrost;
      uniform sampler2D uCondData;
      uniform sampler2D uCondMist;
      ` + shader.fragmentShader;

    // Refraction & frost + read-the-can spotlight on diffuseColor
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #ifdef USE_MAP
        vec2 lblUv = vMapUv;
        float frostAmt = clamp(uFrost, 0.0, 1.0);
        vec4 cData = vec4(0.5, 0.5, 0.0, 1.0);
        float mistVal = 0.0;
        if (frostAmt > 0.005) {
          cData = texture2D(uCondData, lblUv);
          mistVal = texture2D(uCondMist, lblUv).r;
          vec2 refractOff = (cData.rg - 0.5) * 0.032 * frostAmt;
          lblUv = vec2(fract(lblUv.x + refractOff.x), clamp(lblUv.y + refractOff.y, 0.002, 0.998));
        }
        vec4 sampledDiffuseColor = texture2D(map, lblUv);

        if (frostAmt > 0.005) {
          float bead = cData.b;
          // Wet print under beads deepens
          sampledDiffuseColor.rgb *= mix(1.0, 0.84, bead * frostAmt);
          // Mist pales print softly
          sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, vec3(0.84, 0.90, 0.96), mistVal * 0.34 * frostAmt);
          // Bead wall darkening + lower-edge caustic highlight
          float wall = smoothstep(0.08, 0.25, bead) * (1.0 - smoothstep(0.45, 0.85, bead));
          sampledDiffuseColor.rgb *= (1.0 - wall * 0.25 * frostAmt);
          float caustic = smoothstep(0.3, 0.9, cData.g - 0.5) * bead;
          sampledDiffuseColor.rgb += vec3(0.28, 0.32, 0.38) * caustic * frostAmt;
        }

        // Read-the-can spotlight: drops label to 12% and sweeps a warm narrow band down the back
        if (uSpot > 0.005) {
          float yFromTop = 1.0 - vMapUv.y;
          float dist = abs(yFromTop - uLitRow);
          float band = exp(-(dist * dist) / (2.0 * 0.028 * 0.028));
          float spill = exp(-(dist * dist) / (2.0 * 0.11 * 0.11)) * 0.25;
          float backMask = smoothstep(0.18, 0.0, min(vMapUv.x, 1.0 - vMapUv.x));
          float litFactor = 0.12 + (band * 1.15 + spill) * backMask;
          vec3 warmTint = mix(vec3(1.0), vec3(1.18, 0.92, 0.72), band * backMask);
          sampledDiffuseColor.rgb *= mix(1.0, litFactor, uSpot);
          sampledDiffuseColor.rgb *= mix(vec3(1.0), warmTint, uSpot);
        }

        diffuseColor *= sampledDiffuseColor;
      #endif
      `
    );

    // Roughen frosted mist areas
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `
      #include <roughnessmap_fragment>
      if (uFrost > 0.005) {
        float mR = texture2D(uCondMist, vMapUv).r;
        float bR = texture2D(uCondData, vMapUv).b;
        roughnessFactor = mix(roughnessFactor, 0.72, mR * uFrost * 0.75);
        roughnessFactor = mix(roughnessFactor, 0.05, bR * uFrost);
      }
      `
    );
  };

  return { material, uniforms };
}

export function createSheenMaterial(): {
  material: THREE.MeshPhysicalMaterial;
  uniforms: { uFrost: { value: number }; uCondData: { value: THREE.Texture | null } };
} {
  const uniforms = {
    uFrost: { value: 0 },
    uCondData: { value: null as THREE.Texture | null },
  };

  const material = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0.05,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });

  material.customProgramCacheKey = () => "kilnhouse-sheen-v1";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uFrost = uniforms.uFrost;
    shader.uniforms.uCondData = uniforms.uCondData;

    shader.fragmentShader =
      `
      uniform float uFrost;
      uniform sampler2D uCondData;
      ` + shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `
      #include <dithering_fragment>
      float beadMask = texture2D(uCondData, vUv).b;
      float glint = smoothstep(0.28, 0.75, beadMask) * uFrost;
      gl_FragColor.a *= glint * 0.75;
      `
    );
  };

  return { material, uniforms };
}

export function createMetalMaterial(tintColor = "#d9dfe5"): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    color: tintColor,
    metalness: 1.0,
    roughness: 0.2,
  });

  mat.customProgramCacheKey = () => "kilnhouse-metal-ao-v1";
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <common>",
      `#include <common>
       varying vec3 vLocalPos;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
       vLocalPos = position;`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      `#include <common>
       varying vec3 vLocalPos;`
    );
    // Subtle AO in lid countersink & under pull-tab
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <dithering_fragment>",
      `
      #include <dithering_fragment>
      if (vLocalPos.y > 0.74) {
        float r = length(vLocalPos.xz);
        float countersinkAO = smoothstep(0.275, 0.24, r) * 0.22;
        float tabAO = smoothstep(0.14, 0.02, length(vLocalPos.xz - vec2(0.01, -0.02))) * 0.22;
        gl_FragColor.rgb *= (1.0 - max(countersinkAO, tabAO));
      }
      `
    );
  };

  return mat;
}
