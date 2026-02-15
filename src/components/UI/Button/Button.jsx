import React from "react";
import styles from "./button.module.css";

const Button = ({ children, className = "", ...props }) => {
  return (
    <button className={`${styles.gxBtnPrimary} ${className}`} {...props}>
      {children}
    </button>
  );
};

export default Button;
