const jwt = require('jsonwebtoken');
const userModel = require("../models/user-model");
const { getAuthCookieOptions } = require("../utils/cookieOptions");

module.exports = async function (req, res, next) {
    if (!req.cookies.token) {
        req.flash("error", "you need to login first");
        return res.redirect('/');
    }

    try {
        let decoded = jwt.verify(req.cookies.token, process.env.JWT_KEY);
        let user = await userModel.findOne({ email: decoded.email }).select("-password");

        if (!user) {
            res.clearCookie("token", getAuthCookieOptions());
            req.flash("error", "User not found. Please login again.");
            return res.redirect('/');
        }

        req.user = user;
        // used by the header to show the cart count badge
        res.locals.cartCount = (user.cart || []).reduce(function (n, item) {
            return n + (item.qty || 1);
        }, 0);
        next();
    } catch (err) {
        res.clearCookie("token", getAuthCookieOptions());
        req.flash("error", "Something went wrong.");
        return res.redirect('/');
    }
};
