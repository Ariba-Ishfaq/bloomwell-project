const express = require('express');
const router = express.Router();
const { bookAppointment, getMyAppointments, getDoctorSchedule, getAppointment, cancelAppointment, confirmAppointment, completeAppointment, getStats } = require('../controllers/appointmentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);
router.get('/stats', authorize('admin'), getStats);
router.get('/my', getMyAppointments);
router.get('/doctor-schedule', authorize('doctor'), getDoctorSchedule);
router.post('/', bookAppointment);
router.get('/:id', getAppointment);
router.put('/:id/cancel', cancelAppointment);
router.put('/:id/confirm', authorize('doctor', 'admin'), confirmAppointment);
router.put('/:id/complete', authorize('doctor', 'admin'), completeAppointment);

module.exports = router;