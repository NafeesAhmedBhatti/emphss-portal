/**
 * Compresses an uploaded image File into a crisp passport-friendly JPEG data URL
 * (max 480x560, ~45-110 KB) suitable for student & teacher ID cards and profile updates.
 */
export function compressStudentPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Please select a valid image file (JPG, PNG, or WebP)."));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Unable to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const renderAt = (maxW: number, maxH: number, quality: number): string => {
          const scale = Math.min(1, maxW / img.width, maxH / img.height);
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            throw new Error("Canvas not supported.");
          }
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.fillStyle = "#FFFFFF";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL("image/jpeg", quality);
        };

        try {
          let out = renderAt(480, 560, 0.88);
          if (out.length > 480_000) {
            out = renderAt(360, 420, 0.82);
          }
          resolve(out);
        } catch (err) {
          reject(
            err instanceof Error ? err : new Error("Unable to process image.")
          );
        }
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
 * Prepares a homework notebook / textbook / blackboard photo at 100% REAL ORIGINAL QUALITY
 * so every single handwritten letter & diagram is crystal-clear and readable:
 * - ANY JPG, PNG, or WebP file <= 4.0 MB is uploaded PIXEL-FOR-PIXEL UNTOUCHED (ZERO compression,
 *   ZERO resizing, ZERO canvas blur!).
 * - Only huge raw camera photos (> 4.0 MB, e.g. 8–20 MB phone shots) are gently scaled to
 *   ultra-sharp 3200px @ 0.95 JPEG quality so they fit cleanly under the 4.2 MB upload limit.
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
    const isDirectMime =
      file.type === "image/jpeg" ||
      file.type === "image/jpg" ||
      file.type === "image/png" ||
      file.type === "image/webp";

    // ZERO-LOSS ORIGINAL PASS-THROUGH: Keep exact real pixels untouched up to 4.0 MB!
    if (isDirectMime && file.size > 0 && file.size <= 4_000_000) {
      const ext =
        file.type === "image/png"
          ? "png"
          : file.type === "image/webp"
            ? "webp"
            : "jpg";
      return {
        blob: file,
        previewUrl: objectUrl,
        width: naturalW,
        height: naturalH,
        mimeType: file.type === "image/jpg" ? "image/jpeg" : file.type,
        fileName: file.name || `homework-original.${ext}`,
      };
    }

    // Only huge (> 4 MB) raw camera images or HEIC/BMP get high-resolution 3200px @ 0.95 encoding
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

    let result = await renderBlob(3200, 0.95);
    if (result.blob.size > 3_900_000) {
      result = await renderBlob(2600, 0.92);
    }
    if (result.blob.size > 3_900_000) {
      result = await renderBlob(2200, 0.9);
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
