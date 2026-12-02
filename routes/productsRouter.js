const express = require('express');
const router = express.Router();
const upload = require('../config/multer-config');
const requireDb = require('../middlewares/requireDb');
const ownerIsLoggedIn = require('../middlewares/ownerIsLoggedIn');
const productModel = require('../models/product-models');

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;
function pickColor(value, fallback) {
    return HEX_COLOR.test(value || '') ? value : fallback;
}

// Serves the product image from MongoDB, so pages don't carry base64 data.
router.get('/image/:id', requireDb, async function (req, res) {
    try {
        let product = await productModel.findById(req.params.id).select('image imageType');
        if (!product || !product.image) return res.status(404).send('Not found');
        res.set('Content-Type', product.imageType || 'image/jpeg');
        res.set('Cache-Control', 'public, max-age=86400');
        res.send(Buffer.from(product.image));
    } catch (err) {
        res.status(404).send('Not found');
    }
});

router.post('/create', requireDb, ownerIsLoggedIn, upload.single('image'), async function (req, res) {
    try {
        if (!req.file || !req.file.mimetype.startsWith('image/')) {
            req.flash("error", "Please upload a product image.");
            return res.redirect('/owners/new');
        }
        if (req.file.size > 2 * 1024 * 1024) {
            req.flash("error", "Image is too large. Please keep it under 2 MB.");
            return res.redirect('/owners/new');
        }

        let { name, price, discount, bgcolor, panelcolor, textcolor, category, description } = req.body;

        if (!name || !name.trim() || !(Number(price) > 0)) {
            req.flash("error", "Product name and a price above 0 are required.");
            return res.redirect('/owners/new');
        }

        await productModel.create({
            image: req.file.buffer,
            imageType: req.file.mimetype,
            name: name.trim(),
            price: Number(price),
            discount: Math.min(Math.max(Number(discount) || 0, 0), 90),
            bgcolor: pickColor(bgcolor, '#dbeafe'),
            panelcolor: pickColor(panelcolor, '#172554'),
            textcolor: pickColor(textcolor, '#ffffff'),
            category: productModel.CATEGORIES.includes(category) ? category : productModel.CATEGORIES[0],
            description: (description || '').trim(),
            seller: req.owner._id,
        });

        req.flash("success", "Product created successfully");
        res.redirect('/owners/admin');
    } catch (err) {
        req.flash("error", "Error creating product: " + err.message);
        res.redirect('/owners/new');
    }
});

// A seller can only delete their own products.
router.post('/delete/:id', requireDb, ownerIsLoggedIn, async function (req, res) {
    try {
        let result = await productModel.deleteOne({ _id: req.params.id, seller: req.owner._id });
        if (result.deletedCount) {
            req.flash("success", "Product deleted.");
        } else {
            req.flash("error", "Product not found.");
        }
    } catch (err) {
        req.flash("error", "Could not delete the product.");
    }
    res.redirect('/owners/admin');
});

module.exports = router;