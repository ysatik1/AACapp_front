import React, { useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, Home, LogOut, Menu, Search } from 'lucide-react';
import { useAuth } from '../../store/AuthContext';
import { UTILITY_LINKS, getBreadcrumbs, getCurrentModule, getVisibleModules, itemVisibleForRole } from '../../config/navigation';
import NotificationsBell from './NotificationsBell';

function ModuleNavLink({ to, icon: Icon, label }) {
  return (
    <NavLink to={to} className={({ isActive }) => `workspace-module-link ${isActive ? 'active' : ''}`}>
      <Icon size={16} />
      <span>{label}</span>
    </NavLink>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const menuRef = useRef(null);

  const modules = useMemo(() => getVisibleModules(user?.role), [user?.role]);
  const currentModule = useMemo(() => getCurrentModule(location.pathname, user?.role), [location.pathname, user?.role]);
  const breadcrumbs = useMemo(() => getBreadcrumbs(location.pathname, user?.role), [location.pathname, user?.role]);
  const utilityLinks = useMemo(() => UTILITY_LINKS.filter((item) => itemVisibleForRole(item, user?.role)), [user?.role]);

  const roleLabel = {
    admin: 'Администратор',
    auditor: 'Аудитор',
    analyst: 'Аналитик',
    customer: 'Проверяемый',
  }[user?.role] || user?.role || 'Пользователь';

  const initials = user?.full_name?.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase() || 'U';
  const showExtraActions = user?.role !== 'analyst';

  return (
    <div className="layout workspace-layout theme-light">
      <header className="workspace-topbar">
        <div className="workspace-topbar-main">
          <div className="workspace-brand">
            <div className="brand-mark">
              <img src="/aac-logo.png" alt="AAC App" style={{ width: 82, height: 28, objectFit: 'contain' }} />
            </div>
            <div>
              <div className="topbar-title">AAC App</div>
              <div className="topbar-subtitle">Новая модульная навигация · {currentModule?.label || 'Главная'}</div>
            </div>
          </div>

          <button className="btn btn-outline workspace-mobile-toggle" onClick={() => setMobileNavOpen((v) => !v)}>
            <Menu size={16} /> Меню
          </button>

          <div className="workspace-module-tabs">
            {modules.map((module) => {
              const Icon = module.icon;
              const active = location.pathname === module.to || location.pathname.startsWith(`${module.to}/`) || module.children?.some((item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`));
              return (
                <NavLink key={module.key} to={module.to} className={`workspace-module-tab ${active ? 'active' : ''}`}>
                  <Icon size={16} />
                  <span>{module.label}</span>
                </NavLink>
              );
            })}
          </div>

          <div className="workspace-topbar-actions">
            {showExtraActions ? <NotificationsBell /> : null}
            {showExtraActions ? (
              <NavLink to="/search" className="workspace-icon-btn" title="Поиск">
                <Search size={16} />
              </NavLink>
            ) : null}
            <div className="workspace-user-menu" ref={menuRef}>
              <button className="workspace-user-pill" onClick={() => setMenuOpen((v) => !v)}>
                <div className="user-avatar">{initials}</div>
                <div className="workspace-user-meta">
                  <div className="workspace-user-name">{user?.full_name || 'Пользователь'}</div>
                  <div className="workspace-user-role">{roleLabel}</div>
                </div>
                <ChevronDown size={16} />
              </button>
              {menuOpen ? (
                <div className="dropdown-menu" style={{ right: 0, left: 'auto' }}>
                  <div className="dropdown-header">
                    <div className="dropdown-title">{user?.full_name || 'Пользователь'}</div>
                    <div className="dropdown-subtitle">{user?.email || roleLabel}</div>
                  </div>
                  <button className="dropdown-item danger" onClick={() => { logout(); navigate('/login'); }}>
                    <LogOut size={15} /> Выйти
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        {breadcrumbs?.length ? (
          <div className="workspace-breadcrumbs">
            <NavLink to="/dashboard" className="workspace-breadcrumb-home" aria-label="Главная">
              <Home size={13} />
            </NavLink>
            {breadcrumbs.map((crumb, index) => {
              const last = index === breadcrumbs.length - 1;
              return (
                <React.Fragment key={`${crumb.to}-${crumb.label}`}>
                  <ChevronRight size={13} className="workspace-breadcrumb-separator" />
                  {last ? (
                    <span className="workspace-breadcrumb-current">{crumb.label}</span>
                  ) : (
                    <NavLink to={crumb.to} className="workspace-breadcrumb-link">{crumb.label}</NavLink>
                  )}
                </React.Fragment>
              );
            })}
          </div>
        ) : null}

        <div className={`workspace-subnav ${mobileNavOpen ? 'is-open' : ''}`}>
          <div className="workspace-subnav-group">
            {(currentModule?.children || []).map((item) => <ModuleNavLink key={item.to} {...item} />)}
          </div>
          <div className="workspace-subnav-group workspace-subnav-utility">
            {utilityLinks.map((item) => <ModuleNavLink key={item.to} {...item} />)}
          </div>
        </div>
      </header>

      <main className="main-content workspace-main-content">
        <Outlet />
      </main>
    </div>
  );
}
