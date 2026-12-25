import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from '../firebase'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // hard cap before compression
const POSTER_TARGET_BYTES = 220 * 1024
const AVATAR_TARGET_BYTES = 60 * 1024
const STORAGE_TIMEOUT_MS = 10000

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

/**
 * Compresses a poster image in the browser using a canvas so posters stay small.
 */
export async function compressImage(file: File): Promise<Blob> {
  return resizeToJpeg(file, 1280, POSTER_TARGET_BYTES)
}

/**
 * Compresses a profile avatar to a small square-friendly JPEG.
 */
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

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('storage/timeout')), ms)
    promise.then(
      (val) => {
        clearTimeout(timer)
        resolve(val)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      }
    )
  })
}

async function uploadToCloudinary(
  folder: string,
  file: Blob,
  fileName?: string
): Promise<string> {
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
    throw new Error('cloudinary/not-configured')
  }
  const form = new FormData()
  form.append('file', file, fileName)
  form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
  form.append('folder', `katta/${folder}`)

  const res = await withTimeout(
    fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`, {
      method: 'POST',
      body: form
    }),
    20000
  )
  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new Error(`Cloudinary upload failed (${res.status}): ${body}`)
  }
  const json = (await res.json()) as { secure_url?: string }
  if (!json.secure_url) throw new Error('Cloudinary did not return a file URL.')
  return json.secure_url
}

async function uploadToFirebaseStorage(path: string, blob: Blob): Promise<string> {
  const storageRef = ref(storage, path)
  await withTimeout(
    uploadBytes(storageRef, blob, { contentType: blob.type || 'image/jpeg' }),
    STORAGE_TIMEOUT_MS
  )
  return await withTimeout(getDownloadURL(storageRef), STORAGE_TIMEOUT_MS)
}

async function uploadImageWithFallback(
  folder: string,
  path: string,
  blob: Blob,
  fileName: string
): Promise<string> {
  if (isCloudinaryConfigured) {
    try {
      return await uploadToCloudinary(folder, blob, fileName)
    } catch (err) {
      console.warn('[Katta] Cloudinary upload failed, trying fallback:', err)
    }
  }
  try {
    if (storage) {
      return await uploadToFirebaseStorage(path, blob)
    }
  } catch (err) {
    console.warn('[Katta] Cloud Storage unavailable, using inline compressed image:', err)
  }
  // Fallback: store compressed JPEG as data URL in RTDB so Spark-plan projects still work.
  return await blobToDataUrl(blob)
}

export async function uploadPoster(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  return uploadImageWithFallback(`posters/${uid}`, `posters/${uid}/${name}`, blob, name)
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const blob = await compressAvatar(file)
  const name = `${Date.now()}.jpg`
  return uploadImageWithFallback(`avatars/${uid}`, `avatars/${uid}/${name}`, blob, name)
}

export async function uploadNoteFile(
  uid: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<{ url: string; name: string }> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('That file is too large. Pick one under 20 MB.')
  }
  onProgress?.(30)
  const name = `${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`

  if (isCloudinaryConfigured) {
    try {
      const url = await uploadToCloudinary(`notes/${uid}`, file, name)
      onProgress?.(100)
      return { url, name: file.name }
    } catch (err) {
      console.warn('[Katta] Cloudinary note upload failed:', err)
      throw new Error('Note upload failed. Check your connection and try a file under 10 MB.')
    }
  }

  try {
    const url = await uploadToFirebaseStorage(`notes/${uid}/${name}`, file)
    onProgress?.(100)
    return { url, name: file.name }
  } catch (err) {
    const code = (err as { code?: string }).code ?? ''
    if (code.includes('unauthorized') || code.includes('403')) {
      throw new Error(
        'Upload failed. Add Cloudinary keys or enable Cloud Storage (Firebase Blaze plan).'
      )
    }
    throw new Error('Upload failed. Check your connection and try again.')
  }
}

export async function deleteFileByUrl(url: string): Promise<void> {
  if (!url || url.startsWith('data:') || url.includes('res.cloudinary.com')) return
  try {
    await deleteObject(ref(storage, url))
  } catch {
    // Ignore — the file may already be gone.
  }
}
