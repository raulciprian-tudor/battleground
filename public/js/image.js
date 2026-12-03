const SAVED_WIDTH = 384;
const SAVED_QUALITY = 0.8;

// Shrinks card art to a small JPEG, so many characters fit in the browser's storage.
export async function downsizeImage(src) {
  const image = new Image();
  image.src = src;
  await image.decode();
  const scale = Math.min(1, SAVED_WIDTH / image.naturalWidth);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.naturalWidth * scale);
  canvas.height = Math.round(image.naturalHeight * scale);
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', SAVED_QUALITY);
}
