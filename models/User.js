const mongoose = require('mongoose')

const usersSchema = new mongoose.Schema({
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Never returned by a query unless it is asked for by name.
    passwordHash: { type: String, required: true, select: false }
}, {
    timestamps: true
})

module.exports = mongoose.model('Users', usersSchema)
