const express = require('express');
const dogController = require('../controllers/dogController');
const { authenticateToken } = require('../middlewares/authMiddleware');

const router = express.Router();

router.get('/available', dogController.listAvailableDogs);
router.use(authenticateToken);
router.post('/', dogController.registerDog);
router.post('/:id/adopt', dogController.adoptDog);
router.delete('/:id', dogController.removeDog);
router.get('/owned', dogController.listOwnedDogs);
router.get('/adopted', dogController.listAdoptedDogs);

module.exports = router;
