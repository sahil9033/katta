import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from '../firebase'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // hard cap before compression
const POSTER_TARGET_BYTES = 300 * 1024 // PRD: poster after compression < 300 KB

/**
 * Compresses an image in the browser using a canvas so posters stay small.
 * PRD target: uploaded poster after compression < 300 KB.
 */
export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('That image is too large. Pick one under 5 MB.')
  }

  const bitmap = await createImageBitmap(file)
  const maxWidth = 1600
  const scale = Math.min(1, maxWidth / bitmap.width)
  const width = Math.round(bitmap.width * scale)
  const height = Math.round(bitmap.height * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return file
  ctx.drawImage(bitmap, 0, 0, width, height)
  bitmap.close?.()

  // Step quality down until the file fits the target, floor at 0.5.
  let quality = 0.82
  let blob = await canvasToBlob(canvas, quality)
  while (blob.size > POSTER_TARGET_BYTES && quality > 0.5) {
    quality -= 0.12
    blob = await canvasToBlob(canvas, quality)
  }
  return blob
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b ?? new Blob()), 'image/jpeg', quality)
  })
}

async function upload(path: string, blob: Blob): Promise<string> {
  try {
    const storageRef = ref(storage, path)
    await uploadBytes(storageRef, blob, { contentType: blob.type || 'image/jpeg' })
    return await getDownloadURL(storageRef)
  } catch (err) {
    const code = (err as { code?: string }).code ?? ''
    if (code.includes('unauthorized') || code.includes('403')) {
      throw new Error(
        'Upload failed. File uploads need Cloud Storage (Firebase Blaze plan).'
      )
    }
    throw new Error('Upload failed. Check your connection and try again.')
  }
}

export async function uploadPoster(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  return upload(`posters/${uid}/${name}`, blob)
}

export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}.jpg`
  return upload(`avatars/${uid}/${name}`, blob)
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
  const url = await upload(`notes/${uid}/${name}`, file)
  onProgress?.(100)
  return { url, name: file.name }
}

export async function deleteFileByUrl(url: string): Promise<void> {
  try {
    await deleteObject(ref(storage, url))
  } catch {
    // Ignore — the file may already be gone.
  }
}
