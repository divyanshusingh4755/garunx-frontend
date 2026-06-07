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
        <span className={styles.pageNumber}>
          Page <b>{currentPage}</b> of <b>{totalPages}</b>
        </span>

        <button
          className={styles.pageBtn}
          onClick={() => {
            onPageChange(Math.max(currentPage - 1, 1));
            window.scrollTo(0, 0);
          }}
          disabled={currentPage === 1}
          title="Previous Page"
        >
          <ChevronLeft size={16} />
          <span>Prev</span>
        </button>

        <button
          className={styles.pageBtn}
          onClick={() => {
            onPageChange(Math.min(currentPage + 1, totalPages));
            window.scrollTo(0, 0);
          }}
          disabled={currentPage >= totalPages}
          title="Next Page"
        >
          <span>Next</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
};

export default Pagination;
