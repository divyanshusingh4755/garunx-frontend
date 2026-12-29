import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  extractExportId,
  exportDataAPI,
} from "../../../utils/exportUtils";


export default function useListingSelection(
  rows,
  scope,
  unavailable,
  getId = extractExportId
) {
  const [selection, setSelection] = useState({
    scope,
    ids: [],
  });

  const [isExporting, setIsExporting] =
    useState(false);

  const lock = useRef(false);


  // Extract unique IDs from the current page.
  const ids = [
    ...new Set(
      rows
        .map(row => getId(row))
        .filter(
          id =>
            typeof id === "string" &&
            id.length > 0
        )
    ),
  ];

  const idSet = new Set(ids);


  // Ignore selections belonging to another scope.
  const scopedSelection =
    selection.scope === scope
      ? selection.ids
      : [];


  // Retain only records present on the current page.
  const selected = scopedSelection.filter(
    id => idSet.has(id)
  );

  const selectedSet = new Set(selected);


  // Detect when all explicitly selected records
  // have disappeared after a data refresh.
  const staleSelection =
    scopedSelection.length > 0 &&
    selected.length === 0;


  // Preserve displayed record order.
  const exportIds = scopedSelection.length
    ? ids.filter(id => selectedSet.has(id))
    : ids;


  const exportIdSet = new Set(exportIds);


  const exportRows = rows.filter(
    row => exportIdSet.has(getId(row))
  );


  // Reset selection when the listing scope changes.
  useEffect(() => {
    setSelection({
      scope,
      ids: [],
    });
  }, [scope]);


  // Remove missing IDs after a successful refresh.
  // Retain a completely stale selection until the
  // administrator explicitly clears or replaces it.
  const pageIdsKey = JSON.stringify(ids);

  useEffect(() => {
    if (unavailable) {
      return;
    }

    const currentIds = new Set(
      JSON.parse(pageIdsKey)
    );

    setSelection(previous => {
      if (previous.scope !== scope) {
        return previous;
      }

      const nextIds = previous.ids.filter(
        id => currentIds.has(id)
      );

      if (
        nextIds.length === previous.ids.length ||
        nextIds.length === 0
      ) {
        return previous;
      }

      return {
        scope,
        ids: nextIds,
      };
    });
  }, [scope, pageIdsKey, unavailable]);


  const busy =
    unavailable ||
    isExporting;


  const all =
    ids.length > 0 &&
    selected.length === ids.length;


  const clearSelection = () => {
    setSelection({
      scope,
      ids: [],
    });
  };


  const column = {
    key: "__selection",

    width: "40px",

    header: (
      <input
        type="checkbox"

        aria-label="Select all records on this page"

        checked={all}

        disabled={
          busy ||
          (!ids.length && !staleSelection)
        }

        ref={element => {
          if (element) {
            element.indeterminate =
              (
                selected.length > 0 &&
                !all
              ) ||
              staleSelection;
          }
        }}

        onChange={event => {
          setSelection({
            scope,

            ids: event.target.checked
              ? ids
              : [],
          });
        }}
      />
    ),

    render: row => {
      const id = getId(row);

      return (
        <input
          type="checkbox"

          aria-label={`Select record ${id || ""}`}

          checked={
            !!id &&
            selectedSet.has(id)
          }

          disabled={
            busy ||
            typeof id !== "string" ||
            !id
          }

          onClick={event => {
            event.stopPropagation();
          }}

          onChange={event => {
            setSelection({
              scope,

              ids: event.target.checked
                ? [
                  ...new Set([
                    ...selected,
                    id,
                  ]),
                ]
                : selected.filter(
                  value => value !== id
                ),
            });
          }}
        />
      );
    },
  };


  const runExport = async (
    endpoint,
    key,
    name,
    extraPayload = {}
  ) => {
    if (
      busy ||
      lock.current ||
      !exportIds.length
    ) {
      return false;
    }

    lock.current = true;

    setIsExporting(true);

    try {
      return await exportDataAPI(
        endpoint,

        {
          ...extraPayload,

          [key]: exportIds,
        },

        name
      );

    } finally {
      lock.current = false;

      setIsExporting(false);
    }
  };


  return {
    column,

    runExport,

    exportRows,

    exportIds,

    selectedIds: selected,

    isExporting,

    staleSelection,

    clearSelection,

    disabled:
      busy ||
      !exportIds.length,

    title: staleSelection
      ? "Selected records are no longer on this page. Update your selection."
      : selected.length
        ? "Export selected records"
        : "Export current page",

    label: isExporting
      ? "Exporting..."
      : staleSelection
        ? "Update selection"
        : selected.length
          ? `Export (${selected.length})`
          : "Export",
  };
}