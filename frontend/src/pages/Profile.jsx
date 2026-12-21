import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:5000/api/queue';

const Profile = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: '',
    createdAt: '',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');

  const getHeaders = () => {
    let token = localStorage.getItem('token');
    if (!token) {
      const savedUser = JSON.parse(localStorage.getItem('user') || '{}');
      token = savedUser?.token || '';
    }
    return { Authorization: `Bearer ${token}` };
  };

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const res = await axios.get(`${API_URL}/profile`, { headers: getHeaders() });
        setProfileForm({
          name: res.data.name || '',
          email: res.data.email || '',
          phone: res.data.phone || '',
          role: res.data.role || user?.role || 'customer',
          createdAt: res.data.createdAt || '',
        });
      } catch (err) {
        setProfileErr('Failed to load profile information.');
      }
    };
    fetchProfile();
  }, []);

  // Navigate back to the respective dashboard based on user role
  const goBackToDashboard = () => {
    const activeRole = profileForm.role || user?.role || 'customer';
    if (activeRole === 'admin') navigate('/admin/dashboard');
    else if (activeRole === 'provider') navigate('/provider/dashboard');
    else navigate('/customer/dashboard');
  };

  // Update Name & Phone Number
  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');

    try {
      const res = await axios.put(
        `${API_URL}/profile`,
        {
          name: profileForm.name,
          phone: profileForm.phone,
        },
        { headers: getHeaders() }
      );

      // Sync updated user info with localStorage
      const existingStored = JSON.parse(localStorage.getItem('user') || '{}');
      const mergedUser = { ...existingStored, ...res.data.user };
      localStorage.setItem('user', JSON.stringify(mergedUser));

      setProfileMsg(res.data.message);
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Error updating profile');
    }
  };

  // Change Password
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPassMsg('');
    setPassErr('');

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      return setPassErr('New password and confirmation password do not match!');
    }

    try {
      const res = await axios.put(
        `${API_URL}/profile/password`,
        {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
        { headers: getHeaders() }
      );

      setPassMsg(res.data.message);
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      setPassErr(err.response?.data?.message || 'Error changing password');
    }
  };

  const handleLogout = () => {
    if (logout) logout();
    localStorage.clear();
    navigate('/login');
  };

  const getRoleLabel = (role) => {
    if (role === 'admin') return 'System Administrator';
    if (role === 'provider') return 'Service Provider (Doctor / Staff)';
    return 'Customer (Patient)';
  };

  return (
    <div className="dashboard-container">
      {/* Top Bar */}
      <header className="top-bar">
        <div>
          <h1>QueueEase — My Account Profile</h1>
          <span>
            {profileForm.name || user?.name} • {getRoleLabel(profileForm.role)}
          </span>
        </div>

        <div className="action-btns">
          <button
            type="button"
            className="btn-outline-sm"
            style={{ background: '#ffffff', color: '#00778b', fontWeight: 600 }}
            onClick={goBackToDashboard}
          >
            ⬅ Back to Dashboard
          </button>
          <button type="button" className="btn-danger-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-grid">
        {/* Left Card: Personal Information */}
        <div className="panel-card">
          <h3>👤 Personal Information</h3>

          {/* User Avatar & Role Summary */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '15px',
              padding: '15px',
              background: '#f0f9ff',
              borderRadius: '12px',
              marginBottom: '18px',
              border: '1px solid #bae6fd',
            }}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: '#00778b',
                color: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '22px',
                fontWeight: 'bold',
              }}
            >
              {(profileForm.name || 'U').charAt(0).toUpperCase()}
            </div>
            <div>
              <strong style={{ fontSize: '18px', display: 'block' }}>
                {profileForm.name || 'QueueEase User'}
              </strong>
              <span className="city-tag">{(profileForm.role || 'customer').toUpperCase()}</span>
              {profileForm.createdAt && (
                <div className="sub-text">
                  Joined: {new Date(profileForm.createdAt).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>

          {profileMsg && (
            <div className="alert-success" style={{ marginBottom: '14px' }}>
              ✅ {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="alert-error" style={{ marginBottom: '14px' }}>
              ⚠️ {profileErr}
            </div>
          )}

          <form onSubmit={handleUpdateProfile}>
            <div>
              <label className="field-label">Full Name:</label>
              <input
                type="text"
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                placeholder="Enter your full name"
                required
              />
            </div>

            <div>
              <label className="field-label">Phone Number:</label>
              <input
                type="tel"
                value={profileForm.phone}
                onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                placeholder="Enter your phone number"
                required
              />
            </div>

            <div>
              <label className="field-label">Email Address (Login ID — Read Only):</label>
              <input
                type="email"
                value={profileForm.email}
                disabled
                style={{ backgroundColor: '#e2e8f0', cursor: 'not-allowed', color: '#475569' }}
              />
            </div>

            <div>
              <label className="field-label">Account Role:</label>
              <input
                type="text"
                value={getRoleLabel(profileForm.role)}
                disabled
                style={{ backgroundColor: '#e2e8f0', cursor: 'not-allowed', color: '#475569' }}
              />
            </div>

            <button type="submit">💾 Save Profile Changes</button>
          </form>
        </div>

        {/* Right Card: Change Password */}
        <div className="panel-card">
          <h3>🔐 Security & Change Password</h3>
          <p className="sub-text" style={{ marginTop: '0', marginBottom: '16px' }}>
            Ensure your account uses a strong password (minimum 6 characters) to stay secure.
          </p>

          {passMsg && (
            <div className="alert-success" style={{ marginBottom: '14px' }}>
              ✅ {passMsg}
            </div>
          )}
          {passErr && (
            <div className="alert-error" style={{ marginBottom: '14px' }}>
              ⚠️ {passErr}
            </div>
          )}

          <form onSubmit={handleChangePassword}>
            <div>
              <label className="field-label">Current Password:</label>
              <input
                type="password"
                placeholder="Enter your current password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, currentPassword: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label className="field-label">New Password:</label>
              <input
                type="password"
                placeholder="Enter new password (Min 6 characters)"
                minLength="6"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, newPassword: e.target.value })
                }
                required
              />
            </div>

            <div>
              <label className="field-label">Confirm New Password:</label>
              <input
                type="password"
                placeholder="Re-enter your new password"
                minLength="6"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })
                }
                required
              />
            </div>

            <button type="submit" style={{ backgroundColor: '#0d9488' }}>
              🔑 Update Password
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;