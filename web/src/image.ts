/**
 * Reduce una foto del móvil a un JPEG pequeño (data URL) que cabe en un
 * documento de Firestore. Sin Cloud Storage: el plan Spark no lo incluye.
 */
import { fitSize, IMAGE_STEPS, MAX_IMAGE_CHARS } from "./logic";

export class ImageError extends Error {}

async function load(file: File): Promise<ImageBitmap | HTMLImageElement> {
  try {
    // Respeta la orientación de la foto (EXIF).
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

export async function shrinkImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new ImageError("Eso no es una imagen.");
  let source: ImageBitmap | HTMLImageElement;
  try {
    source = await load(file);
  } catch {
    throw new ImageError("No se ha podido abrir la foto. Prueba con otra.");
  }
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("Este navegador no puede preparar la foto.");

  for (const step of IMAGE_STEPS) {
    const { width, height } = fitSize(source.width, source.height, step.size);
    canvas.width = width;
    canvas.height = height;
    // Fondo blanco: las PNG transparentes no salen negras en JPEG.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 0, 0, width, height);
    const url = canvas.toDataURL("image/jpeg", step.quality);
    if (url.startsWith("data:image/jpeg") && url.length <= MAX_IMAGE_CHARS) {
      if ("close" in source) source.close();
      return url;
    }
  }
  throw new ImageError("La foto es demasiado grande.");
}
