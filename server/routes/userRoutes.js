const express = require('express');
const router = express.Router();
const { getAllUsers, adminResetPassword } = require('../controllers/userController');
const { adminAuth } = require('../middleware/auth');

router.get('/all', adminAuth, getAllUsers);
router.put('/reset-password/:id', adminAuth, adminResetPassword);

module.exports = router;
