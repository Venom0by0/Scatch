const mongoose = require('mongoose');

// Add a new category here and it appears everywhere (form, shop filter, dashboard).
const CATEGORIES = ['shoes', 'bags', 'caps'];

const productsSchema = mongoose.Schema({
    image: Buffer,
    imageType: {
        type: String,
        default: 'image/jpeg',
    },
    name: String,
    price: Number,
    discount: {
        type: Number,
        default: 0,
    },
    bgcolor: String,
    panelcolor: String,
    textcolor: String,
    category: {
        type: String,
        enum: CATEGORIES,
        default: 'shoes',
    },
    description: String,
    seller: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'owners',
    },
}, { timestamps: true });

const Product = mongoose.model('products', productsSchema);
Product.CATEGORIES = CATEGORIES;

module.exports = Product;