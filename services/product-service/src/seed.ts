import mongoose from 'mongoose'
import { loadConfig } from './config.js'
import { ProductModel } from './model.js'
import { catalog } from './seedData.js'

const config = loadConfig()
await mongoose.connect(config.MONGODB_URI)
await ProductModel.createIndexes()
// Additive and idempotent: a product that already exists (same name) is left untouched, so edits made in
// the admin UI survive a re-seed. Dates are spaced an hour apart so "Latest" has a stable, mixed order.
const now = Date.now()
const result = await ProductModel.bulkWrite(
  catalog.map((product, i) => ({
    updateOne: {
      filter: { name: product.name },
      update: { $setOnInsert: { ...product, date: new Date(now - i * 3_600_000) } },
      upsert: true,
    },
  })),
)
// Colours, sizes and stock for products created before variants existed. Only products without a stock
// table are touched, so stock edited in the admin UI is never reset.
const withVariants = catalog.filter((p) => p.skus?.length)
const stocked = await ProductModel.bulkWrite(
  withVariants.map((product) => ({
    updateOne: {
      filter: { name: product.name, skus: { $exists: false } },
      update: {
        $set: { colors: product.colors, skus: product.skus },
        $unset: { size: '' },
      },
    },
  })),
)
// eslint-disable-next-line no-console
console.log(`stock: ${stocked.modifiedCount} products got colours, sizes and stock`)
// Products that now have real photos swap them in, but only while they still show the placeholder
// pictures, so photos changed in the admin UI are never overwritten.
const withRealPhotos = catalog.filter((p) => !p.images[0]?.includes('picsum.photos'))
const swapped = await ProductModel.bulkWrite(
  withRealPhotos.map((product) => ({
    updateOne: {
      filter: { name: product.name, 'images.0': /picsum\.photos/ },
      update: { $set: { images: product.images } },
    },
  })),
)
// eslint-disable-next-line no-console
console.log(`photos: ${swapped.modifiedCount} products switched to real photos`)
// eslint-disable-next-line no-console
console.log(
  `catalogue: ${result.upsertedCount} added, ${catalog.length - result.upsertedCount} already present`,
)
await mongoose.disconnect()
