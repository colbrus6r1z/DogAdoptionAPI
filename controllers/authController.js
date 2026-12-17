const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const userModel = require('../models/userModel');

function isValidUsername(value) {
  return typeof value === 'string' && value.trim().length >= 3;
}

function isValidPassword(value) {
  return typeof value === 'string' && value.length >= 6;
}

async function register(req, res) {
  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const password = req.body.password;

  if (!isValidUsername(username) || !isValidPassword(password)) {
    return res.status(400).json({
      error: 'Username must be at least 3 characters and password at least 6 characters',
    });
  }

  const existingUser = await userModel.findByUsername(username);
  if (existingUser) return res.status(409).json({ error: 'Username already exists' });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await userModel.createUser(username, passwordHash);
  return res.status(201).json({ id: user._id, username: user.username });
}

async function login(req, res) {
  const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
  const password = req.body.password;

  if (!isValidUsername(username) || typeof password !== 'string') {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const user = await userModel.findByUsername(username);
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = jwt.sign(
    { sub: user._id.toString(), username: user.username },
    process.env.JWT_SECRET,
    { expiresIn: '24h' },
  );

  return res.json({ token, expiresIn: '24h' });
}

module.exports = { register, login };
