import React from "react";
import { Loader2 } from "lucide-react";
import styles from "./loader.module.css";

const Loader = ({ fullPage = false, size = 32, text = "Loading...", className = "" }) => {
  return (
    <div className={`${fullPage ? styles.fullPage : styles.container} ${className}`}>
      <div className={styles.loaderContent}>
        <Loader2 className={styles.spin} size={size} />
        {text && <p className={styles.loadingText}>{text}</p>}
      </div>
    </div>
  );
};

export default Loader;
