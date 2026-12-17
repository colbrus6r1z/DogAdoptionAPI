process.env.JWT_SECRET = 'test-secret';
process.env.DB_NAME = 'dog_adoption_test';

const { expect } = require('chai');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const { connectDatabase, closeDatabase, getDatabase } = require('../db');
const express = require('express');
const supertest = require('supertest');
const { createRateLimiter } = require('../middlewares/rateLimitMiddleware');

describe('Dog Adoption API', function () {
  let mongoServer;
  let aliceToken;
  let bobToken;
  let aliceDogId;
  let bobDogId;

  before(async function () {
    mongoServer = await MongoMemoryServer.create();
    await connectDatabase(mongoServer.getUri(), 'dog_adoption_test');
  });

  beforeEach(async function () {
    await getDatabase().collection('users').deleteMany({});
    await getDatabase().collection('dogs').deleteMany({});

    await request(app)
      .post('/api/users/register')
      .send({ username: 'alice', password: 'secret1' })
      .expect(201);
    const aliceLogin = await request(app)
      .post('/api/users/login')
      .send({ username: 'alice', password: 'secret1' })
      .expect(200);
    aliceToken = aliceLogin.body.token;

    await request(app)
      .post('/api/users/register')
      .send({ username: 'bob', password: 'secret2' })
      .expect(201);
    const bobLogin = await request(app)
      .post('/api/users/login')
      .send({ username: 'bob', password: 'secret2' })
      .expect(200);
    bobToken = bobLogin.body.token;
  });

  after(async function () {
    await closeDatabase();
    await mongoServer.stop();
  });

  it('serves the adoption front end and its assets', async function () {
    await request(app)
      .get('/')
      .expect(200)
      .expect('Content-Type', /html/)
      .expect((response) => {
        expect(response.text).to.contain('GOOD DOGS. GREAT DAYS.');
      });

    await request(app).get('/styles.css').expect(200).expect('Content-Type', /css/);
    await request(app).get('/app.js').expect(200).expect('Content-Type', /javascript/);
  });

  it('returns 429 after the configured rate limit is exceeded', async function () {
    const limitedApp = express();
    limitedApp.use(createRateLimiter({ windowMs: 60_000, max: 2 }));
    limitedApp.get('/limited', (req, res) => res.sendStatus(200));

    await supertest(limitedApp).get('/limited').expect(200);
    await supertest(limitedApp).get('/limited').expect(200);
    await supertest(limitedApp)
      .get('/limited')
      .expect(429)
      .expect((response) => {
        expect(response.body.error).to.equal('Too many requests, please try again later');
      });
  });

  it('registers and authenticates users with JWT', async function () {
    expect(aliceToken).to.be.a('string').and.not.be.empty;

    await request(app)
      .post('/api/users/login')
      .send({ username: 'alice', password: 'wrong-password' })
      .expect(401);
  });

  it('requires authentication for protected endpoints', async function () {
    await request(app)
      .post('/api/dogs')
      .send({ name: 'Unauthenticated', description: 'Should fail' })
      .expect(401);
  });

  it('registers and lists owned dogs with filtering and pagination', async function () {
    const created = await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Milo', description: 'Friendly terrier' })
      .expect(201);
    aliceDogId = created.body.id;

    const owned = await request(app)
      .get('/api/dogs/owned?status=available&page=1&limit=10')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    expect(owned.body.dogs).to.have.length(1);
    expect(owned.body.dogs[0].name).to.equal('Milo');
    expect(owned.body.pagination.total).to.equal(1);
  });

  it('lets visitors browse dogs awaiting adoption', async function () {
    await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Maple', description: 'Loves sunny naps' })
      .expect(201);

    const available = await request(app)
      .get('/api/dogs/available?limit=10')
      .expect(200);

    expect(available.body.dogs).to.have.length(1);
    expect(available.body.dogs[0].name).to.equal('Maple');
  });

  it('allows another user to adopt a dog and records the thank-you message', async function () {
    const created = await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Luna', description: 'Calm shepherd' })
      .expect(201);
    bobDogId = created.body.id;

    const adopted = await request(app)
      .post(`/api/dogs/${bobDogId}/adopt`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ thankYouMessage: 'Thank you for Luna!' })
      .expect(200);

    expect(adopted.body.dog.status).to.equal('adopted');
    expect(adopted.body.dog.thankYouMessage).to.equal('Thank you for Luna!');

    const adoptedAgain = await request(app)
      .post(`/api/dogs/${bobDogId}/adopt`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ thankYouMessage: 'Again' })
      .expect(409);
    expect(adoptedAgain.body.error).to.be.a('string');

    const adoptedList = await request(app)
      .get('/api/dogs/adopted?page=1&limit=10')
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(200);
    expect(adoptedList.body.dogs).to.have.length(1);
  });

  it('prevents owners from adopting their own dogs', async function () {
    const created = await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Nora', description: 'Playful pup' })
      .expect(201);

    await request(app)
      .post(`/api/dogs/${created.body.id}/adopt`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ thankYouMessage: 'Adopted myself' })
      .expect(403);
  });

  it('prevents removal by non-owners and removal of adopted dogs', async function () {
    const created = await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Ruby', description: 'Gentle hound' })
      .expect(201);
    const dogId = created.body.id;

    await request(app)
      .delete(`/api/dogs/${dogId}`)
      .set('Authorization', `Bearer ${bobToken}`)
      .expect(403);

    await request(app)
      .post(`/api/dogs/${dogId}/adopt`)
      .set('Authorization', `Bearer ${bobToken}`)
      .send({ thankYouMessage: 'Thank you' })
      .expect(200);

    await request(app)
      .delete(`/api/dogs/${dogId}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(409);
  });

  it('allows owners to remove available dogs', async function () {
    const created = await request(app)
      .post('/api/dogs')
      .set('Authorization', `Bearer ${aliceToken}`)
      .send({ name: 'Coco', description: 'Small and sweet' })
      .expect(201);

    await request(app)
      .delete(`/api/dogs/${created.body.id}`)
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200);

    await request(app)
      .get('/api/dogs/owned')
      .set('Authorization', `Bearer ${aliceToken}`)
      .expect(200)
      .expect((response) => {
        expect(response.body.dogs).to.have.length(0);
      });
  });
});
