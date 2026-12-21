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

  // Create Forms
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

  // Inline Edit States for Medical Center
  const [editingCenterId, setEditingCenterId] = useState(null);
  const [editCenterData, setEditCenterData] = useState({
    name: '',
    city: '',
    address: '',
    phone: '',
  });

  // Inline Edit States for Doctor / Service
  const [editingDocKey, setEditingDocKey] = useState(null); // `${centerId}_${docId}`
  const [editDocData, setEditDocData] = useState({
    doctorName: '',
    specialty: '',
    slots: '',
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

      if (res.data.length > 0) {
        const exists = res.data.some((c) => c._id === docForm.centerId);
        if (!docForm.centerId || !exists) {
          setDocForm((prev) => ({ ...prev, centerId: res.data[0]._id }));
        }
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

  // --- CREATE HANDLERS ---
  const handleCreateCenter = async (e) => {
    e.preventDefault();
    setErrMsg('');
    try {
      await axios.post(`${API_URL}/centers`, centerForm, { headers: getHeaders() });
      setCenterForm({ name: '', city: '', address: '', phone: '' });
      setMsg('New Medical Center added successfully!');
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Error creating medical center');
    }
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    setErrMsg('');
    try {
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
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Error adding doctor');
    }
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

  // --- MEDICAL CENTER EDIT & DELETE HANDLERS ---
  const startEditCenter = (center) => {
    setEditingCenterId(center._id);
    setEditCenterData({
      name: center.name,
      city: center.city,
      address: center.address,
      phone: center.phone,
    });
  };

  const handleUpdateCenter = async (centerId) => {
    setErrMsg('');
    try {
      await axios.put(`${API_URL}/centers/${centerId}`, editCenterData, {
        headers: getHeaders(),
      });
      setEditingCenterId(null);
      setMsg('Medical Center details updated successfully!');
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to update Medical Center');
    }
  };

  const handleDeleteCenter = async (centerId, centerName) => {
    if (
      !window.confirm(
        `Are you sure you want to delete "${centerName}" and all its doctors/queues?`
      )
    ) {
      return;
    }
    setErrMsg('');
    try {
      await axios.delete(`${API_URL}/centers/${centerId}`, { headers: getHeaders() });
      setMsg(`"${centerName}" was deleted successfully!`);
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to delete Medical Center');
    }
  };

  // --- DOCTOR / SERVICE EDIT & DELETE HANDLERS ---
  const startEditDoctor = (centerId, doc, docId) => {
    setEditingDocKey(`${centerId}_${docId}`);
    setEditDocData({
      doctorName: doc.doctorName,
      specialty: doc.specialty,
      slots: (doc.availableSlots || []).join(', '),
    });
  };

  const handleUpdateDoctor = async (centerId, docId) => {
    setErrMsg('');
    try {
      const availableSlots = editDocData.slots
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      await axios.put(
        `${API_URL}/centers/${centerId}/doctors/${docId}`,
        {
          doctorName: editDocData.doctorName,
          specialty: editDocData.specialty,
          availableSlots,
        },
        { headers: getHeaders() }
      );
      setEditingDocKey(null);
      setMsg('Doctor / Service updated successfully!');
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to update Doctor / Service');
    }
  };

  const handleDeleteDoctor = async (centerId, docId, doctorName) => {
    if (!window.confirm(`Remove "${doctorName}" from this Medical Center?`)) return;
    setErrMsg('');
    try {
      await axios.delete(`${API_URL}/centers/${centerId}/doctors/${docId}`, {
        headers: getHeaders(),
      });
      setMsg(`"${doctorName}" removed successfully!`);
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to remove Doctor / Service');
    }
  };

  // --- STAFF DELETE HANDLER ---
  const handleDeleteStaff = async (staffId, staffName) => {
    if (!window.confirm(`Delete staff account "${staffName}"?`)) return;
    setErrMsg('');
    try {
      await axios.delete(`${API_URL}/staff-users/${staffId}`, { headers: getHeaders() });
      setMsg(`Staff account "${staffName}" deleted!`);
      loadData();
    } catch (err) {
      setErrMsg(err.response?.data?.message || 'Failed to delete staff account');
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
          <span>
            Administrator: {JSON.parse(localStorage.getItem('user') || '{}')?.name || user?.name || 'Admin'}
          </span>
        </div>
        <div className="action-btns">
          <button
            type="button"
            className="btn-outline-sm"
            style={{ background: '#ffffff', color: '#00778b', fontWeight: 600 }}
            onClick={() => navigate('/profile')}
          >
            👤 My Profile
          </button>
          <button className="btn-danger-sm" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {msg && (
        <div className="alert-success" style={{ marginBottom: '18px' }}>
          ✅ {msg}
        </div>
      )}
      {errMsg && (
        <div className="alert-error" style={{ marginBottom: '18px' }}>
          ⚠️ {errMsg}
        </div>
      )}

      {/* Row 1: Create Medical Center & Add Doctor */}
      <div className="dashboard-grid">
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

      {/* Manage Registered Medical Centers & Doctors (EDIT & DELETE) */}
      <div className="panel-card" style={{ marginTop: '22px' }}>
        <h3>🛠️ Manage Registered Medical Centers & Doctors ({centers.length})</h3>
        <p className="sub-text" style={{ marginTop: '0', marginBottom: '15px' }}>
          Edit or delete medical center details, doctors, specialties, and available time slots.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {centers.map((c) => (
            <div
              key={c._id}
              style={{
                border: '1.5px solid #cbd5e1',
                borderRadius: '12px',
                padding: '18px',
                background: '#f8fafc',
              }}
            >
              {/* Medical Center View vs Edit Mode */}
              {editingCenterId === c._id ? (
                <div style={{ marginBottom: '14px' }}>
                  <strong style={{ color: '#00778b', display: 'block', marginBottom: '10px' }}>
                    ✏️ Editing Medical Center: {c.name}
                  </strong>
                  <div className="filter-row">
                    <input
                      placeholder="Center Name"
                      value={editCenterData.name}
                      onChange={(e) =>
                        setEditCenterData({ ...editCenterData, name: e.target.value })
                      }
                    />
                    <input
                      placeholder="City"
                      value={editCenterData.city}
                      onChange={(e) =>
                        setEditCenterData({ ...editCenterData, city: e.target.value })
                      }
                    />
                    <input
                      placeholder="Address"
                      value={editCenterData.address}
                      onChange={(e) =>
                        setEditCenterData({ ...editCenterData, address: e.target.value })
                      }
                    />
                    <input
                      placeholder="Phone"
                      value={editCenterData.phone}
                      onChange={(e) =>
                        setEditCenterData({ ...editCenterData, phone: e.target.value })
                      }
                    />
                  </div>
                  <div className="action-btns" style={{ marginTop: '8px' }}>
                    <button
                      type="button"
                      className="btn-outline-sm"
                      style={{ background: '#00778b', color: '#fff' }}
                      onClick={() => handleUpdateCenter(c._id)}
                    >
                      💾 Save Changes
                    </button>
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => setEditingCenterId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <strong style={{ fontSize: '17px' }}>{c.name}</strong>{' '}
                    <span className="city-tag">{c.city}</span>
                    <div className="sub-text">
                      📍 {c.address} | 📞 {c.phone}
                    </div>
                  </div>
                  <div className="action-btns">
                    <button
                      type="button"
                      className="btn-outline-sm"
                      onClick={() => startEditCenter(c)}
                    >
                      ✏️ Edit Center
                    </button>
                    <button
                      type="button"
                      className="btn-danger-sm"
                      style={{ padding: '6px 12px', fontSize: '13px' }}
                      onClick={() => handleDeleteCenter(c._id, c.name)}
                    >
                      🗑️ Delete Center
                    </button>
                  </div>
                </div>
              )}

              {/* Doctors List inside this Medical Center */}
              <div
                style={{
                  marginTop: '14px',
                  paddingTop: '12px',
                  borderTop: '1px dashed #cbd5e1',
                }}
              >
                <div className="field-label" style={{ marginBottom: '8px' }}>
                  Doctors & Services ({c.doctors.length}):
                </div>

                {c.doctors.length === 0 ? (
                  <div className="sub-text">No doctors or services added yet.</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {c.doctors.map((doc, idx) => {
                      const docId = doc._id || idx;
                      const currentKey = `${c._id}_${docId}`;

                      return (
                        <div
                          key={docId}
                          style={{
                            background: '#ffffff',
                            padding: '10px 14px',
                            borderRadius: '8px',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          {editingDocKey === currentKey ? (
                            <div>
                              <div className="filter-row">
                                <input
                                  placeholder="Doctor / Service Name"
                                  value={editDocData.doctorName}
                                  onChange={(e) =>
                                    setEditDocData({ ...editDocData, doctorName: e.target.value })
                                  }
                                />
                                <input
                                  placeholder="Specialty"
                                  value={editDocData.specialty}
                                  onChange={(e) =>
                                    setEditDocData({ ...editDocData, specialty: e.target.value })
                                  }
                                />
                                <input
                                  placeholder="Time Slots (comma separated)"
                                  value={editDocData.slots}
                                  onChange={(e) =>
                                    setEditDocData({ ...editDocData, slots: e.target.value })
                                  }
                                />
                              </div>
                              <div className="action-btns">
                                <button
                                  type="button"
                                  className="btn-outline-sm"
                                  style={{ background: '#0d9488', color: '#fff', borderColor: '#0d9488' }}
                                  onClick={() => handleUpdateDoctor(c._id, docId)}
                                >
                                  💾 Save Doctor
                                </button>
                                <button
                                  type="button"
                                  className="btn-outline-sm"
                                  onClick={() => setEditingDocKey(null)}
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <div className="flex-between" style={{ flexWrap: 'wrap' }}>
                              <div>
                                <strong>👨‍⚕️ {doc.doctorName}</strong> —{' '}
                                <span style={{ color: '#00778b', fontSize: '14px' }}>
                                  {doc.specialty}
                                </span>
                                <div className="sub-text">
                                  ⏰ Slots: {(doc.availableSlots || []).join(', ')}
                                </div>
                              </div>
                              <div className="action-btns">
                                <button
                                  type="button"
                                  className="btn-outline-sm"
                                  onClick={() => startEditDoctor(c._id, doc, docId)}
                                >
                                  ✏️ Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn-danger-sm"
                                  style={{ padding: '5px 10px', fontSize: '12px' }}
                                  onClick={() =>
                                    handleDeleteDoctor(c._id, docId, doc.doctorName)
                                  }
                                >
                                  🗑️ Remove
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ))}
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
          <div className="center-list" style={{ marginTop: '12px', maxHeight: '340px' }}>
            {staffList.map((s) => {
              const isCurrentUser =
                user?.email === s.email || String(user?._id || user?.id) === String(s._id);

              return (
                <div key={s._id} className="select-item flex-between">
                  <div>
                    <strong>{s.name}</strong> —{' '}
                    <span className="city-tag">{s.role.toUpperCase()}</span>
                    <div className="sub-text">
                      ✉️ {s.email} | 📞 {s.phone}
                    </div>
                  </div>
                  {isCurrentUser ? (
                    <span className="sub-text" style={{ fontWeight: 600 }}>
                      (Active Admin)
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn-danger-sm"
                      style={{ padding: '5px 10px', fontSize: '12px' }}
                      onClick={() => handleDeleteStaff(s._id, s.name)}
                    >
                      🗑️ Delete
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;