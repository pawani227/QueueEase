import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import queueRoutes from './routes/queueRoutes.js';

dotenv.config();
connectDB();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
// මෙතනට appointmentRoutes, queueRoutes දාන්න
app.use('/api/queue', queueRoutes);

app.listen(5000, () => console.log('Server running on port 5000'));