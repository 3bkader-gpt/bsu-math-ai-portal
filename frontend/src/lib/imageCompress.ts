/**
 * Client-side image compression optimized for Arabic handwritten exam photos.
 * Uses 1600px max dimension and 0.85 JPEG quality so 10-row observation tables
 * and Arabic numerals remain crisp without wasting mobile bandwidth or API tokens.
 */
export interface CompressedImage {
  file: File;
  previewUrl: string;
  originalBytes: number;
  compressedBytes: number;
}

export async function compressExamImage(
  file: File,
  maxDimension = 1600,
  quality = 0.85
): Promise<CompressedImage> {
  const originalBytes = file.size;

  // Load image into an HTMLImageElement via object URL (works across iOS/Android/Desktop)
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة المحددة.'));
      el.src = objectUrl;
    });

    const { naturalWidth: w, naturalHeight: h } = img;
    const scale = Math.min(1, maxDimension / Math.max(w, h));
    const targetW = Math.max(1, Math.round(w * scale));
    const targetH = Math.max(1, Math.round(h * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('المتصفح لا يدعم ضغط الصور حالياً.');
    }

    // White background so transparent PNGs render legibly as JPEG
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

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
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Rotates an already-compressed exam image 90 degrees clockwise in memory
 * so students can straighten sideways photos before grading.
 */
export async function rotateExamImage90(
  current: CompressedImage,
  quality = 0.85
): Promise<CompressedImage> {
  const objectUrl = URL.createObjectURL(current.file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر تدوير الصورة.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalHeight;
    canvas.height = img.naturalWidth;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('المتصفح لا يدعم تدوير الصور حالياً.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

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
    URL.revokeObjectURL(objectUrl);
  }
}
