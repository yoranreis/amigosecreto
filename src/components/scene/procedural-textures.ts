import * as THREE from "three";

export interface ProceduralAtelierTextures {
  paperBump: THREE.CanvasTexture;
  paperRoughness: THREE.CanvasTexture;
  ribbonBump: THREE.CanvasTexture;
  ribbonRoughness: THREE.CanvasTexture;
  bokehGlow: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates crisp 512x512 procedural PBR maps for velvet-cotton paper,
 * ribbed champagne grosgrain silk, and soft bokeh golden stardust.
 */
export function createAtelierProceduralTextures(): ProceduralAtelierTextures {
  const size = 512;

  // 1. Velvet-Cotton Paper subtle crosshatch weave bump & roughness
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

    let seed = 4291337;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const idx = (y * size + x) * 4;
        const grain = rand();
        const weave =
          Math.sin(x * 0.45) * Math.cos(y * 0.45) * 14 +
          Math.sin((x + y) * 0.08) * 8;
        const bumpVal = Math.max(
          0,
          Math.min(255, Math.floor(128 + (grain - 0.5) * 42 + weave))
        );
        bumpImg.data[idx] = bumpVal;
        bumpImg.data[idx + 1] = bumpVal;
        bumpImg.data[idx + 2] = bumpVal;
        bumpImg.data[idx + 3] = 255;

        // Velvet-cotton matte finish (roughness 0.72 - 0.86)
        const roughVal = Math.max(
          178,
          Math.min(226, Math.floor(202 + (grain - 0.5) * 26 - weave * 0.4))
        );
        roughImg.data[idx] = roughVal;
        roughImg.data[idx + 1] = roughVal;
        roughImg.data[idx + 2] = roughVal;
        roughImg.data[idx + 3] = 255;
      }
    }
    pCtx.putImageData(bumpImg, 0, 0);
    prCtx.putImageData(roughImg, 0, 0);
  }

  // 2. Ribbed Grosgrain Champagne Silk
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
      const ridge = Math.sin((y / size) * Math.PI * 144) * 0.5 + 0.5;
      const b = Math.floor(88 + ridge * 136);
      rCtx.fillStyle = `rgb(${b},${b},${b})`;
      rCtx.fillRect(0, y, size, 1);

      const rg = Math.floor(56 + (1 - ridge) * 38);
      rrCtx.fillStyle = `rgb(${rg},${rg},${rg})`;
      rrCtx.fillRect(0, y, size, 1);
    }
  }

  // 3. Soft Radial Bokeh Glow Sprite for Golden Stardust (zero hard circles)
  const bokehCanvas = document.createElement("canvas");
  bokehCanvas.width = 64;
  bokehCanvas.height = 64;
  const bCtx = bokehCanvas.getContext("2d");
  if (bCtx) {
    const grad = bCtx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0.0, "rgba(255, 246, 214, 1)");
    grad.addColorStop(0.28, "rgba(242, 212, 146, 0.78)");
    grad.addColorStop(0.62, "rgba(216, 180, 108, 0.22)");
    grad.addColorStop(1.0, "rgba(216, 180, 108, 0)");
    bCtx.fillStyle = grad;
    bCtx.fillRect(0, 0, 64, 64);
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
  const ribbonBump = configure(ribCanvas, 1, 4);
  const ribbonRoughness = configure(ribRoughCanvas, 1, 4);

  const bokehGlow = new THREE.CanvasTexture(bokehCanvas);
  bokehGlow.needsUpdate = true;

  return {
    paperBump,
    paperRoughness,
    ribbonBump,
    ribbonRoughness,
    bokehGlow,
    dispose: () => {
      paperBump.dispose();
      paperRoughness.dispose();
      ribbonBump.dispose();
      ribbonRoughness.dispose();
      bokehGlow.dispose();
    },
  };
}
