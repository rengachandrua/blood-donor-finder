const mongoose = require('mongoose');
const Donor = require('../models/Donor');
const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');
const { BLOOD_GROUPS } = require('../config/constants');
const { isNonEmptyString, parseDonationDate } = require('../utils/validation');

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.addDonor = async (req, res) => {
  try {
    const existingDonor = await Donor.findOne({ userId: req.user.id });
    if (existingDonor) {
      return res.status(409).json({ message: 'You have already submitted a donor application.' });
    }

    const { name, bloodGroup, phone, address, city, availability, lastDonatedDate } = req.body;

    if (
      !isNonEmptyString(name) ||
      !isNonEmptyString(bloodGroup) ||
      !isNonEmptyString(phone) ||
      !isNonEmptyString(address) ||
      !isNonEmptyString(city)
    ) {
      return res.status(400).json({ message: 'All required donor fields must be filled.' });
    }

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ message: 'Invalid blood group.' });
    }

    const dateCheck = parseDonationDate(lastDonatedDate);
    if (!dateCheck.valid) {
      return res.status(400).json({ message: dateCheck.message });
    }

    const newDonor = new Donor({
      userId: req.user.id,
      name: name.trim(),
      bloodGroup,
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      availability: availability !== undefined ? Boolean(availability) : true,
      lastDonatedDate: dateCheck.date,
    });

    await newDonor.save();
    return res.status(201).json({ message: 'Donor application submitted successfully.', donor: newDonor });
  } catch (error) {
    console.error('Add donor error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.searchDonors = async (req, res) => {
  try {
    const { bloodGroup, city } = req.query;
    const query = { status: 'approved', isActive: true, availability: true };

    if (bloodGroup !== undefined && bloodGroup !== '' && bloodGroup !== 'All') {
      if (typeof bloodGroup !== 'string' || !BLOOD_GROUPS.includes(bloodGroup)) {
        return res.status(400).json({ message: 'Invalid blood group filter.' });
      }
      query.bloodGroup = bloodGroup;
    }

    if (typeof city === 'string' && city.trim()) {
      query.city = new RegExp(escapeRegex(city.trim()), 'i');
    }

    // Explicitly exclude private contact fields from database query
    const donors = await Donor.find(query)
      .select('userId name bloodGroup city availability lastDonatedDate status isActive createdAt')
      .sort({ createdAt: -1 });

    // Preliminary 3-month interval indicator based on user-reported dates (not medical clearance)
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const safeDonors = donors.map((donor) => {
      const donorObj = donor.toObject();
      donorObj.isEligible = !(
        donor.lastDonatedDate && new Date(donor.lastDonatedDate) > threeMonthsAgo
      );
      return donorObj;
    });

    return res.status(200).json(safeDonors);
  } catch (error) {
    console.error('Search donors error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.approveDonor = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    const donor = await Donor.findByIdAndUpdate(
      req.params.id,
      { status: 'approved' },
      { returnDocument: 'after' }
    );
    if (!donor) {
      return res.status(404).json({ message: 'Donor not found.' });
    }
    return res.status(200).json({ message: 'Donor approved.', donor });
  } catch (error) {
    console.error('Approve donor error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.rejectDonor = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    const donor = await Donor.findByIdAndUpdate(
      req.params.id,
      { status: 'rejected' },
      { returnDocument: 'after' }
    );
    if (!donor) {
      return res.status(404).json({ message: 'Donor not found.' });
    }
    return res.status(200).json({ message: 'Donor rejected.', donor });
  } catch (error) {
    console.error('Reject donor error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.getAllDonors = async (req, res) => {
  try {
    const donors = await Donor.find({}).sort({ createdAt: -1 });
    return res.status(200).json(donors);
  } catch (error) {
    console.error('Get all donors error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.deleteDonor = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid donor ID.' });
    }

    const donor = await Donor.findByIdAndDelete(req.params.id);
    if (!donor) {
      return res.status(404).json({ message: 'Donor not found.' });
    }
    return res.status(200).json({ message: 'Donor deleted successfully.' });
  } catch (error) {
    console.error('Delete donor error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.updateDonorProfile = async (req, res) => {
  try {
    const { availability, lastDonatedDate } = req.body;
    const updates = {};

    if (availability !== undefined) {
      if (typeof availability !== 'boolean') {
        return res.status(400).json({ message: 'Availability must be a boolean.' });
      }
      updates.availability = availability;
    }

    if (lastDonatedDate !== undefined) {
      const dateCheck = parseDonationDate(lastDonatedDate);
      if (!dateCheck.valid) {
        return res.status(400).json({ message: dateCheck.message });
      }
      updates.lastDonatedDate = dateCheck.date;
    }

    const donor = await Donor.findOneAndUpdate(
      { userId: req.user.id },
      updates,
      { returnDocument: 'after' }
    );
    if (!donor) {
      return res.status(404).json({ message: 'Donor profile not found.' });
    }
    return res.status(200).json({ message: 'Donor profile updated.', donor });
  } catch (error) {
    console.error('Update donor profile error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.getMyProfile = async (req, res) => {
  try {
    const donor = await Donor.findOne({ userId: req.user.id });
    if (!donor) {
      return res.status(404).json({ message: 'No donor profile found.' });
    }
    return res.status(200).json(donor);
  } catch (error) {
    console.error('Get my donor profile error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};

exports.getStats = async (req, res) => {
  try {
    const [totalUsers, totalDonors, totalRequests] = await Promise.all([
      User.countDocuments(),
      Donor.countDocuments({ status: 'approved' }),
      BloodRequest.countDocuments(),
    ]);

    return res.status(200).json({ totalUsers, totalDonors, totalRequests });
  } catch (error) {
    console.error('Get stats error:', error.message);
    return res.status(500).json({ message: 'Internal server error.' });
  }
};
