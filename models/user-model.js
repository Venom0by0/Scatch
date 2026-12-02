const mongoose = require('mongoose');

const usersSchema = mongoose.Schema({
    fullname: {
        type: String,
        minLength: 3,
        trim: true,
    },
    email: String,
    password: String,
    cart: [{
        _id: false,
        product: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'products',
        },
        qty: {
            type: Number,
            default: 1,
        },
    }],
    orders: {
        type: Array,
        default: [],
    },
    contact: Number,
    pictures: String,

});

module.exports = mongoose.model('users', usersSchema);
