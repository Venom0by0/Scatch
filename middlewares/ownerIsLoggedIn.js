const jwt = require('jsonwebtoken');
const ownersModel = require("../models/owners-models");
const { getAuthCookieOptions } = require("../utils/cookieOptions");

module.exports = async function (req, res, next) {
    if (!req.cookies.ownerToken) {
        req.flash("error", "You need to login as admin first");
        return res.redirect('/owners/login');
    }

    try {
        let decoded = jwt.verify(req.cookies.ownerToken, process.env.JWT_KEY);
        let owner = await ownersModel.findOne({ email: decoded.email }).select("-password");

        if (!owner) {
            res.clearCookie("ownerToken", getAuthCookieOptions());
            req.flash("error", "Admin account not found. Please login again.");
            return res.redirect('/owners/login');
        }

        req.owner = owner;
        next();
    } catch (err) {
        res.clearCookie("ownerToken", getAuthCookieOptions());
        req.flash("error", "Something went wrong. Please login again.");
        return res.redirect('/owners/login');
    }
};