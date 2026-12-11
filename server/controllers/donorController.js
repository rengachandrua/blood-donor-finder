const mongoose = require('mongoose');
const Donor = require('../models/Donor');
const User = require('../models/User');
const BloodRequest = require('../models/BloodRequest');

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

exports.addDonor = async (req, res) => {
  try {
    const existingDonor = await Donor.findOne({ userId: req.user.id });
    if (existingDonor) {
      return res.status(409).json({ message: 'You have already submitted a donor application.' });
    }

    const { name, bloodGroup, phone, address, city, availability, lastDonatedDate } = req.body;

    if (!name || !bloodGroup || !phone || !address || !city) {
      return res.status(400).json({ message: 'All required donor fields must be filled.' });
    }

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({ message: 'Invalid blood group.' });
    }

    if (lastDonatedDate && new Date(lastDonatedDate) > new Date()) {
      return res.status(400).json({ message: 'Last donation date cannot be in the future.' });
    }

    const newDonor = new Donor({
      userId: req.user.id,
      name: name.trim(),
      bloodGroup,
      phone: phone.trim(),
      address: address.trim(),
      city: city.trim(),
      availability: availability !== undefined ? Boolean(availability) : true,
      lastDonatedDate: lastDonatedDate || null,
    });

    await newDonor.save();
    return res.status(201).json({ message: 'Donor application submitted successfully.', donor: newDonor });
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.searchDonors = async (req, res) => {
  try {
    const { bloodGroup, city } = req.query;
    const query = { status: 'approved', isActive: true, availability: true };

    if (bloodGroup && bloodGroup !== 'All') {
      if (!BLOOD_GROUPS.includes(bloodGroup)) {
        return res.status(400).json({ message: 'Invalid blood group filter.' });
      }
      query.bloodGroup = bloodGroup;
    }

    if (city && city.trim()) {
      query.city = new RegExp(escapeRegex(city.trim()), 'i');
    }

    const donors = await Donor.find(query).sort({ createdAt: -1 });

    // Standard 3-month minimum interval between whole blood donations
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const safeDonors = donors.map((donor) => {
      const donorObj = donor.toObject();
      donorObj.isEligible = !(
        donor.lastDonatedDate && new Date(donor.lastDonatedDate) > threeMonthsAgo
      );

      // Hide private contact details in search results until a request is accepted
      delete donorObj.phone;
      delete donorObj.address;
      return donorObj;
    });

    return res.status(200).json(safeDonors);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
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
    return res.status(500).json({ message: 'Server error', error: error.message });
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
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.getAllDonors = async (req, res) => {
  try {
    const donors = await Donor.find({}).sort({ createdAt: -1 });
    return res.status(200).json(donors);
  } catch (error) {
    return res.status(500).json({ message: 'Server error', error: error.message });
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
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.updateDonorProfile = async (req, res) => {
  try {
    const { availability, lastDonatedDate } = req.body;
    const updates = {};

    if (availability !== undefined) {
      updates.availability = Boolean(availability);
    }
    if (lastDonatedDate !== undefined) {
      if (lastDonatedDate && new Date(lastDonatedDate) > new Date()) {
        return res.status(400).json({ message: 'Last donation date cannot be in the future.' });
      }
      updates.lastDonatedDate = lastDonatedDate || null;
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
    return res.status(500).json({ message: 'Server error', error: error.message });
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
    return res.status(500).json({ message: 'Server error', error: error.message });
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
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
};
