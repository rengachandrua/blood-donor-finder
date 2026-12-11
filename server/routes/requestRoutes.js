const express = require('express');
const router = express.Router();
const { createRequest, getUserRequests, getAllRequests, updateRequestStatus, getIncomingRequests, respondToP2PRequest } = require('../controllers/requestController');
const { auth, adminAuth } = require('../middleware/auth');

router.post('/create', auth, createRequest);
router.get('/my', auth, getUserRequests);
router.get('/all', adminAuth, getAllRequests);
router.put('/status/:id', adminAuth, updateRequestStatus);

// Directed P2P donor routes
router.get('/incoming', auth, getIncomingRequests);
router.put('/p2p-status/:id', auth, respondToP2PRequest);

module.exports = router;
