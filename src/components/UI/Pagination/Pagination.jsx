import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './Pagination.module.css';

const Pagination = ({ 
  currentPage, 
  totalPages, 
  totalItems, 
  onPageChange,
  itemName = "items"
}) => {
  // The pagination footer usually acts as the bottom bar of the table,
  // so we render it even if totalPages <= 1 to show the total items count.

  return (
    <div className={styles.paginationStickyBar}>
      <div className={styles.paginationInfo}>
        Showing <b>{totalItems || 0}</b> {itemName}
      </div>

      <div className={styles.paginationControls}>
        <button
          className={`${styles.pageBtn} ${currentPage === 1 ? styles.disabledBtn : ""}`}
          onClick={() => {
            onPageChange(Math.max(currentPage - 1, 1));
            window.scrollTo(0, 0);
          }}
          disabled={currentPage === 1}
          title="Previous Page"
        >
          <ChevronLeft size={16} />
        </button>

        <span className={styles.pageNumber}>
          <b>{currentPage}</b> / {totalPages}
        </span>

        <button
          className={`${styles.pageBtn} ${currentPage >= totalPages ? styles.disabledBtn : ""}`}
          onClick={() => {
            onPageChange(Math.min(currentPage + 1, totalPages));
            window.scrollTo(0, 0);
          }}
          disabled={currentPage >= totalPages}
          title="Next Page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
