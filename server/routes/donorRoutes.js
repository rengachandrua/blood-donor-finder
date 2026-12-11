const express = require('express');
const router = express.Router();
const {
  addDonor,
  searchDonors,
  approveDonor,
  rejectDonor,
  deleteDonor,
  updateDonorProfile,
  getStats,
  getMyProfile,
  getAllDonors,
} = require('../controllers/donorController');
const { auth, adminAuth } = require('../middleware/auth');

router.post('/add', auth, addDonor);
router.get('/search', searchDonors);
router.get('/all', adminAuth, getAllDonors);
router.get('/me', auth, getMyProfile);
router.put('/approve/:id', adminAuth, approveDonor);
router.put('/reject/:id', adminAuth, rejectDonor);
router.delete('/delete/:id', adminAuth, deleteDonor);
router.put('/update-profile', auth, updateDonorProfile);
router.get('/stats', adminAuth, getStats);

module.exports = router;
