const mongoose = require('mongoose');
const { BLOOD_GROUPS, USER_ROLES } = require('../config/constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    phone: { type: String, required: true, trim: true },
    bloodGroup: { type: String, required: true, enum: BLOOD_GROUPS },
    city: { type: String, required: true, trim: true },
    role: { type: String, enum: USER_ROLES, default: 'user' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
