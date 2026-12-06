import User from '../models/User.js';
import generateToken from '../utils/generateToken.js';

// @route POST /api/auth/register
// @desc Register a new user (Public - Customer විතරයි)
export const registerUser = async (req, res) => {
  const { name, email, password, phone } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Please fill all fields' });
  }

  const userExists = await User.findOne({ email });
  if (userExists) return res.status(400).json({ message: 'User already exists' });

  const user = await User.create({
    name, email, password, phone,
    role: 'customer' // Security එකට Public Register එකෙන් Customer විතරයි දෙන්නේ
  });

  if (user) {
    res.status(201).json({
      _id: user._id, name: user.name, email: user.email,
      role: user.role, token: generateToken(user._id)
    });
  }
};

// @route POST /api/auth/login
export const loginUser = async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email });

  if (user && (await user.matchPassword(password))) {
    if (!user.isActive) return res.status(401).json({ message: 'Account is deactivated' });
    
    res.json({
      _id: user._id, name: user.name, email: user.email,
      role: user.role, token: generateToken(user._id)
    });
  } else {
    res.status(401).json({ message: 'Invalid email or password' });
  }
};

// @route GET /api/auth/profile
export const getUserProfile = async (req, res) => {
  res.json(req.user);
};