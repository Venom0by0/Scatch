const mongoose = require('mongoose');


const ownersSchema = mongoose.Schema({
    fullname: {
        type: String,
        minLength: 3,
        trim: true,
    },
        storename: {
        type: String,
        trim: true,
    },
    storename: {
        type: String,
        trim: true,
    },
    email: String,
    password: String,

    isadmin: Boolean,
    products: {
        type: Array,
        default: [],
    },
    pictures: String,
    gstin: String,

});

module.exports = mongoose.model('owners', ownersSchema);
