const fs = require("fs");
const path = require("path");

function getFiles(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(getFiles(file));
    } else {
      if (file.endsWith(".jsx")) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = getFiles("src/pages");
let modifiedCount = 0;

files.forEach((file) => {
  let content = fs.readFileSync(file, "utf8");

  // Remove standard quickSearch debouncers
  const regex1 =
    /useEffect\(\(\) => \{[\s\n]*const timer = setTimeout\(\(\) => setAppliedSearch\(quickSearch\), [0-9]+\);[\s\n]*return \(\) => clearTimeout\(timer\);[\s\n]*\}, \[quickSearch\]\);/g;

  const regex2 =
    /useEffect\(\(\) => \{[\s\S]*?delayDebounceFn = setTimeout[\s\S]*?\}, \[quickSearch\]\);/g;

  let newContent = content.replace(regex1, "");
  newContent = newContent.replace(regex2, "");

  if (content !== newContent) {
    fs.writeFileSync(file, newContent, "utf8");
    console.log(`Modified: ${file}`);
    modifiedCount++;
  }
});

console.log(`Total files modified: ${modifiedCount}`);
