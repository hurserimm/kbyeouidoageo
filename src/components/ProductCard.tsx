import { Link } from 'react-router-dom'
import { isSoldOut, remainingStock, type Product } from '../lib/types'
import { won } from '../lib/format'
import { ProductImage } from './ProductImage'

export function ProductCard({ product, categoryName }: { product: Product; categoryName?: string }) {
  const soldOut = isSoldOut(product)
  const left = remainingStock(product)
  return (
    <Link to={`/market/${product.id}`} className="group block animate-rise focus-visible:rounded-3xl">
      <div className="relative aspect-square overflow-hidden rounded-3xl border border-line bg-white">
        <ProductImage
          path={product.images[0]}
          name={product.name}
          className="transition duration-500 group-hover:scale-[1.04]"
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
        />
        {soldOut && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
            <span className="badge bg-berry px-4 py-2 text-sm text-white">SOLD OUT</span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">
          {product.is_featured && !soldOut && <span className="badge bg-sun text-ink">추천</span>}
          {!soldOut && left <= 5 && <span className="badge bg-ink text-white">{left}개 남음</span>}
        </div>
      </div>
      <div className="px-1 pt-3">
        {categoryName && <p className="text-xs font-semibold text-ink-mute">{categoryName}</p>}
        <h3 className="mt-0.5 font-bold leading-snug group-hover:underline group-hover:decoration-sun-deep group-hover:decoration-4 group-hover:underline-offset-4">
          {product.name}
        </h3>
        <p className={soldOut ? 'mt-1 text-sm font-bold text-ink-mute line-through' : 'mt-1 text-sm font-bold'}>
          {won(product.price)}
        </p>
      </div>
    </Link>
  )
}
