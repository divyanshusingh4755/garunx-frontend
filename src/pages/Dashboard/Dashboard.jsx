import React from "react";
import { Rocket } from "lucide-react";
import styles from "./Dashboard.module.css";

const Dashboard = () => {
  return (
    <div className={styles.container}>
      <div className={styles.comingSoonWrapper}>
        <div className={styles.content}>
          <div className={styles.iconBox}>
            <Rocket size={48} className={styles.rocketIcon} />
          </div>
          <h1 className={styles.mainHeading}>
            Dashboard Under <span>Construction</span>
          </h1>
          <p className={styles.subText}>
            We're currently building something amazing for the GarunX Admin
            Portal. Real-time analytics and charts will be live very soon!
          </p>
          <div className={styles.loaderLine}></div>
          <p className={styles.tag}>Coming Soon</p>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
