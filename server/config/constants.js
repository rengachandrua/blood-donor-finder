const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const USER_ROLES = ['user', 'admin'];
const DONOR_STATUSES = ['pending', 'approved', 'rejected'];
const REQUEST_TYPES = ['Donate', 'Receive'];
const REQUEST_STATUSES = ['Pending', 'Approved', 'Rejected'];
const URGENCIES = ['high', 'medium', 'low'];

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;
const MAX_BCRYPT_BYTES = 72;

module.exports = {
  BLOOD_GROUPS,
  USER_ROLES,
  DONOR_STATUSES,
  REQUEST_TYPES,
  REQUEST_STATUSES,
  URGENCIES,
  EMAIL_REGEX,
  MIN_PASSWORD_LENGTH,
  MAX_BCRYPT_BYTES,
};
