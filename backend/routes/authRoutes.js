import express from 'express';
import { register, login, getMe, getUsers, createDoctorAccount } from '../controllers/authController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { registerValidation, loginValidation, createDoctorAccountValidation } from '../utils/validators.js';

const router = express.Router();

router.post('/register', registerValidation, validate, register);
router.post('/login', loginValidation, validate, login);
router.get('/me', protect, getMe);
router.get('/users', protect, authorize('admin'), getUsers);
router.post('/doctors', protect, authorize('admin'), createDoctorAccountValidation, validate, createDoctorAccount);

export default router;
