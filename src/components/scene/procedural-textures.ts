import * as THREE from "three";

export interface ProceduralAtelierTextures {
  paperBump: THREE.CanvasTexture;
  paperRoughness: THREE.CanvasTexture;
  ribbonBump: THREE.CanvasTexture;
  ribbonRoughness: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates compact procedural PBR textures in memory so the 3D scene achieves
 * tactile cotton paper and grosgrain silk realism with zero network asset weight.
 */
export function createAtelierProceduralTextures(): ProceduralAtelierTextures {
  const size = 256;

  // 1. Heavyweight Cotton Paper micro-grain bump & roughness
  const paperCanvas = document.createElement("canvas");
  paperCanvas.width = size;
  paperCanvas.height = size;
  const pCtx = paperCanvas.getContext("2d");

  const paperRoughCanvas = document.createElement("canvas");
  paperRoughCanvas.width = size;
  paperRoughCanvas.height = size;
  const prCtx = paperRoughCanvas.getContext("2d");

  if (pCtx && prCtx) {
    const bumpImg = pCtx.createImageData(size, size);
    const roughImg = prCtx.createImageData(size, size);

    // Deterministic seeded PRNG for consistent organic cotton fibers
    let seed = 133742;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const n1 = rand();
        const wave =
          Math.sin((x * 0.14 + y * 0.07)) * 0.5 +
          Math.cos((y * 0.19 - x * 0.05)) * 0.5;
        const bumpVal = Math.max(0, Math.min(255, Math.floor(124 + (n1 - 0.5) * 46 + wave * 12)));
        bumpImg.data[idx] = bumpVal;
        bumpImg.data[idx + 1] = bumpVal;
        bumpImg.data[idx + 2] = bumpVal;
        bumpImg.data[idx + 3] = 255;

        // Matte cotton roughness around 0.78–0.90 (200–230)
        const roughVal = Math.max(185, Math.min(242, Math.floor(212 + (n1 - 0.5) * 24)));
        roughImg.data[idx] = roughVal;
        roughImg.data[idx + 1] = roughVal;
        roughImg.data[idx + 2] = roughVal;
        roughImg.data[idx + 3] = 255;
      }
    }
    pCtx.putImageData(bumpImg, 0, 0);
    prCtx.putImageData(roughImg, 0, 0);

    // Subtle fine pressed fibers
    pCtx.strokeStyle = "rgba(255,255,255,0.08)";
    pCtx.lineWidth = 0.7;
    for (let i = 0; i < 160; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      const len = 4 + rand() * 14;
      const ang = rand() * Math.PI * 2;
      pCtx.beginPath();
      pCtx.moveTo(fx, fy);
      pCtx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      pCtx.stroke();
    }
  }

  // 2. Grosgrain Silk Ribbon fine horizontal ridges
  const ribCanvas = document.createElement("canvas");
  ribCanvas.width = size;
  ribCanvas.height = size;
  const rCtx = ribCanvas.getContext("2d");

  const ribRoughCanvas = document.createElement("canvas");
  ribRoughCanvas.width = size;
  ribRoughCanvas.height = size;
  const rrCtx = ribRoughCanvas.getContext("2d");

  if (rCtx && rrCtx) {
    for (let y = 0; y < size; y++) {
      const ridge = Math.sin((y / size) * Math.PI * 96) * 0.5 + 0.5;
      const b = Math.floor(96 + ridge * 115);
      rCtx.fillStyle = `rgb(${b},${b},${b})`;
      rCtx.fillRect(0, y, size, 1);

      // Satin sheen roughness oscillating smoothly between 0.30 and 0.48
      const rg = Math.floor(82 + (1 - ridge) * 44);
      rrCtx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rrCtx.fillRect(0, y, size, 1);
    }
  }

  const configure = (canvas: HTMLCanvasElement, repeatX: number, repeatY: number) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.needsUpdate = true;
    return tex;
  };

  const paperBump = configure(paperCanvas, 2, 2);
  const paperRoughness = configure(paperRoughCanvas, 2, 2);
  const ribbonBump = configure(ribCanvas, 1, 3);
  const ribbonRoughness = configure(ribRoughCanvas, 1, 3);

  return {
    paperBump,
    paperRoughness,
    ribbonBump,
    ribbonRoughness,
    dispose: () => {
      paperBump.dispose();
      paperRoughness.dispose();
      ribbonBump.dispose();
      ribbonRoughness.dispose();
    },
  };
}
