const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const requireDb = require('../middlewares/requireDb');
const ownerIsLoggedIn = require('../middlewares/ownerIsLoggedIn');
const ownersModel = require("../models/owners-models");
const productModel = require("../models/product-models");
const { getAuthCookieOptions } = require("../utils/cookieOptions");

function signOwnerToken(owner) {
    return jwt.sign(
        { email: owner.email, id: owner._id },
        process.env.JWT_KEY,
        { expiresIn: '7d' }
    );
}

router.get('/login', function (req, res) {
    res.render("owner-login", {
        error: req.flash("error"),
        success: req.flash("success"),
        area: 'public',
    });
});

// Anyone can open a seller account (the old "first admin only" limit is gone).
router.post("/create", requireDb, async function (req, res) {
    try {
        let { fullname, storename, email, password } = req.body;
        fullname = (fullname || '').trim();
        storename = (storename || '').trim();
        email = (email || '').trim();

        if (!fullname || !storename || !email || !password) {
            req.flash("error", "Full name, store name, email and password are required.");
            return res.redirect("/owners/login");
        }
        if (fullname.length < 3) {
            req.flash("error", "Full name must be at least 3 characters.");
            return res.redirect("/owners/login");
        }
        if (password.length < 6) {
            req.flash("error", "Password must be at least 6 characters.");
            return res.redirect("/owners/login");
        }

        let existing = await ownersModel.findOne({ email });
        if (existing) {
            req.flash("error", "A seller account with this email already exists. Please login.");
            return res.redirect("/owners/login");
        }

        let hash = await bcrypt.hash(password, 10);
        let owner = await ownersModel.create({
            fullname,
            storename,
            email,
            password: hash,
            isadmin: false,
        });

        res.cookie("ownerToken", signOwnerToken(owner), getAuthCookieOptions());
        req.flash("success", "Your seller account is ready. Add your first product.");
        res.redirect("/owners/admin");
    } catch (err) {
        req.flash("error", "Error creating account: " + err.message);
        res.redirect("/owners/login");
    }
});

router.post("/login", requireDb, async function (req, res) {
    try {
        let { email, password } = req.body;
        let owner = await ownersModel.findOne({ email: (email || '').trim() });

        if (!owner || !(await bcrypt.compare(password || '', owner.password))) {
            req.flash("error", "Email or password incorrect");
            return res.redirect("/owners/login");
        }

        res.cookie("ownerToken", signOwnerToken(owner), getAuthCookieOptions());
        res.redirect("/owners/admin");
    } catch (err) {
        req.flash("error", err.message);
        res.redirect("/owners/login");
    }
});

// Seller dashboard: only this seller's own products.
router.get('/admin', requireDb, ownerIsLoggedIn, async function (req, res) {
    let products = await productModel
        .find({ seller: req.owner._id })
        .select('-image')
        .sort({ _id: -1 });

    res.render("admin", {
        owner: req.owner,
        products,
        categories: productModel.CATEGORIES,
        success: req.flash("success"),
        error: req.flash("error"),
        area: 'seller',
    });
});

// Add-product form (used to be at /owners/admin).
router.get('/new', requireDb, ownerIsLoggedIn, function (req, res) {
    res.render("createproducts", {
        owner: req.owner,
        categories: productModel.CATEGORIES,
        success: req.flash("success"),
        error: req.flash("error"),
        area: 'seller',
    });
});

router.get('/logout', function (req, res) {
    res.clearCookie("ownerToken", getAuthCookieOptions());
    res.redirect("/owners/login");
});

module.exports = router;