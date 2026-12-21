import { useEffect, useRef, useState } from "react";
import { extractExportId, exportDataAPI } from "../../../utils/exportUtils";

export default function useListingSelection(rows, scope, unavailable) {
  const [selection, setSelection] = useState({ scope, ids: [] });
  const [isExporting, setIsExporting] = useState(false);
  const lock = useRef(false);
  const ids = [...new Set(rows.map(extractExportId).filter(Boolean))];
  const selected = selection.scope === scope ? selection.ids.filter(id => ids.includes(id)) : [];
  const exportIds = selected.length ? selected : ids;
  useEffect(() => { setSelection({ scope, ids: [] }); }, [scope]);
  const busy = unavailable || isExporting;
  const all = ids.length > 0 && selected.length === ids.length;
  const column = {
    key: "__selection", width: "40px",
    header: <input type="checkbox" aria-label="Select all records on this page" checked={all}
      disabled={busy || !ids.length} ref={el => { if (el) el.indeterminate = selected.length > 0 && !all; }}
      onChange={e => setSelection({ scope, ids: e.target.checked ? ids : [] })} />,
    render: row => {
      const id = extractExportId(row);
      return <input type="checkbox" aria-label={`Select record ${id || ""}`} checked={!!id && selected.includes(id)}
        disabled={busy || !id} onClick={e => e.stopPropagation()}
        onChange={e => setSelection({ scope, ids: e.target.checked ? [...new Set([...selected, id])] : selected.filter(value => value !== id) })} />;
    },
  };
  const runExport = async (endpoint, key, name, extraPayload = {}) => {
    if (busy || lock.current || !exportIds.length) return;
    lock.current = true;
    setIsExporting(true);
    try { await exportDataAPI(endpoint, { ...extraPayload, [key]: exportIds }, name); }
    finally { lock.current = false; setIsExporting(false); }
  };
  return {
    column, runExport, disabled: busy || !exportIds.length,
    title: selected.length ? "Export selected records" : "Export current page",
    label: isExporting ? "Exporting..." : selected.length ? `Export (${selected.length})` : "Export"
  };
}
