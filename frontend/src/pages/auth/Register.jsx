import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const Register = () => {
  const [formData, setFormData] = useState({ name:'', email:'', phone:'', password:'', confirmPassword:'' });
  const [error, setError] = useState('');
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      return setError('Passwords do not match');
    }
    try {
      await register(formData);
      navigate('/customer/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    }
  };

  return (
    <div>
      <h2>Create Customer Account</h2>
      {error && <p style={{color:'red'}}>{error}</p>}
      <form onSubmit={handleSubmit}>
        <input placeholder="Full Name" onChange={e=>setFormData({...formData, name:e.target.value})} required />
        <input type="email" placeholder="Email" onChange={e=>setFormData({...formData, email:e.target.value})} required />
        <input placeholder="Phone" onChange={e=>setFormData({...formData, phone:e.target.value})} />
        <input type="password" placeholder="Password" onChange={e=>setFormData({...formData, password:e.target.value})} required />
        <input type="password" placeholder="Confirm Password" onChange={e=>setFormData({...formData, confirmPassword:e.target.value})} required />
        <button type="submit">Register</button>
      </form>
      <p>Already have an account? <Link to="/login">Login</Link></p>
    </div>
  );
};
export default Register;