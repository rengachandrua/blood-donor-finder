const { MIN_PASSWORD_LENGTH, MAX_BCRYPT_BYTES } = require('../config/constants');

const isNonEmptyString = (value) => typeof value === 'string' && value.trim().length > 0;

const validatePassword = (password) => {
  if (typeof password !== 'string') {
    return 'Password must be a string.';
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  }
  if (Buffer.byteLength(password, 'utf8') > MAX_BCRYPT_BYTES) {
    return `Password must not exceed ${MAX_BCRYPT_BYTES} bytes.`;
  }
  return null;
};

const parseDonationDate = (value) => {
  if (value === null || value === undefined || value === '') {
    return { valid: true, date: null };
  }
  if (typeof value !== 'string' && !(value instanceof Date)) {
    return { valid: false, message: 'Invalid last donation date format.' };
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, message: 'Invalid last donation date.' };
  }
  if (parsed > new Date()) {
    return { valid: false, message: 'Last donation date cannot be in the future.' };
  }
  return { valid: true, date: parsed };
};

module.exports = {
  isNonEmptyString,
  validatePassword,
  parseDonationDate,
};
