import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage, useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { initials } from '../../utils/format';
import Button from '../common/Button';

export default function Navbar({ onMenu }) {
  const { user, logout } = useAuth();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const close = (event) => {
      if (ref.current && !ref.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="topbar">
      <Button variant="ghost" size="small" className="menu-btn" onClick={onMenu} aria-label="Open navigation">Menu</Button>
      <div />
      <div className="profile" ref={ref}>
        <button type="button" className="profile-btn" onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-haspopup="menu">
          <span className="avatar">{initials(user?.name)}</span>
          <span>{user?.name}</span>
        </button>
        {open ? (
          <div className="menu" role="menu">
            <button type="button" onClick={async () => {
              setOpen(false);
              try {
                await logout();
              } catch (error) {
                toast.push(getErrorMessage(error), 'danger');
              } finally {
                navigate('/login');
              }
            }}>Log out</button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
