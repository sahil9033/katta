import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from '../firebase'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // hard cap before compression
const POSTER_TARGET_BYTES = 220 * 1024
const AVATAR_TARGET_BYTES = 60 * 1024
const STORAGE_TIMEOUT_MS = 8000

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

async function uploadToStorage(path: string, blob: Blob): Promise<string> {
  const storageRef = ref(storage, path)
  await withTimeout(
    uploadBytes(storageRef, blob, { contentType: blob.type || 'image/jpeg' }),
    STORAGE_TIMEOUT_MS
  )
  return await withTimeout(getDownloadURL(storageRef), STORAGE_TIMEOUT_MS)
}

async function uploadImageWithFallback(path: string, blob: Blob): Promise<string> {
  try {
    if (storage) {
      return await uploadToStorage(path, blob)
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
  return uploadImageWithFallback(`posters/${uid}/${name}`, blob)
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const blob = await compressAvatar(file)
  const name = `${Date.now()}.jpg`
  return uploadImageWithFallback(`avatars/${uid}/${name}`, blob)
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
  try {
    const url = await uploadToStorage(`notes/${uid}/${name}`, file)
    onProgress?.(100)
    return { url, name: file.name }
  } catch (err) {
    const code = (err as { code?: string }).code ?? ''
    if (code.includes('unauthorized') || code.includes('403')) {
      throw new Error('Upload failed. File uploads need Cloud Storage (Firebase Blaze plan).')
    }
    throw new Error('Upload failed. Check your connection and try again.')
  }
}

export async function deleteFileByUrl(url: string): Promise<void> {
  if (!url || url.startsWith('data:')) return
  try {
    await deleteObject(ref(storage, url))
  } catch {
    // Ignore — the file may already be gone.
  }
}
