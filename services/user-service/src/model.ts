import mongoose from 'mongoose'

// Legacy field names are kept so existing data restores without a transform.
// `itemsInCart` (moved to cart-service) and `resetPasswordToken` (reset tokens are stateless now) are gone.
const userSchema = new mongoose.Schema(
  {
    username: { type: String, minlength: 6, maxlength: 255 },
    firstName: String,
    lastName: String,
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 255 },
    password: { type: String, maxlength: 1024 },
    avatar: String,
    google: { id: String, name: String },
    isAdmin: { type: Boolean, default: false },
    isBan: { type: Boolean, default: false },
    date: { type: Date, default: Date.now }, // function reference, not Date.now() (legacy defect D9)
  },
  { versionKey: false },
)

userSchema.index({ email: 1 }, { unique: true })
userSchema.index(
  { username: 1 },
  { unique: true, partialFilterExpression: { username: { $type: 'string' } } },
)
userSchema.index(
  { 'google.id': 1 },
  { unique: true, partialFilterExpression: { 'google.id': { $type: 'string' } } },
)

export const UserModel = mongoose.model('User', userSchema)
