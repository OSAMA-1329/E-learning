import { NavLink } from 'react-router-dom';

export default function Sidebar({ items, open, onNavigate }) {
  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-brand">
        <div className="brand-mark">H</div>
        <div>
          <strong>Harvee</strong>
          <span>E-Learning</span>
        </div>
      </div>
      <nav aria-label="Primary">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={onNavigate}>
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="sidebar-foot">Harvee Designs assessment build</div>
    </aside>
  );
}
