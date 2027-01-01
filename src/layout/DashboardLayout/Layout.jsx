import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../../components/Navigation/Sidebar/Sidebar";
import Header from "../../components/Header/Header";
import styles from "./layout.module.css";
import "../../styles/adminConsistency.css";

const Layout = () => {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const toggleSidebar = () => {
    if (window.innerWidth <= 768) {
      setIsOpen(!isOpen);
    } else {
      setIsCollapsed(!isCollapsed);
    }
  };

  return (
    <div className={styles.container}>
      <Sidebar isCollapsed={isCollapsed} isOpen={isOpen} toggleSidebar={toggleSidebar} />

      <div className={`${styles.mainWrapper} ${isCollapsed ? styles.expanded : ""}`}>
        <Header toggleSidebar={toggleSidebar} isCollapsed={isCollapsed} />
        <main className={styles.content} data-admin-shell>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
