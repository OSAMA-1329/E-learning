import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Navbar from './Navbar';

export default function DashboardLayout({ items }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">Skip to content</a>
      <div className={`overlay ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />
      <Sidebar items={items} open={open} onNavigate={() => setOpen(false)} />
      <div className="main-column">
        <Navbar onMenu={() => setOpen(true)} />
        <main id="content" className="page">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
