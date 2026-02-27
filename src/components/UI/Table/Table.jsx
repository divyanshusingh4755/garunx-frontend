import React from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import styles from "./table.module.css";

const Table = ({ columns, data, sortConfig, onSort }) => {
  return (
    <div className={styles.tableWrapper}>
      <table className={styles.customTable}>
        <thead>
          <tr>
            {columns.map((col, i) => (
              <th
                key={i}
                onClick={() => col.sortable && onSort(col.key)}
                style={{
                  width: col.width || "auto",
                  cursor: col.sortable ? "pointer" : "default",
                }}
              >
                <div className={styles.headerContent}>
                  {col.header}
                  {col.sortable && (
                    <div className={styles.sortIcons}>
                      <ChevronUp
                        size={12}
                        className={
                          sortConfig?.key === col.key &&
                          sortConfig.direction === "asc"
                            ? styles.activeSort
                            : styles.inactiveSort
                        }
                      />
                      <ChevronDown
                        size={12}
                        className={
                          sortConfig?.key === col.key &&
                          sortConfig.direction === "desc"
                            ? styles.activeSort
                            : styles.inactiveSort
                        }
                      />
                    </div>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.length > 0 ? (
            data.map((row, i) => (
              <tr key={i}>
                {columns.map((col, j) => (
                  <td key={j}>
                    {col.render ? col.render(row) : row[col.key] || "—"}
                  </td>
                ))}
              </tr>
            ))
          ) : (
            <tr>
              <td colSpan={columns.length} className={styles.noData}>
                No data available
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
