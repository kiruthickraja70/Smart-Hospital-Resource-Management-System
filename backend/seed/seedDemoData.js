import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import mongoose from 'mongoose';

import User from '../models/User.js';
import Patient from '../models/Patient.js';
import Doctor from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';
import Bed from '../models/Bed.js';
import Prescription from '../models/Prescription.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '../.env') });

const DEMO_DB_NAME = 'smart_hospital_demo';

const ensureUser = async ({ name, email, password, role, phone }) => {
  let user = await User.findOne({ email });
  if (!user) {
    user = await User.create({ name, email, password, role, phone });
    return user;
  }

  let changed = false;
  if (user.role !== role) {
    user.role = role;
    changed = true;
  }
  if (!user.isActive) {
    user.isActive = true;
    changed = true;
  }
  if (name && user.name !== name) {
    user.name = name;
    changed = true;
  }
  if (phone && user.phone !== phone) {
    user.phone = phone;
    changed = true;
  }
  if (changed) {
    await user.save();
  }
  return user;
};

const ensureDoctor = async (user, data) => {
  let doctor = await Doctor.findOne({ email: data.email });
  if (!doctor) {
    doctor = await Doctor.create({ user: user._id, ...data });
  }
  return doctor;
};

const ensurePatient = async (user, data) => {
  let patient = await Patient.findOne({ email: data.email });
  if (!patient) {
    patient = await Patient.create({ user: user._id, ...data });
  }
  return patient;
};

const ensureBed = async (data) => {
  let bed = await Bed.findOne({ bedNumber: data.bedNumber });
  if (!bed) {
    bed = await Bed.create(data);
  }
  return bed;
};

const ensureAppointment = async (data) => {
  let apt = await Appointment.findOne({
    patient: data.patient,
    doctor: data.doctor,
    time: data.time,
    reason: data.reason,
  });
  if (!apt) {
    apt = await Appointment.create(data);
  }
  return apt;
};

const ensurePrescription = async (data) => {
  let rx = await Prescription.findOne({
    patient: data.patient,
    doctor: data.doctor,
    diagnosis: data.diagnosis,
  });
  if (!rx) {
    rx = await Prescription.create(data);
  }
  return rx;
};

const seedDemoData = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('ABORT: MONGODB_URI is not defined in backend/.env');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri, {
      dbName: DEMO_DB_NAME,
      serverSelectionTimeoutMS: 10000,
    });

    const activeDb = conn.connection.name;
    if (activeDb !== DEMO_DB_NAME || activeDb === 'test') {
      console.error(`SAFETY ABORT: Expected database "${DEMO_DB_NAME}", got "${activeDb}".`);
      await mongoose.disconnect();
      process.exit(1);
    }

    console.log(`Connected to demo database: ${conn.connection.host} (DB: ${activeDb})`);

    // 1 Admin account
    await ensureUser({
      name: 'Demo Admin',
      email: 'admin.demo@smarthospital.demo',
      password: 'DemoAdmin123!',
      role: 'admin',
      phone: '9800000001',
    });

    // 3 Doctor accounts
    const doctorDefs = [
      {
        name: 'Dr. Sarah Johnson (Demo)',
        email: 'sarah.demo@smarthospital.demo',
        password: 'DemoDoctor123!',
        phone: '9800000011',
        specialization: 'Cardiologist',
        department: 'Cardiology',
        availability: 'available',
        experience: 12,
        qualification: 'MD, FACC',
      },
      {
        name: 'Dr. Michael Chen (Demo)',
        email: 'michael.demo@smarthospital.demo',
        password: 'DemoDoctor123!',
        phone: '9800000012',
        specialization: 'Neurologist',
        department: 'Neurology',
        availability: 'available',
        experience: 8,
        qualification: 'MD, PhD',
      },
      {
        name: 'Dr. Emily Davis (Demo)',
        email: 'emily.demo@smarthospital.demo',
        password: 'DemoDoctor123!',
        phone: '9800000013',
        specialization: 'Pediatrician',
        department: 'Pediatrics',
        availability: 'available',
        experience: 6,
        qualification: 'MD, FAAP',
      },
    ];

    const doctors = [];
    for (const d of doctorDefs) {
      const user = await ensureUser({
        name: d.name,
        email: d.email,
        password: d.password,
        role: 'doctor',
        phone: d.phone,
      });
      doctors.push(await ensureDoctor(user, {
        name: d.name,
        email: d.email,
        phone: d.phone,
        specialization: d.specialization,
        department: d.department,
        availability: d.availability,
        experience: d.experience,
        qualification: d.qualification,
      }));
    }

    // 3 Patient accounts
    const patientDefs = [
      {
        name: 'John Smith (Demo)',
        email: 'john.demo@patient.demo',
        password: 'DemoPatient123!',
        phone: '9800000021',
        dateOfBirth: new Date('1985-03-15'),
        gender: 'male',
        bloodGroup: 'O+',
        address: '123 Demo Main St',
        emergencyContact: { name: 'Mary Smith', phone: '9800000091', relation: 'Spouse' },
        medicalHistory: [{ condition: 'Hypertension', diagnosis: 'Stage 1 Hypertension', treatment: 'Lisinopril 10mg', date: new Date('2025-01-10'), notes: 'Monitor BP weekly' }],
      },
      {
        name: 'Jane Doe (Demo)',
        email: 'jane.demo@patient.demo',
        password: 'DemoPatient123!',
        phone: '9800000022',
        dateOfBirth: new Date('1990-07-22'),
        gender: 'female',
        bloodGroup: 'A+',
        address: '456 Demo Oak Ave',
        emergencyContact: { name: 'Tom Doe', phone: '9800000092', relation: 'Brother' },
        medicalHistory: [{ condition: 'Asthma', diagnosis: 'Mild persistent asthma', treatment: 'Albuterol inhaler', date: new Date('2024-06-05'), notes: 'Use inhaler as needed' }],
      },
      {
        name: 'Robert Wilson (Demo)',
        email: 'robert.demo@patient.demo',
        password: 'DemoPatient123!',
        phone: '9800000023',
        dateOfBirth: new Date('1978-11-30'),
        gender: 'male',
        bloodGroup: 'B+',
        address: '789 Demo Pine Rd',
        emergencyContact: { name: 'Lisa Wilson', phone: '9800000093', relation: 'Spouse' },
      },
    ];

    const patients = [];
    for (const p of patientDefs) {
      const user = await ensureUser({
        name: p.name,
        email: p.email,
        password: p.password,
        role: 'patient',
        phone: p.phone,
      });
      patients.push(await ensurePatient(user, {
        name: p.name,
        email: p.email,
        phone: p.phone,
        dateOfBirth: p.dateOfBirth,
        gender: p.gender,
        bloodGroup: p.bloodGroup,
        address: p.address,
        emergencyContact: p.emergencyContact,
        medicalHistory: p.medicalHistory || [],
      }));
    }

    // 3 Appointments (UTC midnight dates)
    const now = new Date();
    const tomorrowUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
    const nextWeekUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 7));

    await ensureAppointment({ patient: patients[0]._id, doctor: doctors[0]._id, date: tomorrowUtc, time: '10:00', reason: 'Demo Cardiac Checkup', status: 'scheduled' });
    await ensureAppointment({ patient: patients[1]._id, doctor: doctors[2]._id, date: nextWeekUtc, time: '14:30', reason: 'Demo Pediatric Consultation', status: 'scheduled' });
    await ensureAppointment({ patient: patients[2]._id, doctor: doctors[1]._id, date: tomorrowUtc, time: '11:00', reason: 'Demo Headache Evaluation', status: 'scheduled' });

    // 17 Beds (5 ICU, 8 General, 4 Emergency)
    for (let i = 1; i <= 5; i += 1) {
      await ensureBed({
        bedNumber: `DEMO-ICU-${String(i).padStart(2, '0')}`,
        category: 'ICU',
        ward: 'ICU Ward A',
        status: i <= 2 ? 'occupied' : 'available',
        patient: i <= 2 ? patients[i - 1]._id : null,
        occupiedAt: i <= 2 ? new Date() : null,
      });
    }
    for (let i = 1; i <= 8; i += 1) {
      await ensureBed({
        bedNumber: `DEMO-GEN-${String(i).padStart(2, '0')}`,
        category: 'General',
        ward: 'General Ward B',
        status: i <= 3 ? 'occupied' : 'available',
        patient: i <= 3 ? patients[(i - 1) % 3]._id : null,
        occupiedAt: i <= 3 ? new Date() : null,
      });
    }
    for (let i = 1; i <= 4; i += 1) {
      await ensureBed({
        bedNumber: `DEMO-EMG-${String(i).padStart(2, '0')}`,
        category: 'Emergency',
        ward: 'Emergency Ward',
        status: i === 1 ? 'occupied' : 'available',
        patient: i === 1 ? patients[0]._id : null,
        occupiedAt: i === 1 ? new Date() : null,
      });
    }

    // 1 Prescription
    await ensurePrescription({
      patient: patients[0]._id,
      doctor: doctors[0]._id,
      diagnosis: 'Hypertension - Stage 1 (Demo)',
      medications: [
        { name: 'Lisinopril', dosage: '10mg', frequency: 'Once daily', duration: '30 days', instructions: 'Take in the morning with water' },
        { name: 'Aspirin', dosage: '81mg', frequency: 'Once daily', duration: '30 days', instructions: 'Take after breakfast' },
      ],
      notes: 'Follow up in 4 weeks. Monitor blood pressure daily.',
      followUpDate: new Date(Date.now() + 28 * 24 * 60 * 60 * 1000),
    });

    const counts = {
      users: await User.countDocuments(),
      patients: await Patient.countDocuments(),
      doctors: await Doctor.countDocuments(),
      appointments: await Appointment.countDocuments(),
      beds: await Bed.countDocuments(),
      prescriptions: await Prescription.countDocuments(),
    };

    console.log('Demo seed completed (idempotent, non-destructive).');
    console.log('Collection counts in smart_hospital_demo:', JSON.stringify(counts));
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Demo seed error:', error.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
};

seedDemoData();
