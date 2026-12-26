const LONGEST = 1280;

/** The size to draw: at most 1280 on the longer side, never bigger than it was. */
export function sizeFor(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, LONGEST / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Makes a small JPEG of a photo. Drawing it again also leaves out where it was taken. An <img>
 * turns the photo the right way up in every browser. Fails if this is not a picture.
 */
export async function shrinkPhoto(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  const canvas = document.createElement('canvas');
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const { width, height } = sizeFor(image.naturalWidth, image.naturalHeight);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No room to draw the photo');
    context.fillStyle = '#fff'; // behind see-through pictures
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    const small = await new Promise<Blob | null>((done) => {
      canvas.toBlob(done, 'image/jpeg', 0.85);
    });
    if (!small) throw new Error('The photo could not be made smaller');
    return small;
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0; // iPhones keep the memory otherwise
    canvas.height = 0;
  }
}
