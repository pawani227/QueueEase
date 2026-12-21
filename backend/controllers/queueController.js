import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import MedicalCenter from '../models/MedicalCenter.js';
import Appointment from '../models/Appointment.js';

// Helper: Safely create user without double-hashing password
const createSafeUser = async ({ name, email, phone, password, role }) => {
  const newUser = new User({ name, email, phone, password, role });
  await newUser.save();

  if (!newUser.password.startsWith('$2')) {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    await User.updateOne({ _id: newUser._id }, { $set: { password: hashedPassword } });
  }
  return newUser;
};

// Helper: Auto-Shift / Compact Queue Numbers
const resequenceSessionQueue = async (centerId, doctorName, date, timeSlot) => {
  if (!centerId || !doctorName || !date || !timeSlot) return;

  await Appointment.updateMany(
    {
      center: centerId,
      doctorName,
      date,
      timeSlot,
      status: 'cancelled',
      queueNumber: { $ne: 0 },
    },
    { $set: { queueNumber: 0 } }
  );

  const activeAppointments = await Appointment.find({
    center: centerId,
    doctorName,
    date,
    timeSlot,
    status: { $ne: 'cancelled' },
  }).sort({ queueNumber: 1, createdAt: 1 });

  for (let i = 0; i < activeAppointments.length; i++) {
    const expectedNumber = i + 1;
    if (activeAppointments[i].queueNumber !== expectedNumber) {
      activeAppointments[i].queueNumber = expectedNumber;
      await activeAppointments[i].save();
    }
  }
};

// Auto-seed Default Admin & Service Provider Accounts
const seedDefaultAccounts = async () => {
  try {
    const adminExists = await User.findOne({ email: 'admin@queueease.com' });
    if (!adminExists) {
      await createSafeUser({
        name: 'System Admin',
        email: 'admin@queueease.com',
        phone: '0771000001',
        password: 'password123',
        role: 'admin',
      });
    }

    const providerExists = await User.findOne({ email: 'doctor@queueease.com' });
    if (!providerExists) {
      await createSafeUser({
        name: 'Dr. Sahan Wijesinghe',
        email: 'doctor@queueease.com',
        phone: '0771000002',
        password: 'password123',
        role: 'provider',
      });
    }
  } catch (err) {
    console.error('Seed user warning:', err.message);
  }
};

if (mongoose.connection.readyState === 1) {
  seedDefaultAccounts();
} else {
  mongoose.connection.once('connected', seedDefaultAccounts);
}

// Register User with Role
export const registerAccountWithRole = async (req, res) => {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Please fill in all required fields' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(400).json({ message: 'An account with this email already exists' });
    }

    const validRole = ['customer', 'provider', 'admin'].includes(role) ? role : 'customer';
    const user = await createSafeUser({
      name,
      email: email.toLowerCase(),
      phone,
      password,
      role: validRole,
    });

    const token = jwt.sign(
      { id: user._id, _id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    res.status(201).json({
      message: `${validRole.toUpperCase()} account created successfully!`,
      token,
      user: {
        _id: user._id,
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Registration failed', error: error.message });
  }
};

// --- USER PROFILE CONTROLLERS (All Roles: Customer, Provider, Admin) ---

// 1. Get Logged-in User Profile
export const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password');
    if (!user) return res.status(404).json({ message: 'User profile not found' });
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error loading profile', error: error.message });
  }
};

// 2. Update Logged-in User's Name & Phone Number
export const updateMyProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ message: 'Full Name and Phone Number are required' });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { name: name.trim(), phone: phone.trim() },
      { new: true, runValidators: true }
    ).select('-password');

    if (!updatedUser) return res.status(404).json({ message: 'User not found' });

    res.json({
      message: 'Profile details updated successfully!',
      user: {
        _id: updatedUser._id,
        id: updatedUser._id,
        name: updatedUser.name,
        email: updatedUser.email,
        phone: updatedUser.phone,
        role: updatedUser.role,
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
};

// 3. Change Logged-in User's Password
export const changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Please enter both current and new passwords' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect!' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(newPassword, salt);

    await User.updateOne({ _id: user._id }, { $set: { password: hashedPassword } });

    res.json({ message: 'Password changed successfully!' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to change password', error: error.message });
  }
};

// Admin: Get all Staff & Admins
export const getStaffUsers = async (req, res) => {
  try {
    const staff = await User.find({ role: { $in: ['provider', 'admin'] } })
      .select('-password')
      .sort({ createdAt: -1 });
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load staff accounts' });
  }
};

// Admin: Delete Staff Account
export const deleteStaffUser = async (req, res) => {
  try {
    if (String(req.user._id) === String(req.params.id)) {
      return res.status(400).json({ message: 'You cannot delete your own active Admin account!' });
    }
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Staff account deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Failed to delete staff account', error: error.message });
  }
};

// Seed Sample Medical Centers
const seedInitialCenters = async () => {
  const count = await MedicalCenter.countDocuments();
  if (count === 0) {
    await MedicalCenter.insertMany([
      {
        name: 'Asiri Medical Center',
        city: 'Colombo',
        address: 'No. 181, Kirula Road, Colombo 05',
        phone: '011-4665500',
        doctors: [
          {
            doctorName: 'Dr. Kasun Perera',
            specialty: 'OPD / General Physician',
            availableSlots: ['09:00 AM', '10:00 AM', '11:00 AM', '04:00 PM'],
          },
          {
            doctorName: 'Dr. Nimali Silva',
            specialty: 'Cardiology Specialist',
            availableSlots: ['09:30 AM', '11:30 AM', '03:00 PM'],
          },
          {
            doctorName: 'Medical Lab Service',
            specialty: 'Blood & Urine Testing',
            availableSlots: ['08:00 AM', '09:00 AM', '10:00 AM'],
          },
        ],
      },
      {
        name: 'Suwasewana Medicare',
        city: 'Kandy',
        address: 'No. 532, Peradeniya Road, Kandy',
        phone: '081-2222404',
        doctors: [
          {
            doctorName: 'Dr. Ruwan Bandara',
            specialty: 'Dental Clinic / Surgeon',
            availableSlots: ['09:00 AM', '10:30 AM', '02:00 PM'],
          },
          {
            doctorName: 'Dr. Chamari Jayasinghe',
            specialty: 'Child Specialist (Pediatrician)',
            availableSlots: ['10:00 AM', '01:00 PM', '04:30 PM'],
          },
        ],
      },
      {
        name: 'Sethma Channeling Center',
        city: 'Gampaha',
        address: 'No. 45, Colombo Road, Gampaha',
        phone: '033-2225555',
        doctors: [
          {
            doctorName: 'Dr. Sahan Wijesinghe',
            specialty: 'ENT Specialist',
            availableSlots: ['08:30 AM', '11:00 AM', '03:30 PM'],
          },
          {
            doctorName: 'OPD Quick Care',
            specialty: 'General Medical Consultation',
            availableSlots: ['09:00 AM', '12:00 PM', '05:00 PM'],
          },
        ],
      },
    ]);
  }
};

// Get all Medical Centers
export const getCenters = async (req, res) => {
  try {
    await seedInitialCenters();
    const { search } = req.query;

    let query = {};
    if (search) {
      query = {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { city: { $regex: search, $options: 'i' } },
          { 'doctors.doctorName': { $regex: search, $options: 'i' } },
          { 'doctors.specialty': { $regex: search, $options: 'i' } },
        ],
      };
    }

    const centers = await MedicalCenter.find(query).sort({ createdAt: -1 });
    res.json(centers);
  } catch (error) {
    res.status(500).json({ message: 'Failed to load medical centers', error: error.message });
  }
};

// Admin: Create Medical Center
export const createCenter = async (req, res) => {
  try {
    const { name, city, address, phone } = req.body;
    const center = await MedicalCenter.create({ name, city, address, phone, doctors: [] });
    res.status(201).json(center);
  } catch (error) {
    res.status(500).json({ message: 'Error creating center', error: error.message });
  }
};

// Admin: Update Medical Center
export const updateCenter = async (req, res) => {
  try {
    const { name, city, address, phone } = req.body;
    const updated = await MedicalCenter.findByIdAndUpdate(
      req.params.id,
      { name, city, address, phone },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'Medical Center not found' });
    res.json({ message: 'Medical Center updated successfully!', center: updated });
  } catch (error) {
    res.status(500).json({ message: 'Error updating center', error: error.message });
  }
};

// Admin: Delete Medical Center
export const deleteCenter = async (req, res) => {
  try {
    const deleted = await MedicalCenter.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Medical Center not found' });

    await Appointment.deleteMany({ center: req.params.id });
    res.json({ message: 'Medical Center deleted successfully!' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting center', error: error.message });
  }
};

// Admin: Add Doctor / Service
export const addDoctorToCenter = async (req, res) => {
  try {
    const { centerId } = req.params;
    const { doctorName, specialty, availableSlots } = req.body;

    const center = await MedicalCenter.findById(centerId);
    if (!center) return res.status(404).json({ message: 'Medical Center not found' });

    center.doctors.push({ doctorName, specialty, availableSlots });
    await center.save();

    res.json(center);
  } catch (error) {
    res.status(500).json({ message: 'Error adding doctor/service', error: error.message });
  }
};

// Admin: Update Doctor / Service
export const updateDoctorInCenter = async (req, res) => {
  try {
    const { centerId, doctorId } = req.params;
    const { doctorName, specialty, availableSlots } = req.body;

    const center = await MedicalCenter.findById(centerId);
    if (!center) return res.status(404).json({ message: 'Medical Center not found' });

    const docIndex = center.doctors.findIndex(
      (d, idx) => String(d._id) === doctorId || String(idx) === doctorId
    );
    if (docIndex === -1) return res.status(404).json({ message: 'Doctor / Service not found' });

    const oldDoctorName = center.doctors[docIndex].doctorName;

    center.doctors[docIndex].doctorName = doctorName;
    center.doctors[docIndex].specialty = specialty;
    center.doctors[docIndex].availableSlots = availableSlots;
    await center.save();

    if (oldDoctorName !== doctorName) {
      await Appointment.updateMany(
        { center: centerId, doctorName: oldDoctorName },
        { doctorName, specialty }
      );
    }

    res.json({ message: 'Doctor / Service updated successfully!', center });
  } catch (error) {
    res.status(500).json({ message: 'Error updating doctor/service', error: error.message });
  }
};

// Admin: Delete Doctor / Service
export const deleteDoctorFromCenter = async (req, res) => {
  try {
    const { centerId, doctorId } = req.params;

    const center = await MedicalCenter.findById(centerId);
    if (!center) return res.status(404).json({ message: 'Medical Center not found' });

    const docIndex = center.doctors.findIndex(
      (d, idx) => String(d._id) === doctorId || String(idx) === doctorId
    );
    if (docIndex === -1) return res.status(404).json({ message: 'Doctor / Service not found' });

    center.doctors.splice(docIndex, 1);
    await center.save();

    res.json({ message: 'Doctor / Service removed successfully!', center });
  } catch (error) {
    res.status(500).json({ message: 'Error removing doctor/service', error: error.message });
  }
};

// Customer: Book Appointment
export const bookAppointment = async (req, res) => {
  try {
    const { centerId, doctorName, specialty, date, timeSlot, notes } = req.body;

    if (!centerId || !doctorName || !date || !timeSlot) {
      return res.status(400).json({ message: 'Please select center, doctor, date and time' });
    }

    await resequenceSessionQueue(centerId, doctorName, date, timeSlot);

    const lastActiveAppt = await Appointment.findOne({
      center: centerId,
      doctorName,
      date,
      timeSlot,
      status: { $ne: 'cancelled' },
    }).sort({ queueNumber: -1 });

    const nextQueueNumber = lastActiveAppt ? lastActiveAppt.queueNumber + 1 : 1;

    const appointment = await Appointment.create({
      customer: req.user._id,
      center: centerId,
      doctorName,
      specialty,
      date,
      timeSlot,
      queueNumber: nextQueueNumber,
      notes,
    });

    const populated = await Appointment.findById(appointment._id).populate(
      'center',
      'name city address doctors'
    );
    res.status(201).json({
      message: `Appointment Booked for ${timeSlot}! Your Queue Number is #${String(
        nextQueueNumber
      ).padStart(2, '0')}`,
      appointment: populated,
    });
  } catch (error) {
    res.status(500).json({ message: 'Booking failed', error: error.message });
  }
};

// Customer: Get My Appointments & Live Queue
export const getMyAppointments = async (req, res) => {
  try {
    const initialAppts = await Appointment.find({ customer: req.user._id });

    const sessionSet = new Set();
    for (const a of initialAppts) {
      if (a.status !== 'cancelled' && a.center && a.doctorName && a.date && a.timeSlot) {
        const key = `${a.center}|${a.doctorName}|${a.date}|${a.timeSlot}`;
        if (!sessionSet.has(key)) {
          sessionSet.add(key);
          await resequenceSessionQueue(a.center, a.doctorName, a.date, a.timeSlot);
        }
      }
    }

    const appointments = await Appointment.find({ customer: req.user._id })
      .populate('center', 'name city address phone doctors')
      .sort({ createdAt: -1 });

    const enriched = await Promise.all(
      appointments.map(async (appt) => {
        const sameSessionFilter = {
          center: appt.center?._id,
          doctorName: appt.doctorName,
          date: appt.date,
          timeSlot: appt.timeSlot,
        };

        const inProgress = await Appointment.findOne({
          ...sameSessionFilter,
          status: 'in-progress',
        });

        const lastCompleted = await Appointment.findOne({
          ...sameSessionFilter,
          status: 'completed',
        }).sort({ queueNumber: -1 });

        const currentServingNumber = inProgress
          ? inProgress.queueNumber
          : lastCompleted
          ? lastCompleted.queueNumber
          : 0;

        let peopleAhead = 0;
        if (appt.status === 'waiting') {
          peopleAhead = await Appointment.countDocuments({
            ...sameSessionFilter,
            status: { $in: ['waiting', 'in-progress'] },
            queueNumber: { $lt: appt.queueNumber },
          });
        }

        return {
          ...appt.toObject(),
          currentServingNumber,
          peopleAhead,
          estimatedWaitMinutes: peopleAhead * 10,
        };
      })
    );

    res.json(enriched);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching queue status', error: error.message });
  }
};

// Customer: Fair Reschedule + Auto-Shift Old Queue
export const rescheduleMyAppointment = async (req, res) => {
  try {
    const { date, timeSlot, notes } = req.body;

    if (!date || !timeSlot) {
      return res.status(400).json({ message: 'Please select a valid date and time slot' });
    }

    const appt = await Appointment.findOne({
      _id: req.params.id,
      customer: req.user._id,
    });

    if (!appt) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    if (appt.status !== 'waiting') {
      return res.status(400).json({
        message: 'Only waiting appointments can be rescheduled',
      });
    }

    const oldDate = appt.date;
    const oldTimeSlot = appt.timeSlot;
    const isScheduleChanged = oldDate !== date || oldTimeSlot !== timeSlot;

    let updatedQueueNumber = appt.queueNumber;

    if (isScheduleChanged) {
      await resequenceSessionQueue(appt.center, appt.doctorName, date, timeSlot);

      const lastActiveInTarget = await Appointment.findOne({
        _id: { $ne: appt._id },
        center: appt.center,
        doctorName: appt.doctorName,
        date: date,
        timeSlot: timeSlot,
        status: { $ne: 'cancelled' },
      }).sort({ queueNumber: -1 });

      updatedQueueNumber = lastActiveInTarget ? lastActiveInTarget.queueNumber + 1 : 1;
    }

    appt.date = date;
    appt.timeSlot = timeSlot;
    appt.queueNumber = updatedQueueNumber;
    if (notes !== undefined) {
      appt.notes = notes;
    }

    await appt.save();

    if (isScheduleChanged) {
      await resequenceSessionQueue(appt.center, appt.doctorName, oldDate, oldTimeSlot);
    }

    res.json({
      message: isScheduleChanged
        ? `Rescheduled to ${date} at ${timeSlot}! New Queue Token assigned: #${String(
            updatedQueueNumber
          ).padStart(2, '0')}`
        : `Appointment notes updated! Your Token remains #${String(updatedQueueNumber).padStart(
            2,
            '0'
          )}`,
      appointment: appt,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error rescheduling appointment', error: error.message });
  }
};

// Customer: Cancel Appointment + Auto-Shift Queue
export const cancelMyAppointment = async (req, res) => {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, customer: req.user._id });
    if (!appt) return res.status(404).json({ message: 'Appointment not found' });

    if (appt.status !== 'waiting') {
      return res.status(400).json({ message: 'Only waiting appointments can be cancelled' });
    }

    appt.status = 'cancelled';
    appt.queueNumber = 0;
    await appt.save();

    await resequenceSessionQueue(appt.center, appt.doctorName, appt.date, appt.timeSlot);

    res.json({
      message: 'Appointment cancelled and queue tokens updated automatically!',
      appointment: appt,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error cancelling appointment', error: error.message });
  }
};

// Provider: View Queue
export const getProviderQueue = async (req, res) => {
  try {
    const { centerId, doctorName, date, timeSlot } = req.query;
    const filter = {};
    if (centerId) filter.center = centerId;
    if (doctorName) filter.doctorName = doctorName;
    if (date) filter.date = date;
    if (timeSlot) filter.timeSlot = timeSlot;

    const initialList = await Appointment.find(filter);
    const sessionSet = new Set();
    for (const a of initialList) {
      if (a.center && a.doctorName && a.date && a.timeSlot) {
        const key = `${a.center}|${a.doctorName}|${a.date}|${a.timeSlot}`;
        if (!sessionSet.has(key)) {
          sessionSet.add(key);
          await resequenceSessionQueue(a.center, a.doctorName, a.date, a.timeSlot);
        }
      }
    }

    const queue = await Appointment.find(filter)
      .populate('customer', 'name email phone')
      .populate('center', 'name city')
      .sort({ date: 1, timeSlot: 1, queueNumber: 1 });

    res.json(queue);
  } catch (error) {
    res.status(500).json({ message: 'Error loading provider queue', error: error.message });
  }
};

// Provider: Call Next Patient
export const callNextPatient = async (req, res) => {
  try {
    const { centerId, doctorName, date, timeSlot } = req.body;

    if (!centerId || !doctorName || !date) {
      return res.status(400).json({ message: 'Select Medical Center, Doctor and Date first!' });
    }

    const sessionFilter = {
      center: centerId,
      doctorName,
      date,
      ...(timeSlot ? { timeSlot } : {}),
    };

    await Appointment.updateMany(
      { ...sessionFilter, status: 'in-progress' },
      { status: 'completed' }
    );

    const nextPatient = await Appointment.findOneAndUpdate(
      { ...sessionFilter, status: 'waiting' },
      { status: 'in-progress' },
      { new: true, sort: { timeSlot: 1, queueNumber: 1 } }
    ).populate('customer', 'name phone');

    if (!nextPatient) {
      return res.json({ message: 'No more waiting patients in this queue!', nextPatient: null });
    }

    res.json({
      message: `Now Serving Token #${String(nextPatient.queueNumber).padStart(2, '0')} [${
        nextPatient.timeSlot
      }] — ${nextPatient.customer?.name}`,
      nextPatient,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error calling next patient', error: error.message });
  }
};

// Provider: Update Appointment Status
export const updateAppointmentStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const appt = await Appointment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    if (appt && status === 'cancelled') {
      await resequenceSessionQueue(appt.center, appt.doctorName, appt.date, appt.timeSlot);
    }
    res.json(appt);
  } catch (error) {
    res.status(500).json({ message: 'Error updating status', error: error.message });
  }
};