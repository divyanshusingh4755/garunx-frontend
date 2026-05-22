import React, { useContext, useState } from "react";
import { NavLink } from "react-router-dom";
import { AuthContext } from "../../../context/authContext";
import {
  LayoutDashboard,
  BookOpen,
  Users as UsersIcon,
  UserPlus,
  MapPin,
  UserCheck,
  Package,
  FileText,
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
} from "lucide-react";
import logo from "../../../assets/images/gx-logo.png";
import styles from "./sidebar.module.css";

const Sidebar = ({ isOpen, isCollapsed, toggleSidebar }) => {
  const { logout } = useContext(AuthContext);
  const [isLocationOpen, setIsLocationOpen] = useState(false);

  const menuItems = [
    {
      name: "Dashboard",
      icon: <LayoutDashboard size={20} />,
      path: "/dashboard",
    },
    { name: "Booking", icon: <BookOpen size={20} />, path: "/bookings" },
    {
      name: "Theme Setting",
      icon: <Palette size={20} />, // Colors aur themes ke liye sabse best
      path: "/theme-setting",
    },
    // { name: "Create Roles", icon: <UserPlus size={20} />, path: "/roles" },
    {
      name: "Locations",
      icon: <MapPin size={20} />,
      path: "/manage-location",
      hasDropdown: true,
      subItems: [
        { name: "Manage City", path: "/manage-city" },
        { name: "Manage State", path: "/manage-state" },
      ],
    },
    {
      name: "Products",
      icon: <Package size={20} />,
      path: "/products",
    },
    {
      name: "Items",
      icon: <Layers size={20} />,
      path: "/manage-items",
    },
    {
      name: "Categories",
      icon: <Tag size={20} />,
      path: "/categories",
    },
    {
      name: "Coordinators",
      icon: <UserCheck size={20} />,
      path: "/coordinators",
    },
    { name: "Users", icon: <UsersIcon size={20} />, path: "/users" },
    {
      name: "Services",
      icon: <Layers size={20} />, // Changed to Layers for service differentiation
      path: "/services",
    },
    {
      name: "Packages",
      icon: <Package size={20} />,
      path: "/manage-package",
    },
    {
      name: "Tiers",
      icon: <ShieldCheck size={20} />,
      path: "/manage-tier",
    },
    {
      name: "Content Management",
      icon: <FileText size={20} />,
      path: "/content",
    },
    { name: "Coupons & Offers", icon: <Tag size={20} />, path: "/coupons" },
    { name: "Tax Management", icon: <Settings size={20} />, path: "/tax" },
    {
      name: "Family Tree",
      icon: <TreeDeciduous size={20} />,
      path: "/family-tree",
    },
    { name: "Payments", icon: <CreditCard size={20} />, path: "/payments" },
    { name: "Reviews", icon: <Star size={20} />, path: "/reviews" },
    {
      name: "Policies Management",
      icon: <ShieldCheck size={20} />,
      path: "/policies",
    },
    { name: "Queries", icon: <HelpCircle size={20} />, path: "/queries" },
    { name: "Notifications", icon: <Bell size={20} />, path: "/notifications" },
  ];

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
          {!isCollapsed && (
            <img src={logo} alt="GarunX" className={styles.logo} />
          )}
          <button className={styles.toggleBtn} onClick={toggleSidebar}>
            {isOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <nav className={styles.nav}>
          {menuItems.map((item, index) => (
            <div key={index} className={styles.menuGroup}>
              <div className={styles.navItemContainer}>
                <NavLink
                  to={item.path}
                  className={({ isActive }) =>
                    `${styles.navItem} ${isActive ? styles.active : ""}`
                  }
                  onClick={() =>
                    item.hasDropdown && setIsLocationOpen(!isLocationOpen)
                  }
                >
                  <span className={styles.icon}>{item.icon}</span>
                  {!isCollapsed && (
                    <span className={styles.name}>{item.name}</span>
                  )}
                </NavLink>

                {item.hasDropdown && !isCollapsed && (
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${isLocationOpen ? styles.rotate : ""}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setIsLocationOpen(!isLocationOpen);
                    }}
                  />
                )}
              </div>

              {item.hasDropdown && isLocationOpen && !isCollapsed && (
                <div className={styles.subMenu}>
                  {item.subItems.map((sub, i) => (
                    <NavLink
                      key={i}
                      to={sub.path}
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
          <div className={styles.avatar}>
            {isCollapsed ? <LogOut size={18} /> : "G"}
          </div>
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
