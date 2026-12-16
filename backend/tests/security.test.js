import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { io as ioClient } from '../../frontend/node_modules/socket.io-client/build/esm/index.js';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { server } = await import('../server.js');
const { generateToken } = await import('../utils/generateToken.js');
const { default: User } = await import('../models/User.js');
const { default: Patient } = await import('../models/Patient.js');
const { default: Doctor } = await import('../models/Doctor.js');
const { default: Appointment } = await import('../models/Appointment.js');
const { default: Prescription } = await import('../models/Prescription.js');
const { default: Bed } = await import('../models/Bed.js');

const ids = {
  adminUser: new mongoose.Types.ObjectId(),
  doctorUser1: new mongoose.Types.ObjectId(),
  doctorUser2: new mongoose.Types.ObjectId(),
  patientUser1: new mongoose.Types.ObjectId(),
  patientUser2: new mongoose.Types.ObjectId(),
  inactiveUser: new mongoose.Types.ObjectId(),
  doctor1: new mongoose.Types.ObjectId(),
  doctor2: new mongoose.Types.ObjectId(),
  patient1: new mongoose.Types.ObjectId(),
  patient2: new mongoose.Types.ObjectId(),
  appointment1: new mongoose.Types.ObjectId(),
  appointment2: new mongoose.Types.ObjectId(),
  prescription1: new mongoose.Types.ObjectId(),
  prescription2: new mongoose.Types.ObjectId(),
  bed1: new mongoose.Types.ObjectId(),
};

const usersById = {
  [ids.adminUser.toString()]: { _id: ids.adminUser, name: 'Admin', email: 'admin@test.com', role: 'admin', isActive: true },
  [ids.doctorUser1.toString()]: { _id: ids.doctorUser1, name: 'Dr. One', email: 'doc1@test.com', role: 'doctor', isActive: true },
  [ids.doctorUser2.toString()]: { _id: ids.doctorUser2, name: 'Dr. Two', email: 'doc2@test.com', role: 'doctor', isActive: true },
  [ids.patientUser1.toString()]: { _id: ids.patientUser1, name: 'Pat One', email: 'pat1@test.com', role: 'patient', isActive: true },
  [ids.patientUser2.toString()]: { _id: ids.patientUser2, name: 'Pat Two', email: 'pat2@test.com', role: 'patient', isActive: true },
  [ids.inactiveUser.toString()]: { _id: ids.inactiveUser, name: 'Inactive', email: 'inactive@test.com', role: 'patient', isActive: false },
};

const patients = [
  { _id: ids.patient1, user: ids.patientUser1, name: 'Pat One', email: 'pat1@test.com', phone: '1111111111' },
  { _id: ids.patient2, user: ids.patientUser2, name: 'Pat Two', email: 'pat2@test.com', phone: '2222222222' },
];

const doctors = [
  { _id: ids.doctor1, user: ids.doctorUser1, name: 'Dr. One', email: 'doc1@test.com', phone: '3333333333', specialization: 'Cardiology', department: 'Cardiology', availability: 'available' },
  { _id: ids.doctor2, user: ids.doctorUser2, name: 'Dr. Two', email: 'doc2@test.com', phone: '4444444444', specialization: 'Neurology', department: 'Neurology', availability: 'available' },
];

const wrapQuery = (result) => ({
  select() { return this; },
  populate() { return this; },
  sort() { return this; },
  limit() { return this; },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const wrapDoc = (doc) => ({
  ...doc,
  save: async () => doc,
  deleteOne: async () => doc,
});

let baseUrl;
let tokens;
let capturedBedFindSelect = null;

before(async () => {
  if (!server.listening) {
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  } else {
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  }

  tokens = {
    admin: generateToken(ids.adminUser.toString()),
    doctor1: generateToken(ids.doctorUser1.toString()),
    doctor2: generateToken(ids.doctorUser2.toString()),
    patient1: generateToken(ids.patientUser1.toString()),
    patient2: generateToken(ids.patientUser2.toString()),
    inactive: generateToken(ids.inactiveUser.toString()),
  };
});

after(async () => {
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  capturedBedFindSelect = null;

  User.findById = (id) => wrapQuery(usersById[id?.toString()] || null);
  User.findOne = ({ email }) => wrapQuery(Object.values(usersById).find((u) => u.email === email) || null);
  User.create = async (data) => ({ _id: new mongoose.Types.ObjectId(), ...data });

  Patient.findById = (id) => wrapQuery(patients.find((p) => p._id.toString() === id?.toString()) || null);
  Patient.findOne = ({ user }) => wrapQuery(patients.find((p) => p.user.toString() === user?.toString()) || null);
  Patient.create = async (data) => ({ _id: new mongoose.Types.ObjectId(), ...data });

  Doctor.findById = (id) => {
    const doc = doctors.find((d) => d._id.toString() === id?.toString());
    return wrapQuery(doc ? wrapDoc(doc) : null);
  };
  Doctor.findOne = ({ user }) => wrapQuery(doctors.find((d) => d.user.toString() === user?.toString()) || null);
  Doctor.create = async (data) => ({ _id: new mongoose.Types.ObjectId(), ...data });

  const appointments = [
    wrapDoc({ _id: ids.appointment1, patient: patients[0], doctor: doctors[0], date: new Date('2026-12-20'), time: '10:00', reason: 'Checkup', status: 'scheduled' }),
    wrapDoc({ _id: ids.appointment2, patient: patients[1], doctor: doctors[1], date: new Date('2026-12-21'), time: '11:00', reason: 'Followup', status: 'scheduled' }),
  ];

  Appointment.find = (query = {}) => {
    const filtered = appointments.filter((a) => {
      if (query.patient && a.patient._id.toString() !== query.patient.toString()) return false;
      if (query.doctor && a.doctor._id.toString() !== query.doctor.toString()) return false;
      return true;
    });
    return wrapQuery(filtered);
  };
  Appointment.findById = (id) => wrapQuery(appointments.find((a) => a._id.toString() === id?.toString()) || null);
  Appointment.findOne = () => wrapQuery(null);
  Appointment.create = async (data) => ({ _id: ids.appointment1, ...data });
  Appointment.countDocuments = async () => 0;

  const prescriptions = [
    wrapDoc({ _id: ids.prescription1, patient: patients[0], doctor: doctors[0], diagnosis: 'Flu', medications: [] }),
    wrapDoc({ _id: ids.prescription2, patient: patients[1], doctor: doctors[1], diagnosis: 'Cold', medications: [] }),
  ];

  Prescription.find = (query = {}) => {
    const filtered = prescriptions.filter((rx) => {
      if (query.patient && rx.patient._id.toString() !== query.patient.toString()) return false;
      if (query.doctor && rx.doctor._id.toString() !== query.doctor.toString()) return false;
      return true;
    });
    return wrapQuery(filtered);
  };
  Prescription.findById = (id) => wrapQuery(prescriptions.find((rx) => rx._id.toString() === id?.toString()) || null);
  Prescription.create = async (data) => ({ _id: ids.prescription1, ...data });

  const beds = [
    { _id: ids.bed1, bedNumber: 'ICU-01', category: 'ICU', ward: 'ICU A', status: 'occupied' },
  ];
  Bed.find = () => ({
    sort() { return this; },
    populate() { return this; },
    select(fields) { capturedBedFindSelect = fields; return this; },
    then(resolve, reject) { return Promise.resolve(beds).then(resolve, reject); },
  });
});

const apiRequest = async (path, { method = 'GET', token, body } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  return { status: res.status, data };
};

describe('1. Doctor Registration Restriction', () => {
  it('blocks public registration with role=doctor', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Fake Doc', email: 'fakedoc@test.com', password: 'password123', role: 'doctor' },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  it('blocks public registration with role=admin', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'Fake Admin', email: 'fakeadmin@test.com', password: 'password123', role: 'admin' },
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.success, false);
  });

  it('allows public registration as patient', async () => {
    const res = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name: 'New Patient', email: 'newpat@test.com', password: 'password123', phone: '5555555555' },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.data.user.role, 'patient');
  });

  it('blocks non-admin from creating doctor account via /api/auth/doctors', async () => {
    const res = await apiRequest('/api/auth/doctors', {
      method: 'POST',
      token: tokens.patient1,
      body: {
        name: 'Dr. New', email: 'newdoc@test.com', password: 'password123',
        phone: '6666666666', specialization: 'Cardiologist', department: 'Cardiology',
      },
    });
    assert.equal(res.status, 403);
  });

  it('allows admin to create doctor account via /api/auth/doctors', async () => {
    const res = await apiRequest('/api/auth/doctors', {
      method: 'POST',
      token: tokens.admin,
      body: {
        name: 'Dr. New', email: 'newdoc@test.com', password: 'password123',
        phone: '6666666666', specialization: 'Cardiologist', department: 'Cardiology',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.data.data.user.role, 'doctor');
  });
});

describe('2. Patient API IDOR & Ownership Checks', () => {
  it('blocks patient1 from reading patient2 record', async () => {
    const res = await apiRequest(`/api/patients/${ids.patient2}`, { token: tokens.patient1 });
    assert.equal(res.status, 403);
  });

  it('allows patient1 to read own patient record', async () => {
    const res = await apiRequest(`/api/patients/${ids.patient1}`, { token: tokens.patient1 });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.name, 'Pat One');
  });

  it('allows doctor to read patient2 record', async () => {
    const res = await apiRequest(`/api/patients/${ids.patient2}`, { token: tokens.doctor1 });
    assert.equal(res.status, 200);
  });
});

describe('3. Appointment API IDOR & Ownership Checks', () => {
  it('filters GET /api/appointments to only patient1 own appointments even if patient2 query param is passed', async () => {
    const res = await apiRequest(`/api/appointments?patient=${ids.patient2}`, { token: tokens.patient1 });
    assert.equal(res.status, 200);
    assert.equal(res.data.count, 1);
    assert.equal(res.data.data[0]._id, ids.appointment1.toString());
  });

  it('blocks patient1 from reading appointment2', async () => {
    const res = await apiRequest(`/api/appointments/${ids.appointment2}`, { token: tokens.patient1 });
    assert.equal(res.status, 403);
  });

  it('blocks patient1 from booking appointment for patient2', async () => {
    const res = await apiRequest('/api/appointments', {
      method: 'POST',
      token: tokens.patient1,
      body: { patient: ids.patient2, doctor: ids.doctor1, date: '2026-12-25', time: '09:00', reason: 'Checkup' },
    });
    assert.equal(res.status, 403);
  });

  it('blocks patient1 from cancelling appointment2', async () => {
    const res = await apiRequest(`/api/appointments/${ids.appointment2}/cancel`, {
      method: 'PUT',
      token: tokens.patient1,
    });
    assert.equal(res.status, 403);
  });

  it('allows patient1 to cancel own appointment1', async () => {
    const res = await apiRequest(`/api/appointments/${ids.appointment1}/cancel`, {
      method: 'PUT',
      token: tokens.patient1,
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.status, 'cancelled');
  });

  it('blocks doctor1 from accessing doctor2 dashboard', async () => {
    const res = await apiRequest(`/api/appointments/doctor/${ids.doctor2}/dashboard`, { token: tokens.doctor1 });
    assert.equal(res.status, 403);
  });

  it('allows doctor1 to access own dashboard', async () => {
    const res = await apiRequest(`/api/appointments/doctor/${ids.doctor1}/dashboard`, { token: tokens.doctor1 });
    assert.equal(res.status, 200);
  });
});

describe('4. Prescription & Doctor Availability IDOR Checks', () => {
  it('blocks patient1 from reading patient2 prescription by ID', async () => {
    const res = await apiRequest(`/api/prescriptions/${ids.prescription2}`, { token: tokens.patient1 });
    assert.equal(res.status, 403);
  });

  it('blocks patient1 from reading patient2 prescription history', async () => {
    const res = await apiRequest(`/api/prescriptions/patient/${ids.patient2}`, { token: tokens.patient1 });
    assert.equal(res.status, 403);
  });

  it('allows patient1 to read own prescription1', async () => {
    const res = await apiRequest(`/api/prescriptions/${ids.prescription1}`, { token: tokens.patient1 });
    assert.equal(res.status, 200);
  });

  it('blocks doctor1 from updating doctor2 availability', async () => {
    const res = await apiRequest(`/api/doctors/${ids.doctor2}/availability`, {
      method: 'PATCH',
      token: tokens.doctor1,
      body: { availability: 'on_leave' },
    });
    assert.equal(res.status, 403);
  });

  it('allows doctor1 to update own availability', async () => {
    const res = await apiRequest(`/api/doctors/${ids.doctor1}/availability`, {
      method: 'PATCH',
      token: tokens.doctor1,
      body: { availability: 'on_leave' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.data.data.availability, 'on_leave');
  });

  it('allows admin to update any doctor availability', async () => {
    const res = await apiRequest(`/api/doctors/${ids.doctor2}/availability`, {
      method: 'PATCH',
      token: tokens.admin,
      body: { availability: 'unavailable' },
    });
    assert.equal(res.status, 200);
  });
});

describe('5. Bed PII Protection & Socket.IO Authentication', () => {
  it('strips patient PII from GET /api/beds for patient role', async () => {
    const res = await apiRequest('/api/beds', { token: tokens.patient1 });
    assert.equal(res.status, 200);
    assert.equal(capturedBedFindSelect, '-patient -occupiedAt -notes');
  });

  it('rejects unauthenticated Socket.IO connection', async () => {
    await assert.rejects(
      () =>
        new Promise((resolve, reject) => {
          const client = ioClient(baseUrl, { autoConnect: true, reconnection: false });
          client.on('connect', () => {
            client.close();
            resolve();
          });
          client.on('connect_error', (err) => {
            client.close();
            reject(err);
          });
        }),
      /Authentication error/
    );
  });

  it('rejects Socket.IO connection for inactive user', async () => {
    await assert.rejects(
      () =>
        new Promise((resolve, reject) => {
          const client = ioClient(baseUrl, { auth: { token: tokens.inactive }, reconnection: false });
          client.on('connect', () => {
            client.close();
            resolve();
          });
          client.on('connect_error', (err) => {
            client.close();
            reject(err);
          });
        }),
      /Authentication error/
    );
  });

  it('allows authenticated Socket.IO connection and joinBedDashboard room', async () => {
    const joinRes = await new Promise((resolve, reject) => {
      const client = ioClient(baseUrl, { auth: { token: tokens.admin }, reconnection: false });
      client.on('connect', () => {
        client.emit('joinBedDashboard', (ack) => {
          client.close();
          resolve(ack);
        });
      });
      client.on('connect_error', (err) => {
        client.close();
        reject(err);
      });
    });
    assert.deepEqual(joinRes, { success: true });
  });
});
