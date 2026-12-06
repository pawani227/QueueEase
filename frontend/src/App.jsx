import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import './App.css';
// ... අනිත් Dashboard imports

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/login" />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          
          <Route path="/customer/dashboard" element={
            <ProtectedRoute allowedRoles={['customer']}><div>Customer Dashboard</div></ProtectedRoute>
          } />
          <Route path="/provider/dashboard" element={
            <ProtectedRoute allowedRoles={['provider']}><div>Provider Dashboard</div></ProtectedRoute>
          } />
          <Route path="/admin/dashboard" element={
            <ProtectedRoute allowedRoles={['admin']}><div>Admin Dashboard</div></ProtectedRoute>
          } />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
export default App;