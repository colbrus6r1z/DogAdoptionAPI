// Replace this file with the definition of the data models
const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');

function usersCollection() {
  return getDatabase().collection('users');
}

async function findByUsername(username) {
  return usersCollection().findOne({ username });
}

async function findById(id) {
  if (!ObjectId.isValid(id)) return null;
  return usersCollection().findOne({ _id: new ObjectId(id) });
}

async function createUser(username, passwordHash) {
  const result = await usersCollection().insertOne({
    username,
    passwordHash,
    createdAt: new Date(),
  });
  return usersCollection().findOne({ _id: result.insertedId });
}

module.exports = { findByUsername, findById, createUser };