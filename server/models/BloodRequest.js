const mongoose = require('mongoose');
const { BLOOD_GROUPS, REQUEST_TYPES, REQUEST_STATUSES, URGENCIES } = require('../config/constants');

const bloodRequestSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    bloodGroup: { type: String, required: true, enum: BLOOD_GROUPS },
    requestType: { type: String, enum: REQUEST_TYPES, default: 'Receive' },
    status: { type: String, enum: REQUEST_STATUSES, default: 'Pending' },
    urgency: { type: String, enum: URGENCIES, default: 'high' },
    quantity: { type: Number, default: 1, min: 1, max: 10 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('BloodRequest', bloodRequestSchema);
