import { auth } from '../firebase'

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 // hard cap before compression
const POSTER_TARGET_BYTES = 200 * 1024
const AVATAR_TARGET_BYTES = 60 * 1024

const WORKER_URL = (import.meta.env.VITE_WORKER_URL as string | undefined)?.replace(/\/$/, '')
const CLOUDINARY_CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME as string | undefined
const CLOUDINARY_UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET as string | undefined

export const isCloudinaryConfigured = Boolean(
  WORKER_URL || (CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET)
)

async function resizeToJpeg(file: File, maxDim: number, targetBytes: number): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, or WebP).')
  }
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

/** Resizes a poster/post/story image to <=1280px and ~200KB JPEG. */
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

interface SignedUploadParams {
  cloudName: string
  apiKey: string
  timestamp: number
  signature: string
  folder: string
}

async function getWorkerSignature(folder: string): Promise<SignedUploadParams> {
  const user = auth?.currentUser
  if (!user) throw new Error('You must be signed in to upload images.')
  const token = await user.getIdToken()
  const res = await fetch(`${WORKER_URL}/api/cloudinary/sign`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ folder })
  })
  if (!res.ok) {
    throw new Error(`Could not authorize upload (${res.status}).`)
  }
  return (await res.json()) as SignedUploadParams
}

function uploadFormWithProgress(
  url: string,
  form: FormData,
  onProgress?: (pct: number) => void
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100))
      }
    }
    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error(`Image upload failed (${xhr.status}).`))
        return
      }
      try {
        const json = JSON.parse(xhr.responseText) as { secure_url?: string }
        if (!json.secure_url) {
          reject(new Error('Image upload did not return a URL.'))
          return
        }
        onProgress?.(100)
        resolve(json.secure_url)
      } catch {
        reject(new Error('Invalid response from image server.'))
      }
    }
    xhr.onerror = () => reject(new Error('Network error during image upload.'))
    xhr.send(form)
  })
}

async function uploadToCloudinary(
  folder: string,
  blob: Blob,
  fileName: string,
  onProgress?: (pct: number) => void
): Promise<string> {
  const targetFolder = `katta/${folder}`
  if (WORKER_URL) {
    const sig = await getWorkerSignature(targetFolder)
    const form = new FormData()
    form.append('file', blob, fileName)
    form.append('api_key', sig.apiKey)
    form.append('timestamp', String(sig.timestamp))
    form.append('signature', sig.signature)
    form.append('folder', sig.folder)
    return uploadFormWithProgress(
      `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`,
      form,
      onProgress
    )
  }

  if (CLOUDINARY_CLOUD_NAME && CLOUDINARY_UPLOAD_PRESET) {
    const form = new FormData()
    form.append('file', blob, fileName)
    form.append('upload_preset', CLOUDINARY_UPLOAD_PRESET)
    form.append('folder', targetFolder)
    return uploadFormWithProgress(
      `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`,
      form,
      onProgress
    )
  }

  throw new Error(
    'Image uploads are not configured yet (set VITE_WORKER_URL or VITE_CLOUDINARY_CLOUD_NAME + VITE_CLOUDINARY_UPLOAD_PRESET).'
  )
}

export async function uploadPoster(
  uid: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  return uploadToCloudinary(`posters/${uid}`, blob, name, onProgress)
}

export async function uploadStoryImage(
  uid: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const blob = await compressImage(file)
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`
  return uploadToCloudinary(`stories/${uid}`, blob, name, onProgress)
}

export async function uploadAvatar(
  uid: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const blob = await compressAvatar(file)
  const name = `${Date.now()}.jpg`
  return uploadToCloudinary(`avatars/${uid}`, blob, name, onProgress)
}
