import Appointment from '../models/Appointment.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import {
  sendAppointmentConfirmation,
  sendAppointmentCancellation,
  sendAppointmentReminder,
} from '../utils/emailService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const getUtcDayRange = (dateInput) => {
  const d = new Date(dateInput);
  const start = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0, 0, 0));
  const end = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1, 0, 0, 0, 0));
  return { start, end };
};

const getActorProfiles = async (user) => {
  if (user.role === 'patient') {
    const patientProfile = await Patient.findOne({ user: user._id });
    return { patientProfile };
  }
  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    return { doctorProfile };
  }
  return {};
};

const canAccessAppointment = async (user, appointment) => {
  if (user.role === 'admin') return true;
  const { patientProfile, doctorProfile } = await getActorProfiles(user);
  const aptPatientId = appointment.patient?._id?.toString() || appointment.patient?.toString();
  const aptDoctorId = appointment.doctor?._id?.toString() || appointment.doctor?.toString();

  if (user.role === 'patient') {
    return Boolean(patientProfile && aptPatientId === patientProfile._id.toString());
  }
  if (user.role === 'doctor') {
    return Boolean(doctorProfile && aptDoctorId === doctorProfile._id.toString());
  }
  return false;
};

export const getAppointments = asyncHandler(async (req, res) => {
  const { status, doctor, patient, date } = req.query;
  let query = {};
  if (status) query.status = status;

  if (req.user.role === 'patient') {
    const { patientProfile } = await getActorProfiles(req.user);
    if (!patientProfile) return res.json({ success: true, count: 0, data: [] });
    query.patient = patientProfile._id;
  } else if (req.user.role === 'doctor') {
    const { doctorProfile } = await getActorProfiles(req.user);
    if (!doctorProfile) return res.json({ success: true, count: 0, data: [] });
    query.doctor = doctorProfile._id;
  } else {
    if (doctor) query.doctor = doctor;
    if (patient) query.patient = patient;
  }

  if (date) {
    const { start, end } = getUtcDayRange(date);
    query.date = { $gte: start, $lt: end };
  }

  const appointments = await Appointment.find(query)
    .populate('patient', 'name email phone')
    .populate('doctor', 'name department specialization')
    .sort({ date: -1, time: 1 });

  res.json({ success: true, count: appointments.length, data: appointments });
});

export const getAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id)
    .populate('patient', 'name email phone bloodGroup')
    .populate('doctor', 'name department specialization email phone');
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

  if (!(await canAccessAppointment(req.user, appointment))) {
    return res.status(403).json({ success: false, message: 'Not authorized to access this appointment' });
  }

  res.json({ success: true, data: appointment });
});

export const createAppointment = asyncHandler(async (req, res) => {
  const { patient, doctor, date, time, reason, notes } = req.body;
  let targetPatientId = patient;

  if (req.user.role === 'patient') {
    const { patientProfile } = await getActorProfiles(req.user);
    if (!patientProfile) {
      return res.status(403).json({ success: false, message: 'Patient profile not found for this account' });
    }
    if (patient && patient.toString() !== patientProfile._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized to book an appointment for another patient' });
    }
    targetPatientId = patientProfile._id;
  }

  const { start, end } = getUtcDayRange(date);
  const existing = await Appointment.findOne({
    doctor,
    date: { $gte: start, $lt: end },
    time,
    status: { $in: ['scheduled', 'rescheduled'] },
  });
  if (existing) {
    return res.status(400).json({ success: false, message: 'Doctor already has an appointment at this time' });
  }

  const appointment = await Appointment.create({ patient: targetPatientId, doctor, date, time, reason, notes });
  const populated = await Appointment.findById(appointment._id)
    .populate('patient', 'name email phone')
    .populate('doctor', 'name department specialization');

  const patientDoc = await Patient.findById(targetPatientId);
  const doctorDoc = await Doctor.findById(doctor);
  if (patientDoc && doctorDoc) {
    try {
      await sendAppointmentConfirmation(populated, patientDoc, doctorDoc);
    } catch (e) {
      console.error('Email send failed:', e.message);
    }
  }

  res.status(201).json({ success: true, data: populated });
});

export const cancelAppointment = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

  if (!(await canAccessAppointment(req.user, appointment))) {
    return res.status(403).json({ success: false, message: 'Not authorized to cancel this appointment' });
  }

  if (appointment.status === 'cancelled') {
    return res.status(400).json({ success: false, message: 'Appointment already cancelled' });
  }

  appointment.status = 'cancelled';
  await appointment.save();

  const populated = await Appointment.findById(appointment._id)
    .populate('patient', 'name email phone')
    .populate('doctor', 'name department specialization');

  const patientDoc = await Patient.findById(appointment.patient);
  const doctorDoc = await Doctor.findById(appointment.doctor);
  if (patientDoc && doctorDoc) {
    try {
      await sendAppointmentCancellation(populated, patientDoc, doctorDoc);
    } catch (e) {
      console.error('Email send failed:', e.message);
    }
  }

  res.json({ success: true, data: populated });
});

export const rescheduleAppointment = asyncHandler(async (req, res) => {
  const { date, time } = req.body;
  if (!date || !time) {
    return res.status(400).json({ success: false, message: 'New date and time are required' });
  }

  const appointment = await Appointment.findById(req.params.id);
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

  if (!(await canAccessAppointment(req.user, appointment))) {
    return res.status(403).json({ success: false, message: 'Not authorized to reschedule this appointment' });
  }

  const { start, end } = getUtcDayRange(date);
  const conflict = await Appointment.findOne({
    _id: { $ne: appointment._id },
    doctor: appointment.doctor,
    date: { $gte: start, $lt: end },
    time,
    status: { $in: ['scheduled', 'rescheduled'] },
  });
  if (conflict) {
    return res.status(400).json({ success: false, message: 'Doctor already has an appointment at this time' });
  }

  appointment.previousDate = appointment.date;
  appointment.previousTime = appointment.time;
  appointment.date = date;
  appointment.time = time;
  appointment.status = 'rescheduled';
  await appointment.save();

  const populated = await Appointment.findById(appointment._id)
    .populate('patient', 'name email phone')
    .populate('doctor', 'name department specialization');

  const patientDoc = await Patient.findById(appointment.patient);
  const doctorDoc = await Doctor.findById(appointment.doctor);
  if (patientDoc && doctorDoc) {
    try {
      await sendAppointmentConfirmation(populated, patientDoc, doctorDoc);
    } catch (e) {
      console.error('Email send failed:', e.message);
    }
  }

  res.json({ success: true, data: populated });
});

export const getDoctorDashboard = asyncHandler(async (req, res) => {
  const { doctorId } = req.params;
  if (req.user.role === 'doctor') {
    const { doctorProfile } = await getActorProfiles(req.user);
    if (!doctorProfile || doctorProfile._id.toString() !== doctorId) {
      return res.status(403).json({ success: false, message: 'Not authorized to access another doctor dashboard' });
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [todayAppointments, upcoming, completed, cancelled] = await Promise.all([
    Appointment.find({ doctor: doctorId, date: { $gte: today, $lt: tomorrow }, status: { $in: ['scheduled', 'rescheduled'] } })
      .populate('patient', 'name phone email')
      .sort({ time: 1 }),
    Appointment.find({ doctor: doctorId, date: { $gte: tomorrow }, status: { $in: ['scheduled', 'rescheduled'] } })
      .populate('patient', 'name phone')
      .sort({ date: 1, time: 1 })
      .limit(10),
    Appointment.countDocuments({ doctor: doctorId, status: 'completed' }),
    Appointment.countDocuments({ doctor: doctorId, status: 'cancelled' }),
  ]);

  res.json({
    success: true,
    data: { todayAppointments, upcoming, stats: { completed, cancelled } },
  });
});

export const sendReminder = asyncHandler(async (req, res) => {
  const appointment = await Appointment.findById(req.params.id)
    .populate('patient', 'name email phone')
    .populate('doctor', 'name department');
  if (!appointment) return res.status(404).json({ success: false, message: 'Appointment not found' });

  if (!(await canAccessAppointment(req.user, appointment))) {
    return res.status(403).json({ success: false, message: 'Not authorized to send reminder for this appointment' });
  }

  try {
    await sendAppointmentReminder(appointment, appointment.patient, appointment.doctor);
    res.json({ success: true, message: 'Reminder sent successfully' });
  } catch (e) {
    res.status(500).json({ success: false, message: 'Failed to send reminder' });
  }
});

export const completeAppointment = asyncHandler(async (req, res) => {
  const existing = await Appointment.findById(req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Appointment not found' });

  if (!(await canAccessAppointment(req.user, existing))) {
    return res.status(403).json({ success: false, message: 'Not authorized to complete this appointment' });
  }

  existing.status = 'completed';
  await existing.save();

  const appointment = await Appointment.findById(existing._id)
    .populate('patient', 'name email')
    .populate('doctor', 'name department');
  res.json({ success: true, data: appointment });
});
