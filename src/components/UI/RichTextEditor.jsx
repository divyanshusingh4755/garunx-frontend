import React, { useRef, useEffect } from "react";
import { Bold, Type, List, ListOrdered } from "lucide-react";
import styles from "./richTextEditor.module.css";

const RichTextEditor = ({ value, onChange, placeholder = "Enter description..." }) => {
  const editorRef = useRef(null);

  // Initialize content once on mount or when value becomes available initially
  useEffect(() => {
    if (editorRef.current && value !== undefined) {
      // If parent force-clears (value is empty), clear the editor
      if (!value) {
        if (editorRef.current.innerHTML !== "" && editorRef.current.innerHTML !== "<br>") {
          editorRef.current.innerHTML = "";
        }
      } 
      // Initialize content only if it's currently empty to avoid jumping cursor
      else if (!editorRef.current.innerHTML || editorRef.current.innerHTML === "<br>") {
        editorRef.current.innerHTML = value;
      }
    }
  }, [value]);

  const handleInput = (e) => {
    const html = e.currentTarget.innerHTML;
    onChange(html);
  };

  const execCommand = (command, value = null) => {
    document.execCommand(command, false, value);
    // Trigger change after command
    if (editorRef.current) {
        onChange(editorRef.current.innerHTML);
    }
  };

  return (
    <div className={styles.rteContainer}>
      <div className={styles.rteToolbar}>
        <button 
          type="button" 
          onClick={() => execCommand('formatBlock', 'h3')} 
          title="Heading"
        >
          <Type size={16} />
        </button>
        <button 
          type="button" 
          onClick={() => execCommand('bold')} 
          title="Bold"
        >
          <Bold size={16} />
        </button>
        <button 
          type="button" 
          onClick={() => execCommand('insertUnorderedList')} 
          title="Bullet List"
        >
          <List size={16} />
        </button>
        <button 
          type="button" 
          onClick={() => execCommand('insertOrderedList')} 
          title="Numbered List"
        >
          <ListOrdered size={16} />
        </button>
      </div>
      <div 
        ref={editorRef}
        className={styles.rteEditor}
        contentEditable
        onInput={handleInput}
        onBlur={handleInput}
        placeholder={placeholder}
      />
    </div>
  );
};

export default RichTextEditor;
