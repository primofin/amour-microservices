import mongoose from 'mongoose'
import { loadConfig } from './config.js'
import { ProductModel } from './model.js'

const samples = [
  {
    name: 'Linen summer dress',
    originalPrice: 79.9,
    rating: 4.8,
    sold: 1240,
    price: 59.9,
    category: 'women',
    variants: ['summer', 'linen'],
    size: 'M',
    description: 'Light linen dress for warm days.',
    images: ['https://picsum.photos/seed/dress/600/800'],
  },
  {
    name: 'Wool winter coat',
    originalPrice: 199,
    rating: 4.6,
    sold: 386,
    price: 149,
    category: 'women',
    variants: ['winter', 'wool'],
    size: 'L',
    description: 'Warm tailored wool coat.',
    images: ['https://picsum.photos/seed/coat/600/800'],
  },
  {
    name: 'Slim fit chinos',
    rating: 4.4,
    sold: 2150,
    price: 49.5,
    category: 'men',
    variants: ['casual'],
    size: 32,
    description: 'Everyday stretch chinos.',
    images: ['https://picsum.photos/seed/chinos/600/800'],
  },
  {
    name: 'Oxford shirt',
    originalPrice: 52,
    rating: 4.7,
    sold: 860,
    price: 39,
    category: 'men',
    variants: ['formal', 'cotton'],
    size: 'M',
    description: 'Classic cotton oxford shirt.',
    images: ['https://picsum.photos/seed/shirt/600/800'],
  },
  {
    name: 'Rain jacket',
    rating: 4.9,
    sold: 95,
    price: 45,
    category: 'kids',
    variants: ['rain'],
    size: 128,
    description: 'Waterproof jacket for kids.',
    images: ['https://picsum.photos/seed/rain/600/800'],
  },
  {
    name: 'Striped t-shirt',
    originalPrice: 25,
    rating: 4.3,
    sold: 3420,
    price: 15,
    category: 'kids',
    variants: ['cotton', 'summer'],
    size: 116,
    description: 'Soft striped tee.',
    images: ['https://picsum.photos/seed/tee/600/800'],
  },
]

const config = loadConfig()
await mongoose.connect(config.MONGODB_URI)
await ProductModel.createIndexes()
if ((await ProductModel.countDocuments()) === 0) {
  await ProductModel.insertMany(samples)
  console.log(`seeded ${samples.length} products`) // eslint-disable-line no-console
} else {
  console.log('products already exist, skipping') // eslint-disable-line no-console
}
await mongoose.disconnect()
