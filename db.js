require('dotenv').config();

const { MongoClient } = require('mongodb');

let client;
let database;

async function connectDatabase(uri = process.env.MONGODB_URI, dbName = process.env.DB_NAME || 'dev') {
  if (database) return database;

  client = new MongoClient(uri);
  await client.connect();
  database = client.db(dbName);

  await database.collection('users').createIndex({ username: 1 }, { unique: true });
  await database.collection('dogs').createIndex({ ownerId: 1, status: 1 });
  await database.collection('dogs').createIndex({ adopterId: 1 });

  return database;
}

function getDatabase() {
  if (!database) throw new Error('Database is not connected');
  return database;
}

async function closeDatabase() {
  if (client) await client.close();
  client = undefined;
  database = undefined;
}

module.exports = { connectDatabase, getDatabase, closeDatabase };