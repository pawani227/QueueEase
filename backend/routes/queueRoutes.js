import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {
  registerAccountWithRole,
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  getStaffUsers,
  deleteStaffUser,
  getCenters,
  createCenter,
  updateCenter,
  deleteCenter,
  addDoctorToCenter,
  updateDoctorInCenter,
  deleteDoctorFromCenter,
  bookAppointment,
  getMyAppointments,
  rescheduleMyAppointment,
  cancelMyAppointment,
  getProviderQueue,
  callNextPatient,
  updateAppointmentStatus,
} from '../controllers/queueController.js';

const router = express.Router();

const verifyUser = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Please login first' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.id || decoded._id || decoded.userId;

    req.user = await User.findById(userId).select('-password');
    if (!req.user) return res.status(401).json({ message: 'User not found' });
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token, please login again' });
  }
};

// User Profile Routes (Customer, Provider, Admin)
router.get('/profile', verifyUser, getMyProfile);
router.put('/profile', verifyUser, updateMyProfile);
router.put('/profile/password', verifyUser, changeMyPassword);

// Role-based Registration & Staff CRUD
router.post('/register-account', registerAccountWithRole);
router.get('/staff-users', verifyUser, getStaffUsers);
router.delete('/staff-users/:id', verifyUser, deleteStaffUser);

// Medical Centers CRUD
router.get('/centers', getCenters);
router.post('/centers', verifyUser, createCenter);
router.put('/centers/:id', verifyUser, updateCenter);
router.delete('/centers/:id', verifyUser, deleteCenter);

// Doctors / Services CRUD
router.post('/centers/:centerId/doctors', verifyUser, addDoctorToCenter);
router.put('/centers/:centerId/doctors/:doctorId', verifyUser, updateDoctorInCenter);
router.delete('/centers/:centerId/doctors/:doctorId', verifyUser, deleteDoctorFromCenter);

// Customer Appointments & Reschedule Routes
router.post('/appointments', verifyUser, bookAppointment);
router.get('/my-appointments', verifyUser, getMyAppointments);
router.put('/appointments/:id/reschedule', verifyUser, rescheduleMyAppointment);
router.patch('/appointments/:id/cancel', verifyUser, cancelMyAppointment);

// Provider Queue Control Routes
router.get('/provider-queue', verifyUser, getProviderQueue);
router.post('/call-next', verifyUser, callNextPatient);
router.patch('/appointments/:id/status', verifyUser, updateAppointmentStatus);

export default router; 