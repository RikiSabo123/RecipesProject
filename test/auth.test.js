// Runs the real routes, controllers and JWT check. Only the database calls are replaced.
process.env.ACCESS_TOKEN_SECRET = 'test-secret'

const { test, before, after, beforeEach, mock } = require('node:test')
const assert = require('node:assert/strict')
const express = require('express')
const jwt = require('jsonwebtoken')
const mongoose = require('mongoose')
const User = require('../models/User')
const Recipe = require('../models/Recipe')

const users = new Map()
const recipes = new Map()
let server
let base

const call = async (method, path, { body, token } = {}) => {
    const res = await fetch(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
        body: body && JSON.stringify(body)
    })
    return { status: res.status, body: await res.json() }
}
const dana = { name: 'Dana', email: 'Dana@Example.com', password: 'correct-horse' }
const tokenFor = async (user) => {
    await call('POST', '/users/register', { body: user })
    return (await call('POST', '/users/login', { body: user })).body.accessToken
}

before(() => {
    mock.method(User, 'create', async (data) => {
        const user = new User(data)
        if (users.has(user.email)) throw Object.assign(new Error('duplicate key'), { code: 11000 })
        users.set(user.email, user)
        return user
    })
    mock.method(User, 'findOne', ({ email }) => ({ select: async () => users.get(email) ?? null }))
    mock.method(Recipe, 'create', async (data) => {
        const recipe = new Recipe(data)
        recipes.set(String(recipe._id), recipe)
        return recipe
    })
    mock.method(Recipe, 'findById', async (id) => recipes.get(String(id)) ?? null)
    mock.method(Recipe.prototype, 'save', async function () { return this })
    mock.method(Recipe.prototype, 'deleteOne', async function () { recipes.delete(String(this._id)) })

    const app = express()
    app.use(express.json())
    app.use('/users', require('../routes/authRoutes'))
    app.use('/recipes', require('../routes/recipeRoutes'))
    app.use(require('../middleware/errMiddlware'))
    return new Promise((resolve) => {
        server = app.listen(0, () => {
            base = `http://127.0.0.1:${server.address().port}`
            resolve()
        })
    })
})
after(() => server.close())
beforeEach(() => { users.clear(); recipes.clear() })

test('the old login, with only an id and a name, no longer gives a token', async () => {
    const res = await call('POST', '/users/login', { body: { id: '1', firstName: 'A', lastName: 'B' } })
    assert.equal(res.status, 400)
    assert.equal(res.body.accessToken, undefined)
})

test('register stores a hash and never returns it', async () => {
    const res = await call('POST', '/users/register', { body: dana })
    assert.equal(res.status, 201)
    assert.equal(JSON.stringify(res.body).includes('assword'), false)
    const { passwordHash } = users.get('dana@example.com')
    assert.notEqual(passwordHash, dana.password)
    assert.match(passwordHash, /^\$2/)
})

test('login needs the right password, and an unknown email gets the same answer', async () => {
    await call('POST', '/users/register', { body: dana })
    const good = await call('POST', '/users/login', { body: dana })
    const wrong = await call('POST', '/users/login', { body: { ...dana, password: 'wrong-password' } })
    const unknown = await call('POST', '/users/login', { body: { ...dana, email: 'no@example.com' } })
    assert.equal(good.status, 200)
    assert.equal(jwt.verify(good.body.accessToken, 'test-secret').name, 'Dana')
    assert.equal(wrong.status, 401)
    assert.deepEqual(wrong, unknown)
})

test('duplicate email, short password and a query object are refused', async () => {
    await call('POST', '/users/register', { body: dana })
    assert.equal((await call('POST', '/users/register', { body: dana })).status, 409)
    assert.equal((await call('POST', '/users/register', { body: { ...dana, email: 'b@b.com', password: 'short' } })).status, 400)
    assert.equal((await call('POST', '/users/login', { body: { email: { $gt: '' }, password: 'correct-horse' } })).status, 400)
})

test('only the owner can update or delete, and nobody can change the owner', async () => {
    const owner = await tokenFor(dana)
    const other = await tokenFor({ name: 'Eve', email: 'eve@example.com', password: 'another-pass' })
    assert.equal((await call('POST', '/recipes', { body: { name: 'Soup' } })).status, 401)

    const created = await call('POST', '/recipes', { token: owner, body: { name: 'Soup', owner: new mongoose.Types.ObjectId() } })
    const path = `/recipes/${created.body._id}`
    assert.equal(created.body.owner, jwt.decode(owner).id)

    assert.equal((await call('PUT', path, { token: other, body: { name: 'Mine' } })).status, 403)
    assert.equal((await call('DELETE', path, { token: other })).status, 403)

    const updated = await call('PUT', path, { token: owner, body: { time: 20, owner: jwt.decode(other).id } })
    assert.equal(updated.body.time, 20)
    assert.equal(updated.body.owner, jwt.decode(owner).id)
    assert.equal((await call('DELETE', path, { token: owner })).status, 200)
})
