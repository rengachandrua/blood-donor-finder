const mongoose = require('mongoose');
const { BLOOD_GROUPS, DONOR_STATUSES } = require('../config/constants');

const donorSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    name: { type: String, required: true, trim: true },
    bloodGroup: { type: String, required: true, enum: BLOOD_GROUPS },
    phone: { type: String, required: true, trim: true },
    address: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    availability: { type: Boolean, default: true },
    lastDonatedDate: { type: Date, default: null },
    status: { type: String, enum: DONOR_STATUSES, default: 'pending' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Donor', donorSchema);
