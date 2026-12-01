import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { uuid } from './format'

export const PRODUCT_BUCKET = 'product-images'
export const RECORD_BUCKET = 'play-records'
export const SITE_BUCKET = 'site-assets'

/** 저장소 경로가 아니라 이미 완성된 주소인지 (예시 사진 · 미리보기 등) */
const isFullUrl = (path: string) => /^(https?:|data:|blob:|\/)/.test(path)

function publicUrl(bucket: string, path: string): string {
  if (isFullUrl(path)) return path
  if (!supabase) return ''
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl
}

/** 상품 사진(공개 버킷) URL */
export const productImageUrl = (path: string) => publicUrl(PRODUCT_BUCKET, path)

/** 사이트 이미지(대표 이미지 · 로고 · 품절 이미지) URL */
export const siteImageUrl = (path: string) => publicUrl(SITE_BUCKET, path)

/**
 * 놀이기록 사진(비공개 버킷) 서명 URL.
 * DB 정책상 공개된 기록에 연결된 사진(또는 관리자)만 발급됩니다.
 */
export function useSignedUrls(paths: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const key = paths.join('|')

  useEffect(() => {
    let alive = true
    const list = key ? key.split('|') : []
    if (!supabase || list.length === 0) {
      setUrls({})
      return
    }
    supabase.storage
      .from(RECORD_BUCKET)
      .createSignedUrls(list, 60 * 60)
      .then(({ data }) => {
        if (!alive || !data) return
        const map: Record<string, string> = {}
        for (const d of data) if (d.path && d.signedUrl) map[d.path] = d.signedUrl
        setUrls(map)
      })
    return () => {
      alive = false
    }
  }, [key])

  return urls
}

/**
 * 업로드 전 이미지 축소 + 재인코딩 (사진은 JPEG, 투명 배경 PNG/WebP 는 PNG 로 유지).
 * 사진의 위치정보(EXIF GPS 등)가 함께 제거됩니다.
 */
export async function prepareImage(file: File, maxSize = 2400): Promise<Blob> {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 올릴 수 있어요.')
  if (file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('이미지를 처리할 수 없어요.')
  const keepAlpha = file.type === 'image/png' || file.type === 'image/webp'
  if (!keepAlpha) {
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
  }
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('이미지 변환 실패'))), keepAlpha ? 'image/png' : 'image/jpeg', 0.85),
  )
}

export async function uploadImage(bucket: string, folder: string, file: File): Promise<string> {
  if (!supabase) throw new Error('Supabase 연결이 필요해요.')
  const blob = await prepareImage(file)
  const ext = blob.type === 'image/gif' ? 'gif' : blob.type === 'image/png' ? 'png' : 'jpg'
  const path = `${folder}/${uuid()}.${ext}`
  const { error } = await supabase.storage.from(bucket).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  })
  if (error) throw error
  return path
}

export async function removeImages(bucket: string, paths: string[]) {
  if (!supabase || paths.length === 0) return
  const own = paths.filter((p) => !isFullUrl(p))
  if (own.length) await supabase.storage.from(bucket).remove(own)
}
