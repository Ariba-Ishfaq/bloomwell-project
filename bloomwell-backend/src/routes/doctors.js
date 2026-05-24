const express = require('express');
const router = express.Router();
const { getDoctors, getDoctor, getDoctorSlots, createDoctorProfile, updateDoctorProfile, getMyProfile } = require('../controllers/doctorController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', getDoctors);
router.get('/my-profile', protect, authorize('doctor'), getMyProfile);
router.get('/:id', getDoctor);
router.get('/:id/slots', getDoctorSlots);
router.post('/', protect, authorize('doctor', 'admin'), createDoctorProfile);
router.put('/:id', protect, authorize('doctor', 'admin'), updateDoctorProfile);

module.exports = router;