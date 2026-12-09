const fs = require('fs');
const path = require('path');

function getFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(getFiles(file));
    } else {
      if (file.endsWith('.jsx')) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = getFiles('src/pages');
let modifiedCount = 0;

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');

  // Find the exact line: onChange={(e) => setQuickSearch(e.target.value)}
  // and append onKeyDown
  
  if (content.includes('onChange={(e) => setQuickSearch(e.target.value)}') && !content.includes('onKeyDown={(e) => {')) {
    
    // Some files use setAppliedSearch, some use setAppliedFilters
    let setLogic = ``;
    if (content.includes('setAppliedFilters')) {
      setLogic = `setAppliedFilters((prev) => ({ ...prev, search: quickSearch }));\n                  if (typeof setTempFilters === 'function') setTempFilters((prev) => ({ ...prev, search: quickSearch }));\n                  if (typeof setPage === 'function') setPage(1);\n                  if (typeof setCurrentPage === 'function') setCurrentPage(1);`;
    } else if (content.includes('setAppliedSearch')) {
      setLogic = `setAppliedSearch(quickSearch);\n                  if (typeof setPage === 'function') setPage(1);\n                  if (typeof setCurrentPage === 'function') setCurrentPage(1);`;
    }
    
    if (setLogic !== '') {
      const targetStr = `onChange={(e) => setQuickSearch(e.target.value)}`;
      const replacementStr = `onChange={(e) => setQuickSearch(e.target.value)}\n              onKeyDown={(e) => {\n                if (e.key === "Enter") {\n                  ${setLogic}\n                }\n              }}`;
      
      const newContent = content.replace(targetStr, replacementStr);
      if (newContent !== content) {
        fs.writeFileSync(file, newContent, 'utf8');
        console.log(`Modified: ${file}`);
        modifiedCount++;
      }
    }
  }
});

console.log(`Total files modified: ${modifiedCount}`);
