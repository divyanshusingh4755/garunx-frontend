import React, { useContext } from "react"; // 1. useContext import kiya
import { NavLink } from "react-router-dom";
import { AuthContext } from "../../../context/authContext"; // 2. Context import kiya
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
} from "lucide-react";
import logo from "../../../assets/images/gx-logo.png";
import styles from "./sidebar.module.css";

const Sidebar = ({ isOpen, isCollapsed, toggleSidebar }) => {
  const { logout } = useContext(AuthContext);

  const menuItems = [
    {
      name: "Dashboard",
      icon: <LayoutDashboard size={20} />,
      path: "/dashboard",
    },
    { name: "Booking", icon: <BookOpen size={20} />, path: "/bookings" },
    { name: "Employees", icon: <UsersIcon size={20} />, path: "/employees" },
    { name: "Create Roles", icon: <UserPlus size={20} />, path: "/roles" },
    { name: "Locations", icon: <MapPin size={20} />, path: "/location" },
    { name: "Agents", icon: <UserCheck size={20} />, path: "/agents" },
    { name: "Users", icon: <UsersIcon size={20} />, path: "/users" },
    {
      name: "Services & packages",
      icon: <Package size={20} />,
      path: "/services",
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
        className={`
        ${styles.sidebar} 
        ${isOpen ? styles.sidebarOpen : ""} 
        ${isCollapsed ? styles.collapsed : ""}
      `}
      >
        <div className={styles.logoBox}>
          {!isCollapsed && (
            <img src={logo} alt="GarunX" className={styles.logo} />
          )}
          <button className={styles.toggleBtn} onClick={toggleSidebar}>
            {isOpen ? (
              <X size={20} />
            ) : isCollapsed ? (
              <Menu size={20} />
            ) : (
              <X size={20} />
            )}
          </button>
        </div>

        <nav className={styles.nav}>
          {menuItems.map((item, index) => (
            <NavLink
              key={index}
              to={item.path}
              className={({ isActive }) =>
                `${styles.navItem} ${isActive ? styles.active : ""}`
              }
            >
              <span className={styles.icon}>{item.icon}</span>
              {!isCollapsed && <span className={styles.name}>{item.name}</span>}
            </NavLink>
          ))}
        </nav>

        {/* 4. Logout trigger yahan lagaya hai */}
        <div
          className={styles.userProfile}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            console.log("Logout button triggered!");
            logout();
          }}
          style={{
            cursor: "pointer",
            position: "relative",
            zIndex: 1000,
          }}
        >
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
