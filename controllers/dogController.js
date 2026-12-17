const { ObjectId } = require('mongodb');
const dogModel = require('../models/dogModel');

function serializeDog(dog) {
  return {
    id: dog._id,
    name: dog.name,
    description: dog.description,
    ownerId: dog.ownerId,
    adopterId: dog.adopterId,
    status: dog.status,
    thankYouMessage: dog.thankYouMessage,
    createdAt: dog.createdAt,
    adoptedAt: dog.adoptedAt,
  };
}

async function registerDog(req, res) {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

  if (!name || !description) {
    return res.status(400).json({ error: 'Name and description are required' });
  }

  const dog = await dogModel.createDog(req.user.id, name, description);
  return res.status(201).json(serializeDog(dog));
}

async function adoptDog(req, res) {
  const id = req.params.id;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid dog ID' });

  const dog = await dogModel.findDogById(id);
  if (!dog) return res.status(404).json({ error: 'Dog not found' });
  if (dog.status === 'adopted') return res.status(409).json({ error: 'Dog has already been adopted' });
  if (dog.ownerId.toString() === req.user.id) {
    return res.status(403).json({ error: 'You cannot adopt a dog that you registered' });
  }

  const thankYouMessage = typeof req.body.thankYouMessage === 'string'
    ? req.body.thankYouMessage.trim()
    : '';
  if (!thankYouMessage) {
    return res.status(400).json({ error: 'A thank-you message is required' });
  }

  const adoptedDog = await dogModel.adoptDog(id, req.user.id, thankYouMessage);
  if (!adoptedDog) return res.status(409).json({ error: 'Dog has already been adopted' });
  return res.json({
    message: 'Thank you for adopting this dog',
    dog: serializeDog(adoptedDog),
  });
}

async function removeDog(req, res) {
  const id = req.params.id;
  if (!ObjectId.isValid(id)) return res.status(400).json({ error: 'Invalid dog ID' });

  const dog = await dogModel.findDogById(id);
  if (!dog) return res.status(404).json({ error: 'Dog not found' });
  if (dog.ownerId.toString() !== req.user.id) {
    return res.status(403).json({ error: 'Only the owner may remove this dog' });
  }
  if (dog.status === 'adopted') {
    return res.status(409).json({ error: 'Adopted dogs cannot be removed' });
  }

  await dogModel.removeDog(id);
  return res.json({ message: 'Dog removed successfully' });
}

async function listOwnedDogs(req, res) {
  const { status, page, limit } = req.query;
  if (status && !['available', 'adopted'].includes(status)) {
    return res.status(400).json({ error: 'Status must be available or adopted' });
  }

  const result = await dogModel.listOwnedDogs(req.user.id, status, page, limit);
  return res.json({
    dogs: result.dogs.map(serializeDog),
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
    },
  });
}

async function listAdoptedDogs(req, res) {
  const { page, limit } = req.query;
  const result = await dogModel.listAdoptedDogs(req.user.id, page, limit);
  return res.json({
    dogs: result.dogs.map(serializeDog),
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
    },
  });
}

async function listAvailableDogs(req, res) {
  const { page, limit } = req.query;
  const result = await dogModel.listAvailableDogs(page, limit);
  return res.json({
    dogs: result.dogs.map(serializeDog),
    pagination: {
      page: result.page,
      limit: result.limit,
      total: result.total,
    },
  });
}

module.exports = {
  registerDog,
  adoptDog,
  removeDog,
  listOwnedDogs,
  listAdoptedDogs,
  listAvailableDogs,
};
