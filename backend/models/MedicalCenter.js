import mongoose from 'mongoose';

const doctorServiceSchema = new mongoose.Schema({
  doctorName: { type: String, required: true },
  specialty: { type: String, required: true }, // e.g., OPD, Dental, Cardiology, Lab Test
  availableSlots: [{ type: String }], // e.g., ["09:00 AM", "10:30 AM", "02:00 PM"]
});

const medicalCenterSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    phone: { type: String, required: true },
    doctors: [doctorServiceSchema],
  },
  { timestamps: true }
);

export default mongoose.model('MedicalCenter', medicalCenterSchema);