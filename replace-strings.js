const fs = require('fs');
const path = require('path');

const REPLACEMENTS = [
    { from: /TrungMeister/g, to: 'TrungMeister' },
    { from: /tiếng Trung/g, to: 'tiếng Trung' },
    { from: /Tiếng Trung/g, to: 'Tiếng Trung' },
    { from: /Trung/g, to: 'Trung' },
    { from: /trung/g, to: 'trung' },
    { from: /Chinese/g, to: 'Chinese' },
    { from: /chinese/g, to: 'chinese' },
    { from: /zh-TW/g, to: 'zh-TW' }
];

function walk(dir) {
    let results = [];
    const list = fs.readdirSync(dir);
    list.forEach(function(file) {
        if (file === 'node_modules' || file === '.git' || file === 'codex_accounts.json') return;
        file = path.join(dir, file);
        const stat = fs.statSync(file);
        if (stat && stat.isDirectory()) { 
            results = results.concat(walk(file));
        } else { 
            if (file.endsWith('.js') || file.endsWith('.html') || file.endsWith('.json') || file.endsWith('.css')) {
                results.push(file);
            }
        }
    });
    return results;
}

const files = walk(__dirname);

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let original = content;
    
    REPLACEMENTS.forEach(rule => {
        content = content.replace(rule.from, rule.to);
    });
    
    if (content !== original) {
        fs.writeFileSync(file, content, 'utf8');
        console.log(`Updated: ${file}`);
    }
});
console.log('All done!');
