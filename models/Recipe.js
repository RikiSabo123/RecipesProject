const mongoose = require('mongoose')
const recipesSchema = new mongoose.Schema({
    name: {
        type: mongoose.Schema.Types.String,
        required: true
    },
    time: {
        type: mongoose.Schema.Types.Number
    },
    ingredients:{
        type: mongoose.Schema.Types.Array
    },
    category:{
        type: mongoose.Schema.Types.String
    },
    isFavorite:{
        type: Boolean,
        default: false
    },
    // The user who created the recipe. Only this user can update or delete it.
    owner: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Users'
    }
}, {
    timestamps: true
})
module.exports = mongoose.model('recipe', recipesSchema)