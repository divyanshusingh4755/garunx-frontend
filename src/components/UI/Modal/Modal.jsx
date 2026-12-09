import React from "react";
import { X } from "lucide-react";
import styles from "./modal.module.css";

const Modal = ({ isOpen, onClose, title, children, maxWidth = "700px" }) => {
  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modalContent} onClick={(e) => e.stopPropagation()} style={{ maxWidth }}>
        {title && (
          <div className={styles.modalHeader}>
            <h2>{title}</h2>
            <button onClick={onClose} className={styles.closeBtn}>
              <X size={20} />
            </button>
          </div>
        )}
        <div className={styles.modalBody}>{children}</div>
      </div>
    </div>
  );
};

export default Modal;
