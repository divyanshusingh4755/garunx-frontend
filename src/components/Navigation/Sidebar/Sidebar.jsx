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
import styles from "./sidebar.module.css";

const Sidebar = ({ isOpen, isCollapsed, toggleSidebar }) => {
  const { logout } = useContext(AuthContext);
  const location = useLocation();
  const isNotificationsRoute =
    location.pathname === "/notifications" ||
    location.pathname.startsWith("/notifications/");
  const [openDropdown, setOpenDropdown] = useState(null);
  const activeDropdown =
    openDropdown === null
      ? isNotificationsRoute
        ? "Notifications"
        : location.pathname === "/payments" || location.pathname.startsWith("/payments/") ? "Payments" : ""
      : openDropdown;

  const menuItems = [
    {
      name: "Dashboard",
      icon: <LayoutDashboard size={20} />,
      path: "/dashboard",
    },
    { name: "Users", icon: <UsersIcon size={20} />, path: "/users" },
    {
      name: "Coordinators",
      icon: <UserCheck size={20} />,
      path: "/coordinators",
    },
    {
      name: "Family Tree",
      icon: <TreeDeciduous size={20} />,
      path: "#",
      hasDropdown: true,
      subItems: [
        { name: "All Family Trees", path: "/family-tree/trees" },
        { name: "Research Requests", path: "/family-tree/research-requests" },
        { name: "Research Refunds", path: "/family-tree/research-refunds" },
        { name: "Research Pricing", path: "/family-tree/research-pricing" },
      ],
    },
    {
      name: "Locations",
      icon: <MapPin size={20} />,
      path: "#",
      hasDropdown: true,
      subItems: [
        { name: "Locations", path: "/locations" },
        { name: "Cities", path: "/cities" },
        { name: "States", path: "/states" },
      ],
    },
    {
      name: "Tiers",
      icon: <ShieldCheck size={20} />,
      path: "/tiers",
    },
    {
      name: "Categories",
      icon: <Tag size={20} />,
      path: "/categories",
    },
    {
      name: "Items",
      icon: <Layers size={20} />,
      path: "/items",
    },
    {
      name: "Products",
      icon: <Package size={20} />,
      path: "/products",
    },
    {
      name: "Services",
      icon: <Layers size={20} />,
      path: "/services",
    },
    {
      name: "Packages",
      icon: <Package size={20} />,
      path: "/packages",
    },
    { name: "Bookings", icon: <BookOpen size={20} />, path: "/bookings" },

    {
      name: "Banner Management",
      icon: <Image size={20} />,
      path: "/banner",
    },
    {
      name: "Policies Management",
      icon: <ShieldCheck size={20} />,
      path: "/policy",
    },
    {
      name: "RBAC Settings",
      icon: <Shield size={20} />,
      path: "#",
      hasDropdown: true,
      subItems: [
        { name: "Roles", path: "/rbac/roles" },
        { name: "Permissions", path: "/rbac/permissions" },
        { name: "Admin Users", path: "/rbac/users" },
        { name: "Admin Applications", path: "/rbac/applications" },
      ],
    },
    { name: "Coupons & Offers", icon: <Tag size={20} />, path: "/coupons" },
    { name: "Tax Management", icon: <Settings size={20} />, path: "/tax-management" },
    { name: "Reviews", icon: <Star size={20} />, path: "/manage-reviews" },
    { name: "Queries", icon: <HelpCircle size={20} />, path: "/queries" },
    // {
    //   name: "Theme Setting",
    //   icon: <Palette size={20} />,
    //   path: "/theme-setting",
    // },
    // Remaining items not in the requested list
    { name: "Payments", icon: <CreditCard size={20} />, path: "#", hasDropdown: true, subItems: [{ name: "Overview", path: "/payments/overview" }, { name: "Booking Payments", path: "/payments/bookings" }, { name: "Wallets", path: "/payments/wallets" }, { name: "Wallet Transactions", path: "/payments/transactions" }, { name: "Withdrawal Requests", path: "/payments/withdrawals" }, { name: "Refunds", path: "/payments/refunds" }] },
    { name: "FAQs", icon: <HelpCircle size={20} />, path: "/faq" },
    { name: "Query Reason", icon: <HelpCircle size={20} />, path: "/query-reason" },
    {
      name: "Notifications", icon: <Bell size={20} />, path: "#", hasDropdown: true, subItems: [
        { name: "All Notifications", path: "/notifications" },
        { name: "Notification Templates", path: "/notifications/templates" },
      ]
    },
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
                  className={({ isActive }) => {
                    const isDropdownActive = item.hasDropdown && item.subItems.some(sub => location.pathname.startsWith(sub.path));
                    return `${styles.navItem} ${(isActive && !item.hasDropdown) || isDropdownActive ? styles.active : ""}`;
                  }}
                  onClick={(e) => {
                    if (item.hasDropdown) {
                      e.preventDefault();
                      setOpenDropdown(activeDropdown === item.name ? "" : item.name);
                    }
                  }}
                >
                  <span className={styles.icon}>{item.icon}</span>
                  {!isCollapsed && (
                    <span className={styles.name}>{item.name}</span>
                  )}
                </NavLink>

                {item.hasDropdown && !isCollapsed && (
                  <ChevronDown
                    size={16}
                    className={`${styles.chevron} ${activeDropdown === item.name ? styles.rotate : ""}`}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpenDropdown(activeDropdown === item.name ? "" : item.name);
                    }}
                  />
                )}
              </div>

              {item.hasDropdown && activeDropdown === item.name && !isCollapsed && (
                <div className={styles.subMenu}>
                  {item.subItems.map((sub, i) => (
                    <NavLink
                      key={i}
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
