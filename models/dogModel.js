const { ObjectId } = require('mongodb');
const { getDatabase } = require('../db');

function dogsCollection() {
  return getDatabase().collection('dogs');
}

function normalizePagination(page, limit) {
  const parsedPage = Number.parseInt(page, 10);
  const parsedLimit = Number.parseInt(limit, 10);
  return {
    page: Number.isInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1,
    limit: Number.isInteger(parsedLimit) && parsedLimit > 0 && parsedLimit <= 100
      ? parsedLimit
      : 10,
  };
}

async function createDog(ownerId, name, description) {
  const result = await dogsCollection().insertOne({
    name,
    description,
    ownerId: new ObjectId(ownerId),
    adopterId: null,
    status: 'available',
    thankYouMessage: null,
    createdAt: new Date(),
  });
  return dogsCollection().findOne({ _id: result.insertedId });
}

async function findDogById(id) {
  if (!ObjectId.isValid(id)) return null;
  return dogsCollection().findOne({ _id: new ObjectId(id) });
}

async function adoptDog(id, adopterId, thankYouMessage) {
  return dogsCollection().findOneAndUpdate(
    { _id: new ObjectId(id), status: 'available' },
    {
      $set: {
        adopterId: new ObjectId(adopterId),
        status: 'adopted',
        thankYouMessage,
        adoptedAt: new Date(),
      },
    },
    { returnDocument: 'after' },
  );
}

async function removeDog(id) {
  const result = await dogsCollection().deleteOne({ _id: new ObjectId(id) });
  return result.deletedCount === 1;
}

async function listOwnedDogs(ownerId, status, page, limit) {
  const pagination = normalizePagination(page, limit);
  const filter = { ownerId: new ObjectId(ownerId) };
  if (status === 'available' || status === 'adopted') filter.status = status;

  const [dogs, total] = await Promise.all([
    dogsCollection()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit)
      .toArray(),
    dogsCollection().countDocuments(filter),
  ]);

  return { dogs, total, page: pagination.page, limit: pagination.limit };
}

async function listAdoptedDogs(adopterId, page, limit) {
  const pagination = normalizePagination(page, limit);
  const filter = { adopterId: new ObjectId(adopterId), status: 'adopted' };
  const [dogs, total] = await Promise.all([
    dogsCollection()
      .find(filter)
      .sort({ adoptedAt: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit)
      .toArray(),
    dogsCollection().countDocuments(filter),
  ]);

  return { dogs, total, page: pagination.page, limit: pagination.limit };
}

async function listAvailableDogs(page, limit) {
  const pagination = normalizePagination(page, limit);
  const filter = { status: 'available' };
  const [dogs, total] = await Promise.all([
    dogsCollection()
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit)
      .toArray(),
    dogsCollection().countDocuments(filter),
  ]);

  return { dogs, total, page: pagination.page, limit: pagination.limit };
}

module.exports = {
  createDog,
  findDogById,
  adoptDog,
  removeDog,
  listOwnedDogs,
  listAdoptedDogs,
  listAvailableDogs,
};
