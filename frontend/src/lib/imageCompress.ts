/**
 * Client-side image compression optimized for Arabic handwritten exam photos.
 * Decodes with EXIF orientation ('from-image') via createImageBitmap when available,
 * and encodes RGB JPEG at 2048px max / 0.90 quality for crisp Arabic handwriting and small digits.
 */
export interface CompressedImage {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

async function decodeWithExif(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  // Prefer createImageBitmap with EXIF orientation handling
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fallback for older browsers that reject options object
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة المحددة.'));
      el.src = objectUrl;
    });
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

export async function compressExamImage(
  file: File,
  maxDimension = 2048,
  quality = 0.9
): Promise<CompressedImage> {
  const originalBytes = file.size;
  const decoded = await decodeWithExif(file);

  try {
    const { source, width: w, height: h } = decoded;
    const scale = Math.min(1, maxDimension / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('المتصفح لا يدعم ضغط الصور حالياً.');
    }

    // Solid white RGB base so transparent inputs stay legible
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(source, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('فشل ضغط الصورة.'))),
        'image/jpeg',
        quality
      );
    });

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'exam_page';
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });

    const previewUrl = URL.createObjectURL(blob);
    return {
      file: compressedFile,
      previewUrl,
      originalBytes,
      compressedBytes: compressedFile.size,
    };
  } finally {
    decoded.cleanup();
  }
}

/**
 * Optional manual fallback: rotates an already-compressed exam image 90° clockwise in memory.
 */
export async function rotateExamImage90(
  current: CompressedImage,
  quality = 0.9
): Promise<CompressedImage> {
  const decoded = await decodeWithExif(current.file);
  try {
    const { source, width: w, height: h } = decoded;
    const canvas = document.createElement('canvas');
    canvas.width = h;
    canvas.height = w;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('المتصفح لا يدعم تدوير الصور حالياً.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(source, -w / 2, -h / 2);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('فشل حفظ الصورة بعد التدوير.'))),
        'image/jpeg',
        quality
      );
    });

    const rotatedFile = new File([blob], current.file.name, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
    const previewUrl = URL.createObjectURL(blob);
    return {
      file: rotatedFile,
      previewUrl,
      originalBytes: current.originalBytes,
      compressedBytes: rotatedFile.size,
    };
  } finally {
    decoded.cleanup();
  }
}
