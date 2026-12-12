const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
const testMongoUri = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/blood-donor-finder-test';
if (!/test/i.test(testMongoUri)) {
  throw new Error(`Refusing to run destructive tests against non-test database: ${testMongoUri}`);
}
process.env.MONGO_URI = testMongoUri;
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';

const app = require('../app');
const User = require('../models/User');
const Donor = require('../models/Donor');
const BloodRequest = require('../models/BloodRequest');
const Feedback = require('../models/Feedback');

let server;
let baseUrl;

const request = async (path, { method = 'GET', body, rawBody, headers: extraHeaders = {}, token } = {}) => {
  const headers = { 'Content-Type': 'application/json', ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const clearAllCollections = () =>
  Promise.all([
    User.deleteMany({}),
    Donor.deleteMany({}),
    BloodRequest.deleteMany({}),
    Feedback.deleteMany({}),
  ]);

describe('Blood Donor Finder API Integration Suite', () => {
  let adminToken;
  let donorUserId;
  let donorToken;
  let donorProfileId;
  let requesterToken;
  let thirdPartyToken;
  let requestId;

  before(async () => {
    await mongoose.connect(process.env.MONGO_URI);
    await clearAllCollections();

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
    await clearAllCollections();
    await mongoose.connection.close();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('returns 200 on health check and 404 JSON on unknown routes', async () => {
    const health = await request('/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.status, 'ok');

    const notFound = await request('/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.data.message, 'Route not found.');
  });

  it('handles malformed JSON payloads with 400 and no stack traces', async () => {
    const res = await request('/auth/login', {
      method: 'POST',
      rawBody: '{"email": "broken"',
    });
    assert.equal(res.status, 400);
    assert.equal(res.data.message, 'Invalid JSON payload.');
    assert.equal(res.data.stack, undefined);
  });

  it('rejects missing, malformed, expired, wrong-secret, and invalid-header JWT tokens', async () => {
    const missing = await request('/request/my');
    assert.equal(missing.status, 401);

    const wrongScheme = await request('/request/my', {
      headers: { Authorization: 'Basic abc123' },
    });
    assert.equal(wrongScheme.status, 401);

    const emptyBearer = await request('/request/my', {
      headers: { Authorization: 'Bearer   ' },
    });
    assert.equal(emptyBearer.status, 401);

    const malformed = await request('/request/my', { token: 'not.a.jwt' });
    assert.equal(malformed.status, 401);

    const wrongSecret = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'user' },
      'wrong-secret',
      { expiresIn: '1h' }
    );
    const wrongSigRes = await request('/request/my', { token: wrongSecret });
    assert.equal(wrongSigRes.status, 401);

    const expiredToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'user' },
      process.env.JWT_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request('/request/my', { token: expiredToken });
    assert.equal(expiredRes.status, 401);
  });

  it('validates registration inputs, rejects non-strings, whitespace, and >72-byte passwords', async () => {
    const nonString = await request('/auth/register', {
      method: 'POST',
      body: { name: 12345, email: 'a@test.local', password: 'password123', phone: '9000000000', bloodGroup: 'A+', city: 'Chennai' },
    });
    assert.equal(nonString.status, 400);

    const whitespaceOnly = await request('/auth/register', {
      method: 'POST',
      body: { name: '   ', email: 'a@test.local', password: 'password123', phone: '9000000000', bloodGroup: 'A+', city: 'Chennai' },
    });
    assert.equal(whitespaceOnly.status, 400);

    // 25 four-byte emojis = 100 UTF-8 bytes (> 72 bytes)
    const multibyteLongPassword = '🩸'.repeat(25);
    const tooLongRes = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Long Pass User',
        email: 'long@test.local',
        password: multibyteLongPassword,
        phone: '9000000000',
        bloodGroup: 'A+',
        city: 'Chennai',
      },
    });
    assert.equal(tooLongRes.status, 400);
  });

  it('registers users with hashed passwords, blocks role escalation, and prevents duplicates', async () => {
    const donorReg = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Arun Kumar',
        email: 'ARUN@test.local',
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

    const thirdPartyReg = await request('/auth/register', {
      method: 'POST',
      body: {
        name: 'Kiran V',
        email: 'kiran@test.local',
        password: 'password123',
        phone: '9876511111',
        bloodGroup: 'B+',
        city: 'Madurai',
      },
    });
    assert.equal(thirdPartyReg.status, 201);
  });

  it('authenticates valid logins and rejects invalid or non-string credentials', async () => {
    const nonStringLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: { $gt: '' }, password: 'password123' },
    });
    assert.equal(nonStringLogin.status, 400);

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
    donorToken = donorLogin.data.token;
    donorUserId = donorLogin.data.user.id;

    const reqLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'priya@test.local', password: 'password123' },
    });
    assert.equal(reqLogin.status, 200);
    requesterToken = reqLogin.data.token;

    const thirdLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'kiran@test.local', password: 'password123' },
    });
    assert.equal(thirdLogin.status, 200);
    thirdPartyToken = thirdLogin.data.token;

    const adminLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'admin@test.local', password: 'adminpass123' },
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.data.token;
  });

  it('rejects deleted-user tokens and stale admin role claims using live DB lookups', async () => {
    const tempHash = await bcrypt.hash('temp1234', 10);
    const tempAdmin = await User.create({
      name: 'Temp Admin',
      email: 'tempadmin@test.local',
      password: tempHash,
      phone: '9000000099',
      bloodGroup: 'O+',
      city: 'Chennai',
      role: 'admin',
    });

    const tempLogin = await request('/auth/login', {
      method: 'POST',
      body: { email: 'tempadmin@test.local', password: 'temp1234' },
    });
    assert.equal(tempLogin.status, 200);
    const staleAdminToken = tempLogin.data.token;

    // Demote user in DB -> stale admin JWT must now receive 403
    await User.findByIdAndUpdate(tempAdmin._id, { role: 'user' });
    const demotedRes = await request('/donor/all', { token: staleAdminToken });
    assert.equal(demotedRes.status, 403);

    // Delete user in DB -> token must now receive 401
    await User.findByIdAndDelete(tempAdmin._id);
    const deletedRes = await request('/request/my', { token: staleAdminToken });
    assert.equal(deletedRes.status, 401);
  });

  it('protects admin routes and enforces password validation on admin reset', async () => {
    const userOnAdmin = await request('/donor/all', { token: donorToken });
    assert.equal(userOnAdmin.status, 403);

    const userList = await request('/user/all', { token: adminToken });
    assert.equal(userList.status, 200);
    assert.equal(userList.data[0].password, undefined);

    const longReset = await request(`/user/reset-password/${donorUserId}`, {
      method: 'PUT',
      token: adminToken,
      body: { newPassword: 'a'.repeat(73) },
    });
    assert.equal(longReset.status, 400);
  });

  it('validates donor registration, future/invalid dates, and privacy-preserving search', async () => {
    const futureDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const futureRes = await request('/donor/add', {
      method: 'POST',
      token: donorToken,
      body: {
        name: 'Arun Kumar',
        bloodGroup: 'O+',
        phone: '9876543210',
        address: '12 Anna Salai',
        city: 'Chennai',
        lastDonatedDate: futureDate,
      },
    });
    assert.equal(futureRes.status, 400);

    const invalidDateRes = await request('/donor/add', {
      method: 'POST',
      token: donorToken,
      body: {
        name: 'Arun Kumar',
        bloodGroup: 'O+',
        phone: '9876543210',
        address: '12 Anna Salai',
        city: 'Chennai',
        lastDonatedDate: 'not-a-date',
      },
    });
    assert.equal(invalidDateRes.status, 400);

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

    // Pending donor should not appear in search or accept requests
    const pendingSearch = await request('/donor/search?bloodGroup=O%2B&city=Chennai');
    assert.equal(pendingSearch.status, 200);
    assert.equal(pendingSearch.data.length, 0);

    const reqToPending = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(reqToPending.status, 404);

    // Approve donor
    const approveRes = await request(`/donor/approve/${donorProfileId}`, {
      method: 'PUT',
      token: adminToken,
    });
    assert.equal(approveRes.status, 200);

    const searchRes = await request('/donor/search?bloodGroup=O%2B&city=Chennai');
    assert.equal(searchRes.status, 200);
    assert.equal(searchRes.data.length, 1);
    assert.equal(searchRes.data[0].isEligible, true);
    assert.equal(searchRes.data[0].phone, undefined);
    assert.equal(searchRes.data[0].address, undefined);
  });

  it('rejects requests to rejected, unavailable, inactive donors, or mismatched blood groups', async () => {
    // Mismatched blood group
    const mismatch = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'AB-', recipientId: donorUserId },
    });
    assert.equal(mismatch.status, 400);

    // Invalid requestType, urgency, quantity
    const badType = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId, requestType: 'InvalidType' },
    });
    assert.equal(badType.status, 400);

    const badUrgency = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId, urgency: 'extreme' },
    });
    assert.equal(badUrgency.status, 400);

    const badQty = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId, quantity: 0 },
    });
    assert.equal(badQty.status, 400);

    // Unavailable donor
    await Donor.findByIdAndUpdate(donorProfileId, { availability: false });
    const unavailRes = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(unavailRes.status, 400);

    // Inactive donor
    await Donor.findByIdAndUpdate(donorProfileId, { availability: true, isActive: false });
    const inactiveRes = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(inactiveRes.status, 400);

    // Rejected donor
    await Donor.findByIdAndUpdate(donorProfileId, { isActive: true, status: 'rejected' });
    const rejectedRes = await request('/request/create', {
      method: 'POST',
      token: requesterToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(rejectedRes.status, 404);

    // Restore approved & active
    await Donor.findByIdAndUpdate(donorProfileId, { status: 'approved', isActive: true, availability: true });
  });

  it('enforces request authorization and protects contact info before, after approval, and after rejection', async () => {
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

    // Contact info hidden on both requester and donor sides while Pending
    const pendingMy = await request('/request/my', { token: requesterToken });
    assert.equal(pendingMy.status, 200);
    assert.equal(pendingMy.data[0].recipientId.phone, undefined);
    assert.equal(pendingMy.data[0].recipientId.email, undefined);

    const pendingIncoming = await request('/request/incoming', { token: donorToken });
    assert.equal(pendingIncoming.status, 200);
    assert.equal(pendingIncoming.data[0].userId.phone, undefined);
    assert.equal(pendingIncoming.data[0].userId.email, undefined);

    // Unauthorized 3rd party cannot accept/reject
    const unauthRespond = await request(`/request/p2p-status/${requestId}`, {
      method: 'PUT',
      token: thirdPartyToken,
      body: { status: 'Approved' },
    });
    assert.equal(unauthRespond.status, 404);

    // Donor approves request
    const acceptRes = await request(`/request/p2p-status/${requestId}`, {
      method: 'PUT',
      token: donorToken,
      body: { status: 'Approved' },
    });
    assert.equal(acceptRes.status, 200);

    // Contact info revealed after approval
    const approvedMy = await request('/request/my', { token: requesterToken });
    assert.equal(approvedMy.status, 200);
    assert.equal(approvedMy.data[0].recipientId.phone, '9876543210');
    assert.equal(approvedMy.data[0].recipientId.email, 'arun@test.local');

    // Second request rejected by donor -> contact info remains hidden
    const secondReq = await request('/request/create', {
      method: 'POST',
      token: thirdPartyToken,
      body: { bloodGroup: 'O+', recipientId: donorUserId },
    });
    assert.equal(secondReq.status, 201);

    const rejectRes = await request(`/request/p2p-status/${secondReq.data.request._id}`, {
      method: 'PUT',
      token: donorToken,
      body: { status: 'Rejected' },
    });
    assert.equal(rejectRes.status, 200);

    const rejectedMy = await request('/request/my', { token: thirdPartyToken });
    assert.equal(rejectedMy.status, 200);
    assert.equal(rejectedMy.data[0].status, 'Rejected');
    assert.equal(rejectedMy.data[0].recipientId.phone, undefined);
    assert.equal(rejectedMy.data[0].recipientId.email, undefined);
  });

  it('prevents feedback author impersonation and validates feedback inputs', async () => {
    const badRating = await request('/feedback/submit', {
      method: 'POST',
      token: requesterToken,
      body: { message: 'Great app', rating: 6 },
    });
    assert.equal(badRating.status, 400);

    const impersonateAttempt = await request('/feedback/submit', {
      method: 'POST',
      token: requesterToken,
      body: { name: 'Fake Admin', message: 'Smooth experience.', rating: 5 },
    });
    assert.equal(impersonateAttempt.status, 201);
    assert.equal(impersonateAttempt.data.feedback.name, 'Priya S');
  });
});
