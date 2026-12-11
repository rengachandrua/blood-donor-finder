const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

process.env.MONGO_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/blood-donor-finder-test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const app = require('../app');
const User = require('../models/User');
const Donor = require('../models/Donor');
const BloodRequest = require('../models/BloodRequest');
const Feedback = require('../models/Feedback');

let server;
let baseUrl;

const request = async (path, { method = 'GET', body, token } = {}) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

describe('Blood Donor Finder API', () => {
  let adminToken;
  let donorToken;
  let donorUserId;
  let donorProfileId;
  let requesterToken;
  let requestId;

  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await Promise.all([
      User.deleteMany({}),
      Donor.deleteMany({}),
      BloodRequest.deleteMany({}),
      Feedback.deleteMany({}),
    ]);

    const hashedPassword = await bcrypt.hash('adminpass123', 10);
    await User.create({
      name: 'Test Admin',
      email: 'admin@test.local',
      password: hashedPassword,
      phone: '9000000001',
      bloodGroup: 'O+',
      city: 'Chennai',
      role: 'admin',
    });

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}/api`;
  });

  after(async () => {
    await Promise.all([
      User.deleteMany({}),
      Donor.deleteMany({}),
      BloodRequest.deleteMany({}),
      Feedback.deleteMany({}),
    ]);
    await mongoose.connection.close();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns 200 on health check', async () => {
    const res = await request('/health');
    assert.equal(res.status, 200);
    assert.equal(res.data.status, 'ok');
  });

  it('registers users with hashed passwords and blocks role escalation', async () => {
    const invalid = await request('/auth/register', {
      method: 'POST',
      body: { name: 'Bad', email: 'not-an-email', password: '123', phone: '999', bloodGroup: 'A+', city: 'Chennai' },
    });
    assert.equal(invalid.status, 400);

    const donorReg = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Arun Kumar',
        email: 'arun@test.local',
        password: 'password123',
        phone: '9876543210',
        bloodGroup: 'O+',
        city: 'Chennai',
        role: 'admin',
      },
    });
    assert.equal(donorReg.status, 201);

    const duplicate = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Arun Kumar',
        email: 'arun@test.local',
        password: 'password123',
        phone: '9876543210',
        bloodGroup: 'O+',
        city: 'Chennai',
      },
    });
    assert.equal(duplicate.status, 409);

    const savedUser = await User.findOne({ email: 'arun@test.local' });
    assert.equal(savedUser.role, 'user');
    assert.notEqual(savedUser.password, 'password123');

    const requesterReg = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Priya S',
        email: 'priya@test.local',
        password: 'password123',
        phone: '9876500000',
        bloodGroup: 'A+',
        city: 'Chennai',
      },
    });
    assert.equal(requesterReg.status, 201);
  });

  it('authenticates valid logins and rejects invalid credentials', async () => {
    const badLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'arun@test.local', password: 'wrongpassword' },
    });
    assert.equal(badLogin.status, 401);

    const donorLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'arun@test.local', password: 'password123' },
    });
    assert.equal(donorLogin.status, 200);
    assert.ok(donorLogin.data.token);
    donorToken = donorLogin.data.token;
    donorUserId = donorLogin.data.user.id;

    const reqLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'priya@test.local', password: 'password123' },
    });
    assert.equal(reqLogin.status, 200);
    requesterToken = reqLogin.data.token;

    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.local', password: 'adminpass123' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
  });

  it('blocks unauthenticated and non-admin access to protected routes', async () => {
    const noToken = await request('/request/my');
    assert.equal(noToken.status, 401);

    const userOnAdmin = await request('/donor/all', { token: donorToken });
    assert.equal(userOnAdmin.status, 403);

    const userList = await request('/user/all', { token: adminToken });
    assert.equal(userList.status, 200);
    assert.ok(Array.isArray(userList.data));
    assert.equal(userList.data[0].password, undefined);
  });

  it('handles donor application, admin approval, and privacy-preserving search', async () => {
    const addRes = await request('/donor/add', {
      method: 'POST',
      token: donorToken,
      body: {
        name: 'Arun Kumar',
        bloodGroup: 'O+',
        phone: '9876543210',
        address: '12 Anna Salai',
        city: 'Chennai',
      },
    });
    assert.equal(addRes.status, 201);
    donorProfileId = addRes.data.donor._id;

    const dupAdd = await request('/donor/add', {
      method: 'POST',
      token: donorToken,
      body: {
        name: 'Arun Kumar',
        bloodGroup: 'O+',
        phone: '9876543210',
        address: '12 Anna Salai',
        city: 'Chennai',
      },
    });
    assert.equal(dupAdd.status, 409);

    const invalidId = await request('/donor/approve/not-a-valid-id', {
      method: 'PUT',
      token: adminToken,
    });
    assert.equal(invalidId.status, 400);

    const approveRes = await request(`/donor/approve/${donorProfileId}`, {
      method: 'PUT',
      token: adminToken,
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.donor.status, 'approved');

    const searchRes = await request('/donor/search?bloodGroup=O%2B&city=Chennai');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.length, 1);
    assert.equal(searchRes.data[0].isEligible, true);
    assert.equal(searchRes.data[0].phone, undefined);
    assert.equal(searchRes.data[0].address, undefined);
  });

  it('protects contact info until donation request is accepted', async () => {
    const selfReq = await request('/request/create', {
      method: 'POST',
      token: donorToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(selfReq.status, 400);

    const createRes = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(createRes.status, 201);
    requestId = createRes.data.request._id;

    const dupReq = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(dupReq.status, 409);

    const pendingMy = await request('/request/my', { token: requesterToken });
    assert.equal(pendingMy.status, 200);
    assert.equal(pendingMy.data[0].status, 'Pending');
    assert.equal(pendingMy.data[0].recipientId.phone, undefined);
    assert.equal(pendingMy.data[0].recipientId.email, undefined);

    const acceptRes = await request(`/request/p2p-status/${requestId}`, {
      method: 'PUT',
      token: donorToken,
      body: { status: 'Approved' },
    });
    assert.equal(acceptRes.status, 200);

    const approvedMy = await request('/request/my', { token: requesterToken });
    assert.equal(approvedMy.status, 200);
    assert.equal(approvedMy.data[0].status, 'Approved');
    assert.equal(approvedMy.data[0].recipientId.phone, '9876543210');
    assert.equal(approvedMy.data[0].recipientId.email, 'arun@test.local');
  });
});
