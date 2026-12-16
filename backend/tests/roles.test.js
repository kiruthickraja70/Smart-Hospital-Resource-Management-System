import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const { server } = await import('../server.js');
const { default: User } = await import('../models/User.js');
const { default: Doctor } = await import('../models/Doctor.js');
const { default: Patient } = await import('../models/Patient.js');

const ids = {
  admin: new mongoose.Types.ObjectId(),
  doctorUser: new mongoose.Types.ObjectId(),
  patientUser: new mongoose.Types.ObjectId(),
  doctorProfile: new mongoose.Types.ObjectId(),
  patientProfile: new mongoose.Types.ObjectId(),
};

const users = [
  {
    _id: ids.admin,
    name: 'Demo Admin',
    email: 'admin.demo@smarthospital.demo',
    role: 'admin',
    isActive: true,
    matchPassword: async (pw) => pw === 'DemoAdmin123!',
  },
  {
    _id: ids.doctorUser,
    name: 'Dr. Sarah Johnson (Demo)',
    email: 'sarah.demo@smarthospital.demo',
    role: 'doctor',
    isActive: true,
    matchPassword: async (pw) => pw === 'DemoDoctor123!',
  },
  {
    _id: ids.patientUser,
    name: 'John Smith (Demo)',
    email: 'john.demo@patient.demo',
    role: 'patient',
    isActive: true,
    matchPassword: async (pw) => pw === 'DemoPatient123!',
  },
];

const wrapQuery = (val) => ({
  select() { return this; },
  then(res, rej) { return Promise.resolve(val).then(res, rej); },
});

let baseUrl;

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
});

after(async () => {
  if (server.listening) {
    await new Promise((resolve) => server.close(resolve));
  }
});

beforeEach(() => {
  User.findOne = ({ email }) => wrapQuery(users.find((u) => u.email === email) || null);
  User.findById = (id) => wrapQuery(users.find((u) => u._id.toString() === id?.toString()) || null);
  Doctor.findOne = ({ user }) => wrapQuery(
    user?.toString() === ids.doctorUser.toString() ? { _id: ids.doctorProfile, user: ids.doctorUser, department: 'Cardiology' } : null
  );
  Patient.findOne = ({ user }) => wrapQuery(
    user?.toString() === ids.patientUser.toString() ? { _id: ids.patientProfile, user: ids.patientUser, name: 'John Smith (Demo)' } : null
  );
});

describe('Role Verification for Login and /api/auth/me', () => {
  it('returns role=admin and profile=null for Admin login and /api/auth/me', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.demo@smarthospital.demo', password: 'DemoAdmin123!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.data.user.role, 'admin');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.data.user.role, 'admin');
    assert.equal(meData.data.profile, null);
  });

  it('returns role=doctor and Doctor profile for Doctor login and /api/auth/me', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'sarah.demo@smarthospital.demo', password: 'DemoDoctor123!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.data.user.role, 'doctor');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.data.user.role, 'doctor');
    assert.equal(meData.data.profile._id, ids.doctorProfile.toString());
  });

  it('returns role=patient and Patient profile for Patient login and /api/auth/me', async () => {
    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'john.demo@patient.demo', password: 'DemoPatient123!' }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.data.user.role, 'patient');

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${loginData.data.token}` },
    });
    assert.equal(meRes.status, 200);
    const meData = await meRes.json();
    assert.equal(meData.data.user.role, 'patient');
    assert.equal(meData.data.profile._id, ids.patientProfile.toString());
  });
});
