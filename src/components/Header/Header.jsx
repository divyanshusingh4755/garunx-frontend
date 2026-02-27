import React from "react";
import { Search, Bell, Mail, Menu } from "lucide-react";
import styles from "./header.module.css";

const Header = ({ toggleSidebar }) => {
  return (
    <header className={styles.header}>
      <div className={styles.leftSection}>
        {/* Mobile Hamburger */}
        <button className={styles.menuBtn} onClick={toggleSidebar}>
          <Menu size={24} />
        </button>

        <div className={styles.welcome}>
          <p className={styles.hiText}>Hi GarunX,</p>
          <h1 className={styles.portalName}>Welcome to Admin Dashboard</h1>
        </div>
      </div>

      <div className={styles.actions}>
        {/* Search Box - Figma Style */}
        <div className={styles.searchBox}>
          <Search size={18} color="#94a3b8" />
          <input type="text" placeholder="Search..." />
        </div>

        {/* Action Icons with Backgrounds */}
        <div className={styles.iconCircle}>
          <Mail size={20} strokeWidth={2.5} />
        </div>

        <div className={styles.profileCircle}>
          <Bell size={20} strokeWidth={2.5} />
        </div>
      </div>
    </header>
  );
};

export default Header;
