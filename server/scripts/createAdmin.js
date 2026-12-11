require('dotenv').config();
const readline = require('readline');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../config/db');
const User = require('../models/User');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ask = (rl, question, defaultValue = '') =>
  new Promise((resolve) => {
    const prompt = defaultValue ? `${question} [${defaultValue}]: ` : `${question}: `;
    rl.question(prompt, (answer) => {
      const trimmed = answer.trim();
      resolve(trimmed || defaultValue);
    });
  });

const askHidden = (question) =>
  new Promise((resolve) => {
    if (!process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question(`${question}: `, (answer) => {
        rl.close();
        resolve(answer.trim());
      });
      return;
    }

    process.stdout.write(`${question}: `);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    let value = '';
    const onData = (char) => {
      if (char === '\r' || char === '\n' || char === '\u0004') {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener('data', onData);
        process.stdout.write('\n');
        resolve(value.trim());
      } else if (char === '\u0003') {
        process.exit(1);
      } else if (char === '\u007f' || char === '\b') {
        if (value.length > 0) value = value.slice(0, -1);
      } else {
        value += char;
      }
    };
    stdin.on('data', onData);
  });

const createAdmin = async () => {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    const name = process.env.ADMIN_NAME || (await ask(rl, 'Admin Name', 'System Admin'));
    const email = process.env.ADMIN_EMAIL || (await ask(rl, 'Admin Email'));
    const phone = process.env.ADMIN_PHONE || (await ask(rl, 'Phone Number', '0000000000'));
    const bloodGroup = process.env.ADMIN_BLOOD_GROUP || (await ask(rl, 'Blood Group', 'O+'));
    const city = process.env.ADMIN_CITY || (await ask(rl, 'City', 'Chennai'));
    rl.close();

    const password = process.env.ADMIN_PASSWORD || (await askHidden('Admin Password (min 6 chars)'));

    if (!name || !email || !password || !phone || !city) {
      console.error('Error: All fields are required.');
      process.exit(1);
    }

    if (!EMAIL_REGEX.test(email)) {
      console.error('Error: Please provide a valid email address.');
      process.exit(1);
    }

    if (password.length < 6) {
      console.error('Error: Password must be at least 6 characters.');
      process.exit(1);
    }

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      console.error(`Error: Blood group must be one of ${BLOOD_GROUPS.join(', ')}.`);
      process.exit(1);
    }

    await connectDB();

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      console.error(`An account with email "${normalizedEmail}" already exists (role: ${existing.role}).`);
      await mongoose.connection.close();
      process.exit(1);
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      phone: phone.trim(),
      bloodGroup,
      city: city.trim(),
      role: 'admin',
    });

    console.log(`Admin account created successfully for ${normalizedEmail}.`);
    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    rl.close();
    console.error('Failed to create admin:', error.message);
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    process.exit(1);
  }
};

createAdmin();
