import type { QueryFilter } from 'mongoose'
import { ProductModel } from './model.js'
import type { ProductRepository } from './repository.js'
import type { Product, ProductFilter, ProductInput } from './types.js'

type Row = Omit<Product, '_id' | 'date'> & { _id: unknown; date?: Date }

const toProduct = (row: Row): Product => ({
  _id: String(row._id),
  name: row.name,
  price: row.price,
  images: row.images,
  description: row.description,
  category: row.category,
  variants: row.variants,
  size: row.size,
  date: (row.date ?? new Date(0)).toISOString(),
})

export class MongoProductRepository implements ProductRepository {
  async list(f: ProductFilter) {
    const query: QueryFilter<unknown> = {}
    if (f.category) query.category = f.category
    if (f.variant) query.variants = f.variant
    if (f.ids) query._id = { $in: f.ids }
    if (f.q) query.$text = { $search: f.q }

    const find = ProductModel.find(query)
    if (f.q) {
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

  async update(id: string, patch: Partial<ProductInput>) {
    const row = await ProductModel.findByIdAndUpdate(
      id,
      { $set: patch },
      {
        returnDocument: 'after',
        runValidators: true,
      },
    ).lean<Row>()
    return row ? toProduct(row) : null
  }

  async delete(id: string) {
    const row = await ProductModel.findByIdAndDelete(id).lean<Row>()
    return row ? toProduct(row) : null
  }
}
