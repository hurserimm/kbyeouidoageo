import { useRef, useState } from 'react'
import { errorMessage } from '../../lib/errors'
import { uploadImage } from '../../lib/images'
import { ArrowLeft, ArrowRight, XIcon } from '../../components/Icons'

/** 여러 장의 사진 업로드 · 순서 변경 · 삭제 */
export function ImageListEditor({
  bucket,
  folder,
  value,
  onChange,
  resolveUrl,
  max = 10,
  hint,
  compact = false,
  ordered = false,
}: {
  bucket: string
  folder: string
  value: string[]
  onChange: (paths: string[]) => void
  resolveUrl: (path: string) => string | undefined
  max?: number
  hint?: string
  /** 안내 문구 숨김 (좁은 칸에 넣을 때) */
  compact?: boolean
  /** 대표 사진 없이 순서 번호만 표시 (상세페이지 사진 등) */
  ordered?: boolean
}) {
  const input = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(0)
  const [err, setErr] = useState<string | null>(null)

  const onFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setErr(null)
    const list = [...files].slice(0, Math.max(0, max - value.length))
    setUploading(list.length)
    const added: string[] = []
    for (const f of list) {
      try {
        added.push(await uploadImage(bucket, folder, f))
      } catch (e) {
        setErr(`${f.name}: ${e instanceof Error && !('code' in e) ? e.message : errorMessage(e)}`)
      }
      setUploading((n) => n - 1)
    }
    onChange([...value, ...added])
    if (input.current) input.current.value = ''
  }

  const move = (i: number, d: number) => {
    const next = [...value]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  return (
    <div>
      <div className={max === 1 ? 'grid grid-cols-1' : 'grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5'}>
        {value.map((p, i) => (
          <div key={p} className="group relative aspect-square overflow-hidden rounded-2xl border border-line bg-white">
            {resolveUrl(p) ? <img src={resolveUrl(p)} alt="" className="h-full w-full object-contain" /> : null}
            {ordered ? (
              <span className="badge absolute left-2 top-2 bg-ink text-white">{i + 1}</span>
            ) : max > 1 &&
              (i === 0 ? (
                <span className="badge absolute left-2 top-2 bg-ink text-white">대표</span>
              ) : (
                <button
                  type="button"
                  className="badge absolute left-2 top-2 bg-white/90 text-ink opacity-90 hover:bg-sun"
                  onClick={() => onChange([p, ...value.filter((x) => x !== p)])}
                >
                  대표로
                </button>
              ))}
            <div className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/60 p-1.5">
              <div className={max === 1 ? 'hidden' : 'flex gap-1'}>
                <button type="button" className="rounded-full bg-white/90 p-1.5 disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label="앞으로">
                  <ArrowLeft className="h-3.5 w-3.5" />
                </button>
                <button type="button" className="rounded-full bg-white/90 p-1.5 disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="뒤로">
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <button type="button" className="rounded-full bg-white/90 p-1.5 text-berry" onClick={() => onChange(value.filter((x) => x !== p))} aria-label="사진 삭제">
                <XIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
        {value.length < max && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={uploading > 0}
            className="flex aspect-square flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-white text-sm font-bold text-ink-soft hover:border-ink hover:text-ink"
          >
            {uploading > 0 ? `올리는 중… (${uploading})` : '+ 사진 추가'}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden onChange={(e) => onFiles(e.target.files)} />
      <p className={compact ? 'sr-only' : 'mt-2 text-xs text-ink-mute'}>
        {hint ?? '‘대표로’를 누르면 그 사진이 상품 목록 · 홈에 보이는 대표 사진이 돼요.'} 사진은 잘리지 않고 원래 비율 그대로 보여요. (너무 큰 사진은 가로·세로 비율을 유지한 채 줄여서 올라가고, 위치정보(EXIF)는 지워져요.)
      </p>
      {err && <p className="mt-1 text-sm font-semibold text-berry">{err}</p>}
    </div>
  )
}
