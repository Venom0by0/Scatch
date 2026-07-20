const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const requireDb = require('../middlewares/requireDb');
const ownerIsLoggedIn = require('../middlewares/ownerIsLoggedIn');
const ownersModel = require("../models/owners-models");
const { getAuthCookieOptions } = require("../utils/cookieOptions");

// Create the first admin account.
// NOTE: no longer gated behind NODE_ENV === 'development' — it now works in
// production too, but stays safe because it only succeeds while zero owners exist.
router.post("/create", requireDb, async function (req, res) {
    try {
        let owners = await ownersModel.find();
        if (owners.length > 0) {
            req.flash("error", "An admin account already exists. Please login instead.");
            return res.redirect("/owners/login");
        }

        let { fullname, email, password } = req.body;
        if (!fullname || !email || !password) {
            req.flash("error", "Full name, email and password are required.");
            return res.redirect("/owners/login");
        }

        bcrypt.genSalt(10, function (err, salt) {
            if (err) {
                req.flash("error", err.message);
                return res.redirect("/owners/login");
            }
            bcrypt.hash(password, salt, async function (err, hash) {
                if (err) {
                    req.flash("error", err.message);
                    return res.redirect("/owners/login");
                }
                try {
                    let createdOwner = await ownersModel.create({
                        fullname,
                        email,
                        password: hash,
                        isadmin: true,
                    });

                    let token = jwt.sign(
                        { email: createdOwner.email, id: createdOwner._id },
                        process.env.JWT_KEY
                    );
                    res.cookie("ownerToken", token, getAuthCookieOptions());
                    res.redirect("/owners/admin");
                } catch (err) {
                    req.flash("error", "Error creating owner: " + err.message);
                    res.redirect("/owners/login");
                }
            });
        });
    } catch (err) {
        req.flash("error", "Error creating owner: " + err.message);
        res.redirect("/owners/login");
    }
});

// Real owner login — this route did not exist before.
router.post("/login", requireDb, async function (req, res) {
    try {
        let { email, password } = req.body;
        let owner = await ownersModel.findOne({ email });

        if (!owner) {
            req.flash("error", "Email or password incorrect");
            return res.redirect("/owners/login");
        }

        bcrypt.compare(password, owner.password, function (err, result) {
            if (err) {
                req.flash("error", err.message);
                return res.redirect("/owners/login");
            }
            if (!result) {
                req.flash("error", "Email or password incorrect");
                return res.redirect("/owners/login");
            }

            let token = jwt.sign(
                { email: owner.email, id: owner._id },
                process.env.JWT_KEY
            );
            res.cookie("ownerToken", token, getAuthCookieOptions());
            res.redirect("/owners/admin");
        });
    } catch (err) {
        req.flash("error", err.message);
        res.redirect("/owners/login");
    }
});

// Now protected — was previously reachable by anyone with no login at all.
router.get('/admin', requireDb, ownerIsLoggedIn, function (req, res) {
    let success = req.flash("success");
    res.render("createproducts", { success });
});

router.get('/login', function (req, res) {
    let error = req.flash("error");
    res.render("owner-login", { error });
});

router.get('/logout', function (req, res) {
    res.clearCookie("ownerToken", getAuthCookieOptions());
    res.redirect("/owners/login");
});

module.exports = router;