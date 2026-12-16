import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { server } = await import('../server.js');
const { generateToken } = await import('../utils/generateToken.js');
const { default: User } = await import('../models/User.js');
const { default: Patient } = await import('../models/Patient.js');
const { default: Doctor } = await import('../models/Doctor.js');
const { default: Appointment } = await import('../models/Appointment.js');
const { default: Bed } = await import('../models/Bed.js');

const adminId = new mongoose.Types.ObjectId();
const patientId = new mongoose.Types.ObjectId();
const doctorId = new mongoose.Types.ObjectId();
const appointmentId = new mongoose.Types.ObjectId();
const occupiedBedId = new mongoose.Types.ObjectId();
const availableBedId = new mongoose.Types.ObjectId();

const wrapQuery = (result) => ({
  select() { return this; },
  populate() { return this; },
  sort() { return this; },
  limit() { return this; },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

let baseUrl;
let adminToken;
let capturedPatientUpdate = null;
let capturedDoctorUpdate = null;
let capturedAppointmentConflictQuery = null;

before(async () => {
  if (!server.listening) {
    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  } else {
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  }
  adminToken = generateToken(adminId.toString());
});

after(async () => {
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  capturedPatientUpdate = null;
  capturedDoctorUpdate = null;
  capturedAppointmentConflictQuery = null;

  User.findById = (id) => wrapQuery(id?.toString() === adminId.toString()
    ? { _id: adminId, name: 'Admin', email: 'admin@test.com', role: 'admin', isActive: true }
    : null);

  Patient.findById = (id) => {
    if (id === 'invalid-id') {
      const err = new Error('Cast to ObjectId failed');
      err.name = 'CastError';
      return Promise.reject(err);
    }
    return wrapQuery({ _id: patientId, name: 'Pat', email: 'pat@test.com', phone: '123', medicalHistory: [], save: async () => {} });
  };
  Patient.findByIdAndUpdate = (id, payload) => {
    capturedPatientUpdate = payload;
    return wrapQuery({ _id: patientId, ...payload });
  };

  Doctor.findById = () => wrapQuery({ _id: doctorId, name: 'Dr. Test', email: 'doc@test.com', department: 'Cardiology' });
  Doctor.findByIdAndUpdate = (id, payload) => {
    capturedDoctorUpdate = payload;
    return wrapQuery({ _id: doctorId, ...payload });
  };

  Appointment.findById = () => wrapQuery({
    _id: appointmentId,
    patient: patientId,
    doctor: doctorId,
    date: new Date('2026-12-20'),
    time: '10:00',
    status: 'scheduled',
    save: async function () { return this; },
  });
  Appointment.findOne = (query) => {
    capturedAppointmentConflictQuery = query;
    return wrapQuery(null);
  };

  Bed.findById = (id) => {
    if (id?.toString() === occupiedBedId.toString()) {
      return wrapQuery({ _id: occupiedBedId, bedNumber: 'ICU-01', status: 'occupied', deleteOne: async () => {} });
    }
    if (id?.toString() === availableBedId.toString()) {
      return wrapQuery({ _id: availableBedId, bedNumber: 'GEN-01', category: 'General', ward: 'Ward B', status: 'available', deleteOne: async () => {} });
    }
    return wrapQuery(null);
  };
});

const apiRequest = async (path, { method = 'GET', token, body } = {}) => {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, data: await res.json() };
};

describe('Phase 2 Backend Validations & Business Rules', () => {
  it('handles async CastError cleanly via asyncHandler + errorHandler (404)', async () => {
    const res = await apiRequest('/api/patients/invalid-id', { token: adminToken });
    assert.equal(res.status, 404);
    assert.equal(res.data.message, 'Resource not found');
  });

  it('rejects invalid bloodGroup on PUT /api/patients/:id', async () => {
    const res = await apiRequest(`/api/patients/${patientId}`, {
      method: 'PUT',
      token: adminToken,
      body: { bloodGroup: 'Z+' },
    });
    assert.equal(res.status, 400);
  });

  it('whitelists fields on PUT /api/patients/:id', async () => {
    const res = await apiRequest(`/api/patients/${patientId}`, {
      method: 'PUT',
      token: adminToken,
      body: { name: 'Updated Pat', user: adminId.toString(), __v: 99, role: 'admin' },
    });
    assert.equal(res.status, 200);
    assert.equal(capturedPatientUpdate.name, 'Updated Pat');
    assert.equal(capturedPatientUpdate.user, undefined);
    assert.equal(capturedPatientUpdate.role, undefined);
  });

  it('rejects empty condition on POST /api/patients/:id/medical-history', async () => {
    const res = await apiRequest(`/api/patients/${patientId}/medical-history`, {
      method: 'POST',
      token: adminToken,
      body: { diagnosis: 'No condition provided' },
    });
    assert.equal(res.status, 400);
  });

  it('rejects negative experience on PUT /api/doctors/:id and whitelists fields', async () => {
    const badRes = await apiRequest(`/api/doctors/${doctorId}`, {
      method: 'PUT',
      token: adminToken,
      body: { experience: -3 },
    });
    assert.equal(badRes.status, 400);

    const okRes = await apiRequest(`/api/doctors/${doctorId}`, {
      method: 'PUT',
      token: adminToken,
      body: { experience: 5, user: adminId.toString() },
    });
    assert.equal(okRes.status, 200);
    assert.equal(capturedDoctorUpdate.experience, 5);
    assert.equal(capturedDoctorUpdate.user, undefined);
  });

  it('rejects invalid availability on PATCH /api/doctors/:id/availability', async () => {
    const res = await apiRequest(`/api/doctors/${doctorId}/availability`, {
      method: 'PATCH',
      token: adminToken,
      body: { availability: 'vacation' },
    });
    assert.equal(res.status, 400);
  });

  it('validates reschedule date and uses UTC day-range conflict query', async () => {
    const badRes = await apiRequest(`/api/appointments/${appointmentId}/reschedule`, {
      method: 'PUT',
      token: adminToken,
      body: { date: 'not-a-date', time: '12:00' },
    });
    assert.equal(badRes.status, 400);

    const okRes = await apiRequest(`/api/appointments/${appointmentId}/reschedule`, {
      method: 'PUT',
      token: adminToken,
      body: { date: '2026-12-25', time: '14:00' },
    });
    assert.equal(okRes.status, 200);
    assert.ok(capturedAppointmentConflictQuery.date.$gte instanceof Date);
    assert.ok(capturedAppointmentConflictQuery.date.$lt instanceof Date);
    assert.equal(capturedAppointmentConflictQuery.date.$gte.toISOString(), '2026-12-25T00:00:00.000Z');
    assert.equal(capturedAppointmentConflictQuery.date.$lt.toISOString(), '2026-12-26T00:00:00.000Z');
  });

  it('validates bed update/assign and prevents deleting an occupied bed', async () => {
    const badBedUpdate = await apiRequest(`/api/beds/${availableBedId}`, {
      method: 'PUT',
      token: adminToken,
      body: { category: 'VIP' },
    });
    assert.equal(badBedUpdate.status, 400);

    const badAssign = await apiRequest(`/api/beds/${availableBedId}/assign`, {
      method: 'PUT',
      token: adminToken,
      body: {},
    });
    assert.equal(badAssign.status, 400);

    const deleteOccupied = await apiRequest(`/api/beds/${occupiedBedId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteOccupied.status, 400);

    const deleteAvailable = await apiRequest(`/api/beds/${availableBedId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(deleteAvailable.status, 200);
  });
});
