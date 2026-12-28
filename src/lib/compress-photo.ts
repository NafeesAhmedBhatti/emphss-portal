/**
 * Compresses an uploaded image File into a crisp passport-friendly JPEG data URL
 * (max 360x420, ~35-65 KB) suitable for student ID cards and correction requests.
 */
export function compressStudentPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (JPG or PNG)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxW = 360;
        const maxH = 420;
        const scale = Math.min(1, maxW / img.width, maxH / img.height);
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported."));
          return;
        }
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export interface PreparedHdHomeworkPhoto {
  blob: Blob;
  previewUrl: string;
  width: number;
  height: number;
  mimeType: string;
  fileName: string;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error("Failed to encode HD image."));
      },
      mimeType,
      quality
    );
  });
}

function loadImageFromFile(
  file: File
): Promise<{ img: HTMLImageElement; objectUrl: string }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Invalid image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Prepares a homework notebook / textbook / blackboard photo in CRYSTAL-CLEAR FULL HD
 * so even small handwritten notes & diagrams stay 100% readable when zoomed in:
 * - Preserves lossless PNG / crisp WebP untouched when <= 2200px & <= 2.2 MB (zero re-compression blur!)
 * - Renders camera photos / large images at up to 2200px (longest side) @ 0.92 JPEG quality
 *   using high-quality canvas resampling, never crushing below 1800px / 0.84 quality.
 */
export async function prepareHdHomeworkPhotoBlob(
  file: File
): Promise<PreparedHdHomeworkPhoto> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select valid image files (JPG, PNG, or WebP).");
  }

  const { img, objectUrl } = await loadImageFromFile(file);
  try {
    const naturalW = img.naturalWidth || img.width;
    const naturalH = img.naturalHeight || img.height;
    const longest = Math.max(naturalW, naturalH);

    // Lossless PNG or crisp WebP already within HD bounds: keep pixel-for-pixel original!
    if (
      (file.type === "image/png" || file.type === "image/webp") &&
      longest <= 2200 &&
      file.size <= 2_400_000
    ) {
      return {
        blob: file,
        previewUrl: objectUrl,
        width: naturalW,
        height: naturalH,
        mimeType: file.type,
        fileName: file.name || `homework.${file.type === "image/png" ? "png" : "webp"}`,
      };
    }

    // Draw via canvas (auto-bakes phone EXIF orientation safely even for older Android browsers)
    const renderBlob = async (maxSide: number, quality: number) => {
      const scale = Math.min(1, maxSide / Math.max(naturalW, naturalH));
      const w = Math.max(1, Math.round(naturalW * scale));
      const h = Math.max(1, Math.round(naturalH * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas not supported.");
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, "image/jpeg", quality);
      return { blob, w, h };
    };

    // High-clarity HD ladder (NEVER crushes to blurry passport/thumbnail sizes!)
    let result = await renderBlob(2200, 0.92);
    if (result.blob.size > 2_400_000) {
      result = await renderBlob(2000, 0.88);
    }
    if (result.blob.size > 2_400_000) {
      result = await renderBlob(1800, 0.84);
    }

    URL.revokeObjectURL(objectUrl);
    const previewUrl = URL.createObjectURL(result.blob);
    return {
      blob: result.blob,
      previewUrl,
      width: result.w,
      height: result.h,
      mimeType: "image/jpeg",
      fileName: "homework-hd.jpg",
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err instanceof Error ? err : new Error("Failed to prepare HD photo.");
  }
}

/**
 * Legacy fallback data-URL encoder (also upgraded to crisp HD 1800px @ 0.88 quality).
 */
export function compressHomeworkPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select valid image files (JPG, PNG, or WebP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const renderAt = (maxSide: number, quality: number): string => {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) throw new Error("Canvas not supported.");
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL("image/jpeg", quality);
        };

        try {
          let out = renderAt(1800, 0.88);
          if (out.length > 1_900_000) {
            out = renderAt(1600, 0.84);
          }
          if (out.length > 1_900_000) {
            out = renderAt(1400, 0.8);
          }
          resolve(out);
        } catch (err) {
          reject(err instanceof Error ? err : new Error("Failed to compress photo."));
        }
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}
