const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const User = require('../models/User')

const MIN_PASSWORD_LENGTH = 8
const MAX_PASSWORD_BYTES = 72 // bcrypt ignores everything after 72 bytes

// Strings only: an object such as {"$gt": ""} must never reach a MongoDB query.
const isText = (value) => typeof value === 'string' && value.trim() !== ''
const normalizeEmail = (email) => email.trim().toLowerCase()

exports.register = async (req, res) => {
    const { name, email, password } = req.body ?? {}
    if (!isText(name) || !isText(email) || !isText(password)) {
        return res.status(400).json({ message: 'name, email and password are required' })
    }
    if (password.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
        return res.status(400).json({ message: `Password must be ${MIN_PASSWORD_LENGTH} characters or more, and up to ${MAX_PASSWORD_BYTES} bytes` })
    }

    const passwordHash = await bcrypt.hash(password, 10)
    try {
        const user = await User.create({ name: name.trim(), email: normalizeEmail(email), passwordHash })
        res.status(201).json({ id: user._id, name: user.name, email: user.email })
    } catch (err) {
        // The unique index on email decides, so two parallel requests cannot both succeed.
        if (err.code === 11000) return res.status(409).json({ message: 'Email is already registered' })
        throw err
    }
}

exports.login = async (req, res) => {
    const { email, password } = req.body ?? {}
    if (!isText(email) || !isText(password)) {
        return res.status(400).json({ message: 'email and password are required' })
    }

    const user = await User.findOne({ email: normalizeEmail(email) }).select('+passwordHash')
    const passwordMatches = Boolean(user?.passwordHash) && await bcrypt.compare(password, user.passwordHash)
    // Same answer for an unknown email and a wrong password.
    if (!passwordMatches) return res.status(401).json({ message: 'Invalid email or password' })

    const token = jwt.sign({ id: user._id, name: user.name }, process.env.ACCESS_TOKEN_SECRET, { expiresIn: '1h' })
    res.json({ accessToken: token })
}
