import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const AdminDashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [centers, setCenters] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [centerForm, setCenterForm] = useState({ name: '', city: '', address: '', phone: '' });
  const [docForm, setDocForm] = useState({
    centerId: '',
    doctorName: '',
    specialty: '',
    slots: '09:00 AM, 10:30 AM, 02:00 PM',
  });
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    role: 'provider',
  });

  const [msg, setMsg] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  const loadData = async () => {
    try {
      const res = await axios.get(`${API_URL}/centers`);
      setCenters(res.data);
      if (res.data.length > 0 && !docForm.centerId) {
        setDocForm((prev) => ({ ...prev, centerId: res.data[0]._id }));
      }
      const staffRes = await axios.get(`${API_URL}/staff-users`, { headers: getHeaders() });
      setStaffList(staffRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateCenter = async (e) => {
    e.preventDefault();
    setErrMsg('');
    await axios.post(`${API_URL}/centers`, centerForm, { headers: getHeaders() });
    setCenterForm({ name: '', city: '', address: '', phone: '' });
    setMsg('New Medical Center added successfully!');
    loadData();
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setErrMsg('');
    const availableSlots = docForm.slots
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    await axios.post(
      `${API_URL}/centers/${docForm.centerId}/doctors`,
      {
        doctorName: docForm.doctorName,
        specialty: docForm.specialty,
        availableSlots,
      },
      { headers: getHeaders() }
    );
    setDocForm({ ...docForm, doctorName: '', specialty: '' });
    setMsg('Doctor / Medical Service added successfully!');
    loadData();
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setMsg('');
    try {
      await axios.post(`${API_URL}/register-account`, staffForm);
      setStaffForm({ name: '', email: '', phone: '', password: '', role: 'provider' });
      setMsg('New Staff / Provider login account created successfully!');
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to create staff account');
    }
  };

  const handleLogout = () => {
    if (logout) logout();
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div className="dashboard-container">
      <header className="top-bar">
        <div>
          <h1>QueueEase — System Admin Dashboard</h1>
          <span>Administrator: {user?.name || 'Admin'}</span>
        </div>
        <button className="btn-danger-sm" onClick={handleLogout}>
          Logout
        </button>
      </header>

      {msg && <div className="alert-success" style={{ marginBottom: '18px' }}>✅ {msg}</div>}
      {errMsg && <div className="alert-error" style={{ marginBottom: '18px' }}>⚠️ {errMsg}</div>}

      <div className="dashboard-grid">
        {/* Add Medical Center */}
        <div className="panel-card">
          <h3>🏥 Add New Medical Center</h3>
          <form onSubmit={handleCreateCenter} style={{ marginTop: '15px' }}>
            <input
              placeholder="Medical Center Name (e.g. Durdans Medical)"
              value={centerForm.name}
              onChange={(e) => setCenterForm({ ...centerForm, name: e.target.value })}
              required
            />
            <input
              placeholder="City (e.g. Negombo)"
              value={centerForm.city}
              onChange={(e) => setCenterForm({ ...centerForm, city: e.target.value })}
              required
            />
            <input
              placeholder="Full Address"
              value={centerForm.address}
              onChange={(e) => setCenterForm({ ...centerForm, address: e.target.value })}
              required
            />
            <input
              placeholder="Contact Number"
              value={centerForm.phone}
              onChange={(e) => setCenterForm({ ...centerForm, phone: e.target.value })}
              required
            />
            <button type="submit">Add Medical Center</button>
          </form>
        </div>

        {/* Add Doctor / Service */}
        <div className="panel-card">
          <h3>👨‍⚕️ Add Doctor or Medical Service</h3>
          <form onSubmit={handleAddDoctor} style={{ marginTop: '15px' }}>
            <select
              value={docForm.centerId}
              onChange={(e) => setDocForm({ ...docForm, centerId: e.target.value })}
              required
            >
              {centers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.city})
                </option>
              ))}
            </select>
            <input
              placeholder="Doctor or Service Name (e.g. Dr. Amal Perera)"
              value={docForm.doctorName}
              onChange={(e) => setDocForm({ ...docForm, doctorName: e.target.value })}
              required
            />
            <input
              placeholder="Specialty (e.g. Eye Surgeon / OPD)"
              value={docForm.specialty}
              onChange={(e) => setDocForm({ ...docForm, specialty: e.target.value })}
              required
            />
            <input
              placeholder="Time Slots comma separated (09:00 AM, 11:00 AM)"
              value={docForm.slots}
              onChange={(e) => setDocForm({ ...docForm, slots: e.target.value })}
              required
            />
            <button type="submit">Add Doctor / Service</button>
          </form>
        </div>
      </div>

      {/* Staff & Provider User Management */}
      <div className="dashboard-grid" style={{ marginTop: '22px' }}>
        <div className="panel-card">
          <h3>🔐 Create Service Provider / Admin Account</h3>
          <form onSubmit={handleCreateStaff} style={{ marginTop: '15px' }}>
            <input
              placeholder="Staff / Doctor Full Name"
              value={staffForm.name}
              onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
              required
            />
            <input
              type="email"
              placeholder="Staff Email Address"
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              required
            />
            <input
              placeholder="Phone Number"
              value={staffForm.phone}
              onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
              required
            />
            <select
              value={staffForm.role}
              onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
            >
              <option value="provider">Service Provider (Doctor / Staff)</option>
              <option value="admin">System Administrator</option>
            </select>
            <input
              type="password"
              placeholder="Temporary Password (Min 6 chars)"
              minLength="6"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              required
            />
            <button type="submit">Create Staff Account</button>
          </form>
        </div>

        <div className="panel-card">
          <h3>👥 Registered Staff & Admins ({staffList.length})</h3>
          <div className="center-list" style={{ marginTop: '12px' }}>
            {staffList.map((s) => (
              <div key={s._id} className="select-item">
                <strong>{s.name}</strong> — <span className="city-tag">{s.role.toUpperCase()}</span>
                <div className="sub-text">
                  ✉️ {s.email} | 📞 {s.phone}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Registered Medical Centers Overview */}
      <div className="panel-card" style={{ marginTop: '22px' }}>
        <h3>Registered Medical Centers ({centers.length})</h3>
        <div className="center-list" style={{ marginTop: '12px' }}>
          {centers.map((c) => (
            <div key={c._id} className="select-item">
              <strong>{c.name}</strong> ({c.city}) — 📞 {c.phone}
              <div className="sub-text">
                Doctors / Services:{' '}
                {c.doctors.map((d) => `${d.doctorName} (${d.specialty})`).join(' | ') ||
                  'None added yet'}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;