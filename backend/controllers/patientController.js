import Patient from '../models/Patient.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pickFields } from '../utils/pickFields.js';

const ALLOWED_PATIENT_FIELDS = ['name', 'email', 'phone', 'dateOfBirth', 'gender', 'bloodGroup', 'address', 'emergencyContact'];
const ALLOWED_HISTORY_FIELDS = ['condition', 'diagnosis', 'treatment', 'date', 'notes'];

export const getPatients = asyncHandler(async (req, res) => {
  const { search } = req.query;
  let query = {};
  if (search) {
    query = {
      $or: [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ],
    };
  }
  const patients = await Patient.find(query).sort({ createdAt: -1 });
  res.json({ success: true, count: patients.length, data: patients });
});

export const getPatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });

  if (req.user.role === 'patient' && patient.user?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Not authorized to access this patient record' });
  }

  res.json({ success: true, data: patient });
});

export const createPatient = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_PATIENT_FIELDS);
  const patient = await Patient.create(payload);
  res.status(201).json({ success: true, data: patient });
});

export const updatePatient = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_PATIENT_FIELDS);
  const patient = await Patient.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
  res.json({ success: true, data: patient });
});

export const deletePatient = asyncHandler(async (req, res) => {
  const patient = await Patient.findByIdAndDelete(req.params.id);
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
  res.json({ success: true, message: 'Patient deleted successfully' });
});

export const addMedicalHistory = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
  const entry = pickFields(req.body, ALLOWED_HISTORY_FIELDS);
  patient.medicalHistory.push(entry);
  await patient.save();
  res.json({ success: true, data: patient });
});

export const deleteMedicalHistory = asyncHandler(async (req, res) => {
  const patient = await Patient.findById(req.params.id);
  if (!patient) return res.status(404).json({ success: false, message: 'Patient not found' });
  patient.medicalHistory = patient.medicalHistory.filter((h) => h._id.toString() !== req.params.historyId);
  await patient.save();
  res.json({ success: true, data: patient });
});
