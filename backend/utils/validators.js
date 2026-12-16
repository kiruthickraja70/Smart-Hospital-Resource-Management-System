import { body } from 'express-validator';

export const registerValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role')
    .optional()
    .equals('patient')
    .withMessage('Public registration is only allowed for patient accounts'),
];

export const createDoctorAccountValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
  body('specialization').trim().notEmpty().withMessage('Specialization is required'),
  body('department').notEmpty().withMessage('Department is required'),
];

export const loginValidation = [
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

export const patientValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
];

export const patientUpdateValidation = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().trim().notEmpty().withMessage('Phone cannot be empty'),
  body('gender').optional().isIn(['male', 'female', 'other']).withMessage('Invalid gender'),
  body('bloodGroup').optional().isIn(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']).withMessage('Invalid blood group'),
  body('dateOfBirth').optional({ values: 'falsy' }).isISO8601().withMessage('Valid dateOfBirth is required'),
];

export const medicalHistoryValidation = [
  body('condition').trim().notEmpty().withMessage('Condition is required'),
];

export const doctorValidation = [
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('phone').trim().notEmpty().withMessage('Phone is required'),
  body('specialization').trim().notEmpty().withMessage('Specialization is required'),
  body('department').notEmpty().withMessage('Department is required'),
];

export const doctorUpdateValidation = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('phone').optional().trim().notEmpty().withMessage('Phone cannot be empty'),
  body('specialization').optional().trim().notEmpty().withMessage('Specialization cannot be empty'),
  body('department')
    .optional()
    .isIn(['Cardiology', 'Neurology', 'Orthopedics', 'Pediatrics', 'General Medicine', 'Emergency', 'ICU', 'Surgery', 'Radiology'])
    .withMessage('Invalid department'),
  body('availability').optional().isIn(['available', 'unavailable', 'on_leave']).withMessage('Invalid availability'),
  body('experience').optional().isInt({ min: 0 }).withMessage('Experience must be a non-negative integer'),
];

export const doctorAvailabilityValidation = [
  body('availability').isIn(['available', 'unavailable', 'on_leave']).withMessage('Invalid availability status'),
];

export const appointmentValidation = [
  body('patient').notEmpty().withMessage('Patient is required'),
  body('doctor').notEmpty().withMessage('Doctor is required'),
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time').notEmpty().withMessage('Time is required'),
  body('reason').trim().notEmpty().withMessage('Reason is required'),
];

export const appointmentRescheduleValidation = [
  body('date').isISO8601().withMessage('Valid date is required'),
  body('time').trim().notEmpty().withMessage('Time is required'),
];

export const bedValidation = [
  body('bedNumber').trim().notEmpty().withMessage('Bed number is required'),
  body('category').isIn(['ICU', 'General', 'Emergency']).withMessage('Invalid category'),
  body('ward').trim().notEmpty().withMessage('Ward is required'),
];

export const bedUpdateValidation = [
  body('bedNumber').optional().trim().notEmpty().withMessage('Bed number cannot be empty'),
  body('category').optional().isIn(['ICU', 'General', 'Emergency']).withMessage('Invalid category'),
  body('ward').optional().trim().notEmpty().withMessage('Ward cannot be empty'),
  body('status').optional().isIn(['available', 'occupied']).withMessage('Invalid bed status'),
];

export const bedAssignValidation = [
  body('patientId').notEmpty().withMessage('Patient ID is required'),
];

export const prescriptionValidation = [
  body('patient').notEmpty().withMessage('Patient is required'),
  body('doctor').notEmpty().withMessage('Doctor is required'),
  body('diagnosis').trim().notEmpty().withMessage('Diagnosis is required'),
  body('medications').isArray({ min: 1 }).withMessage('At least one medication is required'),
];
