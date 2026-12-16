import Doctor from '../models/Doctor.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { pickFields } from '../utils/pickFields.js';

const ALLOWED_DOCTOR_FIELDS = ['name', 'email', 'phone', 'specialization', 'department', 'availability', 'experience', 'qualification'];

export const getDoctors = asyncHandler(async (req, res) => {
  const { department, availability, search } = req.query;
  let query = {};
  if (department) query.department = department;
  if (availability) query.availability = availability;
  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { specialization: { $regex: search, $options: 'i' } },
      { department: { $regex: search, $options: 'i' } },
    ];
  }
  const doctors = await Doctor.find(query).sort({ name: 1 });
  res.json({ success: true, count: doctors.length, data: doctors });
});

export const getDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
  res.json({ success: true, data: doctor });
});

export const createDoctor = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_DOCTOR_FIELDS);
  const doctor = await Doctor.create(payload);
  res.status(201).json({ success: true, data: doctor });
});

export const updateDoctor = asyncHandler(async (req, res) => {
  const payload = pickFields(req.body, ALLOWED_DOCTOR_FIELDS);
  const doctor = await Doctor.findByIdAndUpdate(req.params.id, payload, { new: true, runValidators: true });
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
  res.json({ success: true, data: doctor });
});

export const deleteDoctor = asyncHandler(async (req, res) => {
  const doctor = await Doctor.findByIdAndDelete(req.params.id);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
  res.json({ success: true, message: 'Doctor deleted successfully' });
});

export const updateAvailability = asyncHandler(async (req, res) => {
  const { availability } = req.body;
  const allowedStatuses = ['available', 'unavailable', 'on_leave'];
  if (!allowedStatuses.includes(availability)) {
    return res.status(400).json({ success: false, message: 'Invalid availability status' });
  }

  const doctor = await Doctor.findById(req.params.id);
  if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

  if (req.user.role === 'doctor' && doctor.user?.toString() !== req.user._id.toString()) {
    return res.status(403).json({ success: false, message: 'Not authorized to update another doctor availability' });
  }

  doctor.availability = availability;
  await doctor.save();
  res.json({ success: true, data: doctor });
});
