const express = require("express");
const router = express.Router();
const isLoggedIn = require("../middlewares/isLoggedIn");
const requireDb = require("../middlewares/requireDb");
const productModel = require("../models/product-models");
const userModel = require("../models/user-model");
const { logout } = require("../controllers/authController");

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function finalPrice(product) {
    return Math.round((product.price || 0) * (100 - (product.discount || 0)) / 100);
}

router.get('/', function (req, res) {
    let error = req.flash("error");
    res.render("index", { error, area: 'public' });
});

// ---------- Buyer: shop ----------
router.get("/shop", requireDb, isLoggedIn, async function (req, res) {
    try {
        let { category, sortby, q, discounted } = req.query;
        let filter = {};

if (productModel.CATEGORIES.includes(category)) {
    // products saved before categories existed have no category, so count them as the default (shoes)
    filter.category = category === productModel.CATEGORIES[0]
        ? { $in: [category, null] }
        : category;
}e        if (typeof q === 'string' && q.trim()) {
            filter.name = { $regex: escapeRegex(q.trim()), $options: 'i' };
        }

        let sort = { _id: -1 };
        if (sortby === 'price-low') sort = { price: 1 };
        if (sortby === 'price-high') sort = { price: -1 };

        let products = await productModel.find(filter).select('-image').sort(sort);

        res.render("shop", {
            products: products || [],
            categories: productModel.CATEGORIES,
            category: filter.category || '',
            sortby: sortby || '',
            q: typeof q === 'string' ? q.trim() : '',
            discounted: filter.discount ? '1' : '',
            success: req.flash("success"),
            error: req.flash("error"),
        });
    } catch (err) {
        res.send("Database Error: " + err.message);
    }
});

// ---------- Buyer: cart ----------
router.get("/cart", requireDb, isLoggedIn, async function (req, res) {
    try {
        let user = await userModel.findById(req.user._id).populate({
            path: 'cart.product',
            select: '-image',
        });

        // skip products a seller has deleted since they were added
        let items = user.cart
            .filter(function (item) { return item.product; })
            .map(function (item) {
                let p = item.product;
                let unit = finalPrice(p);
                return {
                    id: p._id,
                    name: p.name,
                    category: p.category,
                    bgcolor: p.bgcolor,
                    qty: item.qty,
                    price: p.price || 0,
                    unit,
                    line: unit * item.qty,
                };
            });

        let mrp = items.reduce(function (s, i) { return s + i.price * i.qty; }, 0);
        let subtotal = items.reduce(function (s, i) { return s + i.line; }, 0);
        let fee = items.length ? 20 : 0;

        res.render("cart", {
            items,
            totals: { mrp, discount: mrp - subtotal, fee, total: subtotal + fee },
            success: req.flash("success"),
            error: req.flash("error"),
        });
    } catch (err) {
        res.send("Database Error: " + err.message);
    }
});

router.post("/cart/add/:id", requireDb, isLoggedIn, async function (req, res) {
    let back = req.get('referer') || '/shop';
    try {
        let exists = await productModel.exists({ _id: req.params.id });
        if (!exists) {
            req.flash("error", "That product is no longer available.");
            return res.redirect(back);
        }

        let inc = await userModel.updateOne(
            { _id: req.user._id, 'cart.product': req.params.id },
            { $inc: { 'cart.$.qty': 1 } }
        );
        if (inc.modifiedCount === 0) {
            await userModel.updateOne(
                { _id: req.user._id },
                { $push: { cart: { product: req.params.id, qty: 1 } } }
            );
        }
        req.flash("success", "Added to your cart.");
    } catch (err) {
        req.flash("error", "Could not add to cart.");
    }
    res.redirect(back);
});

router.post("/cart/qty/:id", requireDb, isLoggedIn, async function (req, res) {
    try {
        let delta = Number(req.body.delta) === -1 ? -1 : 1;
        await userModel.updateOne(
            { _id: req.user._id, 'cart.product': req.params.id },
            { $inc: { 'cart.$.qty': delta } }
        );
        await userModel.updateOne(
            { _id: req.user._id },
            { $pull: { cart: { qty: { $lte: 0 } } } }
        );
    } catch (err) {
        req.flash("error", "Could not update the cart.");
    }
    res.redirect("/cart");
});

router.post("/cart/remove/:id", requireDb, isLoggedIn, async function (req, res) {
    try {
        await userModel.updateOne(
            { _id: req.user._id },
            { $pull: { cart: { product: req.params.id } } }
        );
    } catch (err) {
        req.flash("error", "Could not remove the item.");
    }
    res.redirect("/cart");
});

router.get("/logout", logout);

module.exports = router;