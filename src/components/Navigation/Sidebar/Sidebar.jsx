import React, { useContext, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { AuthContext } from "../../../context/authContext";
import {
  LayoutDashboard,
  BookOpen,
  Users as UsersIcon,
  MapPin,
  UserCheck,
  Package,
  Tag,
  Settings,
  TreeDeciduous,
  CreditCard,
  Star,
  ShieldCheck,
  HelpCircle,
  Bell,
  X,
  Menu,
  LogOut,
  Palette,
  ChevronDown,
  Layers,
  Image,
  Shield,
} from "lucide-react";
import logo from "../../../assets/images/gx-logo.png";
import { usePermission } from "../../../hooks/usePermission";
import { filterNavigation } from "../../../config/navigationAccess";
import { useMenus, buildMenus, defaults } from "../../../config/dynamicMenus";
import styles from "./sidebar.module.css";

const Sidebar = ({ isOpen, isCollapsed, toggleSidebar }) => {
  const { logout } = useContext(AuthContext);
  const location = useLocation();
  const access = usePermission();
  const [openDropdown, setOpenDropdown] = useState(null);

  const menus = useMenus(access);
  const iconMap = {
    Bell: <Bell size={20} />,
    BookOpen: <BookOpen size={20} />,
    CreditCard: <CreditCard size={20} />,
    HelpCircle: <HelpCircle size={20} />,
    Image: <Image size={20} />,
    Layers: <Layers size={20} />,
    LayoutDashboard: <LayoutDashboard size={20} />,
    MapPin: <MapPin size={20} />,
    Package: <Package size={20} />,
    Settings: <Settings size={20} />,
    Shield: <Shield size={20} />,
    ShieldCheck: <ShieldCheck size={20} />,
    Star: <Star size={20} />,
    Tag: <Tag size={20} />,
    TreeDeciduous: <TreeDeciduous size={20} />,
    UserCheck: <UserCheck size={20} />,
    UsersIcon: <UsersIcon size={20} />,
  };
  // This new route may not yet exist in older server-managed RBAC menu records.
  // Add only the local homepage entry, preserving every server-defined menu.
  const menuRows = menus.isSuccess ? menus.data : defaults;
  const homepageEntry = defaults.find((item) => item.id === "/homepage-management");
  const effectiveMenus =
    homepageEntry && !menuRows.some((item) => item.id === homepageEntry.id)
      ? [...menuRows, homepageEntry]
      : menuRows;
  const menuItems = buildMenus(effectiveMenus, access, iconMap);
  const visibleItems = filterNavigation(menuItems, access);
  const matchesPath = (path) =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);
  const routeGroup =
    visibleItems.find(
      (item) => item.hasDropdown && item.subItems.some((sub) => matchesPath(sub.path)),
    )?.id || "";
  const activeDropdown = openDropdown === null ? routeGroup : openDropdown;

  return (
    <>
      <div
        className={`${styles.overlay} ${isOpen ? styles.overlayVisible : ""}`}
        onClick={toggleSidebar}
      ></div>

      <aside
        className={`${styles.sidebar} ${isOpen ? styles.sidebarOpen : ""} ${isCollapsed ? styles.collapsed : ""}`}
      >
        <div className={styles.logoBox}>
          {!isCollapsed && <img src={logo} alt="GarunX" className={styles.logo} />}
          <button className={styles.toggleBtn} onClick={toggleSidebar}>
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className={styles.nav}>
          {!access.isReady && (
            <div className={styles.accessStatus} role="status">
              {access.error ? (
                <>
                  Unable to load access.{" "}
                  <button type="button" onClick={() => access.refreshAccess()}>
                    Retry
                  </button>
                </>
              ) : (
                "Loading access…"
              )}
            </div>
          )}
          {visibleItems.map((item) => (
            <div key={item.id} className={styles.menuGroup}>
              <div className={styles.navItemContainer}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) => {
                    const isDropdownActive =
                      item.hasDropdown && item.subItems.some((sub) => matchesPath(sub.path));
                    return `${styles.navItem} ${(isActive && !item.hasDropdown) || isDropdownActive ? styles.active : ""}`;
                  }}
                  onClick={(e) => {
                    if (item.hasDropdown) {
                      e.preventDefault();
                      setOpenDropdown(activeDropdown === item.id ? "" : item.id);
                    }
                  }}
                >
                  <span className={styles.icon}>{item.icon}</span>
                  {!isCollapsed && <span className={styles.name}>{item.name}</span>}
                </NavLink>

                {item.hasDropdown && !isCollapsed && (
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${activeDropdown === item.id ? styles.rotate : ""}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpenDropdown(activeDropdown === item.id ? "" : item.id);
                    }}
                  />
                )}
              </div>

              {item.hasDropdown && activeDropdown === item.id && !isCollapsed && (
                <div className={styles.subMenu}>
                  {item.subItems.map((sub) => (
                    <NavLink
                      key={sub.path}
                      to={sub.path}
                      end={sub.path === "/notifications"}
                      className={({ isActive }) =>
                        `${styles.subNavItem} ${isActive ? styles.subActive : ""}`
                      }
                    >
                      <div className={styles.dot}></div>
                      {sub.name}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className={styles.userProfile} onClick={logout}>
          <div className={styles.avatar}>{isCollapsed ? <LogOut size={18} /> : "G"}</div>
          {!isCollapsed && (
            <div className={styles.userInfo}>
              <p className={styles.userRole}>GarunX Admin</p>
              <span className={styles.logoutText}>Logout</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
