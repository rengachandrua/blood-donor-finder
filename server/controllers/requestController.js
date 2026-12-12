const mongoose = require('mongoose');
const BloodRequest = require('../models/BloodRequest');
const Donor = require('../models/Donor');
const { BLOOD_GROUPS, REQUEST_TYPES, REQUEST_STATUSES, URGENCIES } = require('../config/constants');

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
    const {
      bloodGroup,
      requestType = 'Receive',
      urgency = 'high',
      quantity = 1,
      recipientId,
    } = req.body;

    if (typeof recipientId !== 'string' || !mongoose.Types.ObjectId.isValid(recipientId)) {
      return res.status(400).json({ message: 'A valid recipient donor ID is required.' });
    }

    if (String(recipientId) === String(req.user.id)) {
      return res.status(400).json({ message: 'You cannot send a blood request to yourself.' });
    }

    if (typeof bloodGroup !== 'string' || !BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ message: 'A valid blood group is required.' });
    }

    if (typeof requestType !== 'string' || !REQUEST_TYPES.includes(requestType)) {
      return res.status(400).json({ message: 'Invalid request type.' });
    }

    if (typeof urgency !== 'string' || !URGENCIES.includes(urgency)) {
      return res.status(400).json({ message: 'Invalid urgency level.' });
    }

    const numericQuantity = Number(quantity);
    if (!Number.isInteger(numericQuantity) || numericQuantity < 1 || numericQuantity > 10) {
      return res.status(400).json({ message: 'Quantity must be an integer between 1 and 10.' });
    }

    const donor = await Donor.findOne({ userId: recipientId });
    if (!donor || donor.status !== 'approved') {
      return res.status(404).json({ message: 'Verified donor not found.' });
    }

    if (!donor.isActive || !donor.availability) {
      return res.status(400).json({ message: 'This donor is currently unavailable.' });
    }

    if (bloodGroup !== donor.bloodGroup) {
      return res.status(400).json({ message: 'Requested blood group does not match the selected donor.' });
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
      quantity: numericQuantity,
    });
    await newRequest.save();

    return res.status(201).json({ message: 'Request submitted successfully.', request: newRequest });
  } catch (error) {
    console.error('Create request error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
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
    console.error('Get user requests error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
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
    console.error('Get all requests error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.updateRequestStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID.' });
    }

    if (typeof status !== 'string' || !REQUEST_STATUSES.includes(status)) {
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
    console.error('Update request status error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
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
    console.error('Get incoming requests error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.respondToP2PRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid request ID.' });
    }

    if (typeof status !== 'string' || !['Approved', 'Rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Approved or Rejected.' });
    }

    const request = await BloodRequest.findOne({ _id: id, recipientId: req.user.id });
    if (!request) {
      return res.status(404).json({ message: 'Request not found or not directed to your account.' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({ message: 'This request has already been processed.' });
    }

    request.status = status;
    await request.save();

    return res.status(200).json({ message: `Request ${status.toLowerCase()} successfully.`, request });
  } catch (error) {
    console.error('Respond to request error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};
