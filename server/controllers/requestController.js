const mongoose = require('mongoose');
const BloodRequest = require('../models/BloodRequest');
const Donor = require('../models/Donor');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

// Mask private contact fields unless the request has been approved
const sanitizeRequestContact = (requestDoc, field) => {
  const obj = requestDoc.toObject();
  if (obj.status !== 'Approved' && obj[field]) {
    delete obj[field].phone;
    delete obj[field].email;
  }
  return obj;
};

exports.createRequest = async (req, res) => {
  try {
    const { bloodGroup, requestType = 'Receive', urgency = 'high', quantity = 1, recipientId } = req.body;

    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: 'A valid recipient donor ID is required.' });
    }

    if (String(recipientId) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot send a blood request to yourself.' });
    }

    if (!bloodGroup || !BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ message: 'A valid blood group is required.' });
    }

    const approvedDonor = await Donor.findOne({ userId: recipientId, status: 'approved' });
    if (!approvedDonor) {
      return res.status(404).json({ message: 'Verified donor not found.' });
    }

    const existingPending = await BloodRequest.findOne({
      userId: req.user.id,
      recipientId,
      status: 'Pending',
    });
    if (existingPending) {
      return res.status(409).json({ message: 'You already have a pending request with this donor.' });
    }

    const newRequest = new BloodRequest({
      userId: req.user.id,
      recipientId,
      bloodGroup,
      requestType,
      urgency,
      quantity,
    });
    await newRequest.save();

    return res.status(201).json({ message: 'Request submitted successfully.', request: newRequest });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getUserRequests = async (req, res) => {
  try {
    const requests = await BloodRequest.find({ userId: req.user.id })
      .populate('recipientId', 'name email phone bloodGroup city')
      .sort({ createdAt: -1 });

    const sanitized = requests.map((r) => sanitizeRequestContact(r, 'recipientId'));
    return res.status(200).json(sanitized);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllRequests = async (req, res) => {
  try {
    const requests = await BloodRequest.find()
      .populate('userId', 'name email')
      .populate('recipientId', 'name email')
      .sort({ createdAt: -1 });
    return res.status(200).json(requests);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID.' });
    }

    if (!['Pending', 'Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status value.' });
    }

    const request = await BloodRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: 'Request not found.' });
    }

    request.status = status;
    await request.save();

    return res.status(200).json({ message: `Request ${status.toLowerCase()} successfully.`, request });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getIncomingRequests = async (req, res) => {
  try {
    const requests = await BloodRequest.find({ recipientId: req.user.id })
      .populate('userId', 'name email phone bloodGroup city')
      .sort({ createdAt: -1 });

    const sanitized = requests.map((r) => sanitizeRequestContact(r, 'userId'));
    return res.status(200).json(sanitized);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.respondToP2PRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID.' });
    }

    if (!['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
    }

    const request = await BloodRequest.findOne({ _id: id, recipientId: req.user.id });
    if (!request) {
      return res.status(404).json({ message: 'Request not found or not directed to your account.' });
    }

    request.status = status;
    await request.save();

    return res.status(200).json({ message: `Request ${status.toLowerCase()} successfully.`, request });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
