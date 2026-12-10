import type { QueryFilter } from 'mongoose'
import { ProductModel } from './model.js'
import type { ProductRepository } from './repository.js'
import type {
  Product,
  ProductFilter,
  ProductInput,
  ProductPatch,
  StockLine,
} from './types.js'

type Row = Omit<Product, '_id' | 'date' | 'sold'> & {
  _id: unknown
  date?: Date
  sold?: number
}

const toProduct = (row: Row): Product => ({
  _id: String(row._id),
  name: row.name,
  price: row.price,
  originalPrice: row.originalPrice ?? undefined,
  rating: row.rating ?? undefined,
  sold: row.sold ?? 0,
  images: row.images,
  description: row.description,
  category: row.category,
  variants: row.variants,
  size: row.size,
  colors: row.colors?.length ? row.colors : undefined,
  skus: row.skus?.length ? row.skus : undefined,
  date: (row.date ?? new Date(0)).toISOString(),
})

export class MongoProductRepository implements ProductRepository {
  async list(f: ProductFilter) {
    const query: QueryFilter<unknown> = {}
    if (f.category) query.category = f.category
    if (f.variant) query.variants = f.variant
    if (f.ids) query._id = { $in: f.ids }
    if (f.q) query.$text = { $search: f.q }

    const explicit = {
      sold: { sold: -1, _id: -1 },
      priceAsc: { price: 1, _id: 1 },
      priceDesc: { price: -1, _id: -1 },
    } as const
    const find = ProductModel.find(query)
    if (f.sort === 'newest') {
      find.sort({ date: -1, _id: -1 }) // an explicit choice beats relevance, even when searching
    } else if (f.sort) {
      find.sort(explicit[f.sort])
    } else if (f.q) {
      find
        .select({ score: { $meta: 'textScore' } })
        .sort({ score: { $meta: 'textScore' }, date: -1 })
    } else {
      find.sort({ date: -1, _id: -1 })
    }
    const [rows, total] = await Promise.all([
      find
        .skip((f.page - 1) * f.limit)
        .limit(f.limit)
        .lean<Row[]>(),
      ProductModel.countDocuments(query),
    ])
    return { items: rows.map(toProduct), total }
  }

  async findById(id: string) {
    const row = await ProductModel.findById(id).lean<Row>()
    return row ? toProduct(row) : null
  }

  async create(input: ProductInput) {
    const doc = await ProductModel.create(input)
    return toProduct(doc.toObject() as Row)
  }

  async update(id: string, patch: ProductPatch) {
    const { originalPrice, ...rest } = patch
    const update: Record<string, unknown> = { $set: { ...rest } }
    if (typeof originalPrice === 'number') update.$set = { ...rest, originalPrice }
    if (originalPrice === null) update.$unset = { originalPrice: '' }
    const row = await ProductModel.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
      runValidators: true,
    }).lean<Row>()
    return row ? toProduct(row) : null
  }

  async delete(id: string) {
    const row = await ProductModel.findByIdAndDelete(id).lean<Row>()
    return row ? toProduct(row) : null
  }

  async adjustStock(line: StockLine, delta: number) {
    if (line.size === undefined) {
      // no colour/size on the line: fine for products without a stock table, nothing to adjust
      return (
        (await ProductModel.exists({ _id: line.productId, skus: { $exists: false } })) !==
        null
      )
    }
    const match: Record<string, unknown> = { size: line.size }
    if (line.color !== undefined) match.color = line.color
    if (delta < 0) match.stock = { $gte: -delta }
    const res = await ProductModel.updateOne(
      { _id: line.productId, skus: { $elemMatch: match } },
      { $inc: { 'skus.$.stock': delta } },
    )
    return res.modifiedCount === 1
  }

  async addSold(productId: string, quantity: number) {
    await ProductModel.updateOne({ _id: productId }, { $inc: { sold: quantity } })
  }
}
