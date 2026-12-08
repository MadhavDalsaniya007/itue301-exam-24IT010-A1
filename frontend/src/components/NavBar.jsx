import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function NavBar() {
  const { user, token, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => (location.pathname === path ? 'nav-link active' : 'nav-link');

  return (
    <nav className="navbar">
      <Link to={token ? (role === 'doctor' ? '/doctor' : '/my-appointments') : '/'} className="nav-brand">
        <span>MediSlot</span>
      </Link>

      <div className="nav-links">
        {!token && (
          <Link to="/" className={isActive('/')}>
            Login
          </Link>
        )}

        {token && role !== 'doctor' && (
          <>
            <Link to="/book" className={isActive('/book')}>
              Book Appointment
            </Link>
            <Link to="/my-appointments" className={isActive('/my-appointments')}>
              My Appointments
            </Link>
          </>
        )}

        {token && role === 'doctor' && (
          <Link to="/doctor" className={isActive('/doctor')}>
            Doctor Panel
          </Link>
        )}

        {token && (
          <>
            <span className="nav-user">
              {user?.name} ({role})
            </span>
            <button type="button" onClick={handleLogout} className="btn btn-outline">
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
}
