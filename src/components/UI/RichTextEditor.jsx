import React, { useRef, useMemo } from 'react';
import JoditEditor from 'jodit-react';
import styles from "./richTextEditor.module.css"; // Keep importing to avoid breaking existing classes if used as wrapper

const RichTextEditor = ({ value, onChange, placeholder = "Enter description..." }) => {
  const editor = useRef(null);

  const config = useMemo(() => ({
    readonly: false,
    placeholder: placeholder || 'Start typing...',
    enableDragAndDropFileToEditor: true,
    uploader: {
      insertImageAsBase64URI: true
    },
    minHeight: 250,
  }), [placeholder]);

  return (
    <div className={styles.rteContainer} style={{ border: 'none', padding: 0 }}>
      <JoditEditor
        ref={editor}
        value={value || ""}
        config={config}
        tabIndex={1}
        onBlur={newContent => onChange(newContent)}
        onChange={newContent => {}}
      />
    </div>
  );
};

export default RichTextEditor;
