const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // hard cap before compression
const POSTER_TARGET_BYTES = 200 * 1024
const AVATAR_TARGET_BYTES = 60 * 1024

const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined

export const isCloudinaryConfigured = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET)

async function resizeToJpeg(file: File, maxDim: number, targetBytes: number): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('That image is too large. Pick one under 5 MB.')
  }

  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()

  let quality = 0.82
  let blob = await canvasToBlob(canvas, quality)
  while (blob.size > targetBytes && quality > 0.35) {
    quality -= 0.12
    blob = await canvasToBlob(canvas, quality)
  }
  return blob
}

/** Resizes a poster/post image to <=1280px and ~200KB JPEG. */
export async function compressImage(file: File): Promise<Blob> {
  return resizeToJpeg(file, 1280, POSTER_TARGET_BYTES)
}

/** Resizes a profile avatar to <=320px and ~60KB JPEG. */
export async function compressAvatar(file: File): Promise<Blob> {
  return resizeToJpeg(file, 320, AVATAR_TARGET_BYTES)
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/jpeg', quality)
  })
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Could not read image file.'))
    reader.readAsDataURL(blob)
  })
}

async function uploadToCloudinary(folder: string, blob: Blob, fileName: string): Promise<string> {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    throw new Error('cloudinary/not-configured')
  }
  const form = new FormData()
  form.append('file', blob, fileName)
  form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
  form.append('folder', `katta/${folder}`)

  const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`, {
    method: 'POST',
    body: form
  })
  if (!res.ok) {
    throw new Error(`Image upload failed (${res.status}).`)
  }
  const json = (await res.json()) as { secure_url?: string }
  if (!json.secure_url) throw new Error('Image upload did not return a URL.')
  return json.secure_url
}

async function uploadImageWithFallback(folder: string, blob: Blob, fileName: string): Promise<string> {
  if (isCloudinaryConfigured) {
    try {
      return await uploadToCloudinary(folder, blob, fileName)
    } catch (err) {
      console.warn('[Katta] Cloudinary upload failed, falling back to inline JPEG:', err)
    }
  }
  return await blobToDataUrl(blob)
}

export async function uploadPoster(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  return uploadImageWithFallback(`posters/${uid}`, blob, name)
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const blob = await compressAvatar(file)
  const name = `${Date.now()}.jpg`
  return uploadImageWithFallback(`avatars/${uid}`, blob, name)
}
