import Prescription from '../models/Prescription.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pickFields } from '../utils/pickFields.js';

const ALLOWED_PRESCRIPTION_FIELDS = ['patient', 'doctor', 'appointment', 'diagnosis', 'medications', 'notes', 'followUpDate'];

const canAccessPrescription = async (user, prescription) => {
  if (user.role === 'admin') return true;
  const rxPatientId = prescription.patient?._id?.toString() || prescription.patient?.toString();
  const rxDoctorId = prescription.doctor?._id?.toString() || prescription.doctor?.toString();

  if (user.role === 'patient') {
    const patientProfile = await Patient.findOne({ user: user._id });
    return Boolean(patientProfile && rxPatientId === patientProfile._id.toString());
  }
  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    return Boolean(doctorProfile && rxDoctorId === doctorProfile._id.toString());
  }
  return false;
};

export const getPrescriptions = asyncHandler(async (req, res) => {
  const { patient, doctor } = req.query;
  let query = {};

  if (req.user.role === 'patient') {
    const patientProfile = await Patient.findOne({ user: req.user._id });
    if (!patientProfile) return res.json({ success: true, count: 0, data: [] });
    query.patient = patientProfile._id;
  } else if (req.user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: req.user._id });
    if (!doctorProfile) return res.json({ success: true, count: 0, data: [] });
    query.doctor = doctorProfile._id;
    if (patient) query.patient = patient;
  } else {
    if (patient) query.patient = patient;
    if (doctor) query.doctor = doctor;
  }

  const prescriptions = await Prescription.find(query)
    .populate('patient', 'name email phone dateOfBirth bloodGroup')
    .populate('doctor', 'name department specialization qualification')
    .sort({ createdAt: -1 });

  res.json({ success: true, count: prescriptions.length, data: prescriptions });
});

export const getPrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id)
    .populate('patient', 'name email phone dateOfBirth gender bloodGroup')
    .populate('doctor', 'name department specialization qualification phone email');
  if (!prescription) return res.status(404).json({ success: false, message: 'Prescription not found' });

  if (!(await canAccessPrescription(req.user, prescription))) {
    return res.status(403).json({ success: false, message: 'Not authorized to access this prescription' });
  }

  res.json({ success: true, data: prescription });
});

export const createPrescription = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_PRESCRIPTION_FIELDS);
  if (req.user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: req.user._id });
    if (!doctorProfile) {
      return res.status(403).json({ success: false, message: 'Doctor profile not found for this account' });
    }
    if (payload.doctor && payload.doctor.toString() !== doctorProfile._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to create prescription for another doctor' });
    }
    payload.doctor = doctorProfile._id;
  }

  const prescription = await Prescription.create(payload);
  const populated = await Prescription.findById(prescription._id)
    .populate('patient', 'name email phone dateOfBirth bloodGroup')
    .populate('doctor', 'name department specialization qualification');
  res.status(201).json({ success: true, data: populated });
});

export const deletePrescription = asyncHandler(async (req, res) => {
  const prescription = await Prescription.findById(req.params.id);
  if (!prescription) return res.status(404).json({ success: false, message: 'Prescription not found' });

  if (req.user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: req.user._id });
    if (!doctorProfile || prescription.doctor.toString() !== doctorProfile._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this prescription' });
    }
  }

  await prescription.deleteOne();
  res.json({ success: true, message: 'Prescription deleted successfully' });
});

export const getPatientPrescriptionHistory = asyncHandler(async (req, res) => {
  if (req.user.role === 'patient') {
    const patientProfile = await Patient.findOne({ user: req.user._id });
    if (!patientProfile || patientProfile._id.toString() !== req.params.patientId) {
      return res.status(403).json({ success: false, message: 'Not authorized to access another patient prescription history' });
    }
  }

  const prescriptions = await Prescription.find({ patient: req.params.patientId })
    .populate('doctor', 'name department specialization')
    .sort({ createdAt: -1 });
  res.json({ success: true, count: prescriptions.length, data: prescriptions });
});
