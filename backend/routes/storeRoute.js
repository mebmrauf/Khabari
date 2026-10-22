import express from 'express';
import { nearbyStores, getStore } from '../controllers/storeController.js';

const storeRouter = express.Router();

storeRouter.get('/nearby', nearbyStores);
storeRouter.get('/:id', getStore);

export default storeRouter;
