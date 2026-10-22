import express from 'express';
import {
    getMyMess, createMess, joinMess, leaveMess, updateMess, addMember, updateMember,
    getMonth, setMeals, addEntry, deleteEntry, importableOrders, addOrderAsBazar,
} from '../controllers/messController.js';
import authUser from '../middleware/auth.js';
import HttpError from '../utils/httpError.js';
import {
    validateRequest, messCreateSchema, messJoinSchema, messUpdateSchema, messMemberSchema, messMemberUpdateSchema,
    messMealsSchema, messEntrySchema, messOrderSchema,
} from '../middleware/validator.js';

const messRouter = express.Router();
messRouter.use(authUser);

const validId = (name) => (req, res, next) =>
    /^[a-f\d]{24}$/i.test(req.params[name]) ? next() : next(new HttpError(400, 'Invalid id'));

messRouter.get('/', getMyMess);
messRouter.post('/', validateRequest(messCreateSchema), createMess);
messRouter.put('/', validateRequest(messUpdateSchema), updateMess);
messRouter.post('/join', validateRequest(messJoinSchema), joinMess);
messRouter.post('/leave', leaveMess);

messRouter.post('/members', validateRequest(messMemberSchema), addMember);
messRouter.put('/members/:memberId', validId('memberId'), validateRequest(messMemberUpdateSchema), updateMember);

messRouter.get('/month/:month', (req, res, next) =>
    /^\d{4}-(0[1-9]|1[0-2])$/.test(req.params.month) ? next() : next(new HttpError(400, 'Use the format YYYY-MM')), getMonth);
messRouter.put('/meals', validateRequest(messMealsSchema), setMeals);
messRouter.post('/entries', validateRequest(messEntrySchema), addEntry);
messRouter.delete('/entries/:entryId', validId('entryId'), deleteEntry);

messRouter.get('/orders', importableOrders);
messRouter.post('/orders', validateRequest(messOrderSchema), addOrderAsBazar);

export default messRouter;
