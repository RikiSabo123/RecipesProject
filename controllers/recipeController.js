const Recipe = require('../models/Recipe')

exports.getAllRecipes = async (req, res) => {
    const filter = typeof req.query.category === 'string' ? { category: req.query.category } : {}
    const recipes = await Recipe.find(filter)
    res.json(recipes)
}

exports.getRecipe = async (req, res) => {
    const recipe = await Recipe.findById(req.params.id)
    if (!recipe) return res.status(404).json({ message: 'Recipe not found' })
    res.json(recipe)
}

const EDITABLE_FIELDS = ['name', 'time', 'ingredients', 'category', 'isFavorite']

// Copies only the fields a client may set, so `owner` cannot be sent in the body.
const pickEditableFields = (body = {}) => Object.fromEntries(
    EDITABLE_FIELDS.filter((field) => body[field] !== undefined).map((field) => [field, body[field]])
)

// Finds the recipe and checks that it belongs to the logged-in user.
// Sends the error response itself and returns null when the request must stop.
const findOwnRecipe = async (req, res) => {
    const recipe = await Recipe.findById(req.params.id)
    if (!recipe) {
        res.status(404).json({ message: 'Recipe not found' })
        return null
    }
    if (String(recipe.owner) !== String(req.user.id)) {
        res.status(403).json({ message: 'You can change only your own recipes' })
        return null
    }
    return recipe
}

exports.addRecipe = async (req, res) => {
    const fields = pickEditableFields(req.body)
    if (!fields.name) return res.status(400).json({ message: 'Recipe name is required' })
    const recipe = await Recipe.create({ ...fields, owner: req.user.id })
    res.status(201).json(recipe)
}

exports.updateRecipe = async (req, res) => {
    const recipe = await findOwnRecipe(req, res)
    if (!recipe) return
    recipe.set(pickEditableFields(req.body))
    await recipe.save()
    res.json(recipe)
}

exports.deleteRecipe = async (req, res) => {
    const recipe = await findOwnRecipe(req, res)
    if (!recipe) return
    await recipe.deleteOne()
    res.json({ message: 'Recipe deleted', id: recipe._id })
}
