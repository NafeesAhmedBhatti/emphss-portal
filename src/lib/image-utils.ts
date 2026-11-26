/**
 * Automatic Studio White Background & Passport Photo Processor.
 * Converts uploaded mobile camera portraits into crisp, lightweight (~35-65KB)
 * JPEG data URLs with automatic studio white background conversion.
 */

function colorDistSq(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number
): number {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Perceptual RGB weights
  return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
}

function isInsidePortraitCore(nx: number, ny: number): boolean {
  // Head/Face core oval (center-top)
  const fdx = (nx - 0.5) / 0.23;
  const fdy = (ny - 0.38) / 0.23;
  if (fdx * fdx + fdy * fdy <= 1.0) return true;

  // Neck & Chest core (center-bottom)
  const tdx = (nx - 0.5) / 0.33;
  const tdy = (ny - 0.84) / 0.26;
  if (tdx * tdx + tdy * tdy <= 1.0) return true;

  return false;
}

function applyStudioWhiteBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const total = width * height;

  // 1. Collect border seed samples along top, upper-left, and upper-right edges
  const samples: Array<[number, number, number]> = [];
  const stepX = Math.max(2, Math.floor(width / 24));
  const stepY = Math.max(2, Math.floor(height / 24));

  for (let x = 0; x < width; x += stepX) {
    const idx = x * 4;
    samples.push([data[idx], data[idx + 1], data[idx + 2]]);
  }
  const maxBorderY = Math.floor(height * 0.72);
  for (let y = 0; y < maxBorderY; y += stepY) {
    const leftIdx = y * width * 4;
    const rightIdx = (y * width + (width - 1)) * 4;
    samples.push([data[leftIdx], data[leftIdx + 1], data[leftIdx + 2]]);
    samples.push([data[rightIdx], data[rightIdx + 1], data[rightIdx + 2]]);
  }

  // 2. Flood-fill from outer border pixels (top, left, right)
  const mask = new Uint8Array(total); // 0 = unvisited, 1 = background, 2 = foreground
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  function tryEnqueue(x: number, y: number, parentR: number, parentG: number, parentB: number) {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const pos = y * width + x;
    if (mask[pos] !== 0) return;

    const nx = x / width;
    const ny = y / height;
    if (isInsidePortraitCore(nx, ny)) {
      mask[pos] = 2;
      return;
    }

    const pIdx = pos * 4;
    const r = data[pIdx];
    const g = data[pIdx + 1];
    const b = data[pIdx + 2];

    // Check similarity to parent pixel and to border samples
    const stepDiff = colorDistSq(r, g, b, parentR, parentG, parentB);
    if (stepDiff > 680) return;

    let minSampleDist = 1e9;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const d = colorDistSq(r, g, b, s[0], s[1], s[2]);
      if (d < minSampleDist) minSampleDist = d;
    }

    // Tighter threshold near the center silhouette, slightly looser near outer edges
    const edgeFactor =
      Math.min(nx, 1 - nx, ny) < 0.12 ? 2200 : 1350;

    if (minSampleDist <= edgeFactor) {
      mask[pos] = 1;
      queue[tail++] = pos;
    }
  }

  // Seed top edge
  for (let x = 0; x < width; x++) {
    const idx = x * 4;
    tryEnqueue(x, 0, data[idx], data[idx + 1], data[idx + 2]);
  }
  // Seed left & right edges (upper 78%)
  const seedMaxY = Math.floor(height * 0.78);
  for (let y = 1; y < seedMaxY; y++) {
    const lIdx = y * width * 4;
    tryEnqueue(0, y, data[lIdx], data[lIdx + 1], data[lIdx + 2]);
    const rIdx = (y * width + (width - 1)) * 4;
    tryEnqueue(width - 1, y, data[rIdx], data[rIdx + 1], data[rIdx + 2]);
  }

  while (head < tail) {
    const pos = queue[head++];
    const x = pos % width;
    const y = (pos - x) / width;
    const pIdx = pos * 4;
    const pr = data[pIdx];
    const pg = data[pIdx + 1];
    const pb = data[pIdx + 2];

    tryEnqueue(x + 1, y, pr, pg, pb);
    tryEnqueue(x - 1, y, pr, pg, pb);
    tryEnqueue(x, y + 1, pr, pg, pb);
    tryEnqueue(x, y - 1, pr, pg, pb);
  }

  // 3. Soft 2-pass box feathering on the background mask for smooth hair/shoulder edges
  const alpha = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    alpha[i] = mask[i] === 1 ? 1.0 : 0.0;
  }

  const temp = new Float32Array(total);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = y * width + x;
      temp[p] =
        (alpha[p] * 2 +
          alpha[p - 1] +
          alpha[p + 1] +
          alpha[p - width] +
          alpha[p + width]) /
        6;
    }
  }

  // 4. Blend background pixels to pure studio white (#FFFFFF)
  for (let i = 0; i < total; i++) {
    const bgWeight = mask[i] === 1 ? Math.max(alpha[i], temp[i]) : temp[i] * 0.65;
    if (bgWeight > 0.01) {
      const idx = i * 4;
      data[idx] = Math.round(data[idx] * (1 - bgWeight) + 255 * bgWeight);
      data[idx + 1] = Math.round(data[idx + 1] * (1 - bgWeight) + 255 * bgWeight);
      data[idx + 2] = Math.round(data[idx + 2] * (1 - bgWeight) + 255 * bgWeight);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

export async function processPassportPhotoVariants(
  file: File,
  maxSize = 420,
  quality = 0.82
): Promise<{ whiteBgDataUrl: string; originalDataUrl: string }> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select a valid image file (JPG, PNG, or WebP).");
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error("Failed to read the selected photo."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxSize) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Browser canvas is not supported."));
          return;
        }

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const originalDataUrl = canvas.toDataURL("image/jpeg", quality);

        try {
          applyStudioWhiteBackground(ctx, width, height);
        } catch {
          // Fallback to original if canvas pixel manipulation is restricted
        }
        const whiteBgDataUrl = canvas.toDataURL("image/jpeg", quality);

        resolve({ whiteBgDataUrl, originalDataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function compressStudentPhoto(
  file: File,
  maxSize = 420,
  quality = 0.82
): Promise<string> {
  const { whiteBgDataUrl } = await processPassportPhotoVariants(
    file,
    maxSize,
    quality
  );
  return whiteBgDataUrl;
}
