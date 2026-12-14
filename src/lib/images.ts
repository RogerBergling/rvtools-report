export interface ProcessedImage {
  blob: Blob;
  mime: string;
  width: number;
  height: number;
}

const ACCEPTED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 20 * 1024 * 1024;

async function decodeImage(blob: Blob): Promise<ImageBitmap | HTMLImageElement> {
  if ('createImageBitmap' in window) {
    return createImageBitmap(blob);
  }
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return image;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}

function canvasBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('The browser could not encode this image.'));
      },
      mime,
      quality,
    );
  });
}

export async function processUploadedImage(
  file: File,
  kind: 'screenshot' | 'logo',
): Promise<ProcessedImage> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
    throw new Error('unsupported-image-type');
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('image-too-large');
  }
  const decoded = await decodeImage(file);
  const sourceWidth = 'width' in decoded ? decoded.width : 0;
  const sourceHeight = 'height' in decoded ? decoded.height : 0;
  if (sourceWidth <= 0 || sourceHeight <= 0) {
    throw new Error('invalid-image');
  }
  const maxDimension = kind === 'logo' ? 900 : 2_000;
  const scale = Math.min(1, maxDimension / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas-unavailable');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  if (kind === 'screenshot') {
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, width, height);
  }
  context.drawImage(decoded as CanvasImageSource, 0, 0, width, height);
  if ('close' in decoded) decoded.close();

  if (kind === 'logo') {
    const blob = await canvasBlob(canvas, 'image/png', 1);
    return { blob, mime: 'image/png', width, height };
  }
  let blob: Blob;
  try {
    blob = await canvasBlob(canvas, 'image/webp', 0.9);
  } catch {
    blob = await canvasBlob(canvas, 'image/jpeg', 0.9);
  }
  return { blob, mime: blob.type || 'image/webp', width, height };
}

async function loadBlobAsImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = 'async';
    image.src = url;
    await image.decode();
    return image;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1_000);
  }
}

export async function imageBlobToPngDataUrl(
  blob: Blob,
  options: { maxWidth?: number; background?: string | null } = {},
): Promise<{ dataUrl: string; width: number; height: number }> {
  const image = await loadBlobAsImage(blob);
  const maxWidth = options.maxWidth ?? 1_400;
  const scale = Math.min(1, maxWidth / Math.max(1, image.naturalWidth));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas-unavailable');
  if (options.background) {
    context.fillStyle = options.background;
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL('image/png'), width, height };
}

export async function svgToPngDataUrl(
  svg: string,
  width: number,
  height: number,
  scale = 2,
): Promise<{ dataUrl: string; width: number; height: number }> {
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const image = await loadBlobAsImage(blob);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas-unavailable');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
  };
}
