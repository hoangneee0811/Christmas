// Dùng bộ phân tích Acorn có sẵn trong Node, không cài npm hay thư viện web mới.
const fs = require('node:fs');
const vm = require('node:vm');
let parse;
try {
    ({parse} = require('internal/deps/acorn/acorn/dist/acorn'));
} catch (_) {
    throw new Error('Cần Node có Acorn tích hợp, chạy với --expose-internals (đã thử Node 23).');
}
const input = JSON.parse(fs.readFileSync(0,'utf8'));
const sandbox = {window:{location:{search:''}},location:{hostname:'localhost'},URLSearchParams};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync('js/config.js','utf8') + '\nthis.giftConfig = GIFTS;', sandbox);
const giftConfig = sandbox.giftConfig;
function bindings(node) {
    if (!node) return [];
    if (node.type === 'Identifier') return [node.name];
    if (node.type === 'RestElement') return bindings(node.argument);
    if (node.type === 'AssignmentPattern') return bindings(node.left);
    if (node.type === 'ArrayPattern') return node.elements.flatMap(bindings);
    if (node.type === 'ObjectPattern') return node.properties.flatMap(p => bindings(p.value || p.argument));
    throw new Error('Kiểu khai báo chưa hỗ trợ: ' + node.type);
}
function walk(node, callback) {
    if (!node || typeof node !== 'object') return;
    if (node.type) callback(node);
    for (const value of Object.values(node)) {
        if (Array.isArray(value)) value.forEach(v => walk(v,callback));
        else if (value && typeof value === 'object') walk(value,callback);
    }
}
function choices(node) {
    if (node.type === 'Identifier' && node.name === 'i') return [...new Set(giftConfig.map(g => g.hop))];
    if (node.type === 'MemberExpression' && node.object.name === 'cfg' && !node.computed) {
        return giftConfig.map(g => g[node.property.name]);
    }
    throw new Error('Không thể xác minh đường dẫn động: ' + JSON.stringify(node));
}
const output = [];
for (const file of input.files) {
    const worker = /hand-worker(?:-classic)?\.js$/.test(file);
    const source = fs.readFileSync(file,'utf8');
    const ast = parse(source,{ecmaVersion:'latest',sourceType:file.endsWith('/hand-worker.js')?'module':'script',locations:true});
    const declarations = [];
    for (const node of ast.body) {
        if (node.type === 'VariableDeclaration') for (const d of node.declarations) {
            declarations.push(...bindings(d.id).map(name => ({name,line:d.loc.start.line})));
        }
        if (['FunctionDeclaration','ClassDeclaration'].includes(node.type) && node.id) {
            declarations.push({name:node.id.name,line:node.loc.start.line});
        }
    }
    const paths = [];
    walk(ast,node => {
        if (node.type === 'Literal' && typeof node.value === 'string' && /^(?:assets\/|js\/|(?:santa_sleigh|gifts)\.png$)/.test(node.value)) paths.push(node.value);
        if (node.type === 'TemplateLiteral' && node.quasis[0].value.cooked.startsWith('assets/')) {
            let values = [node.quasis[0].value.cooked];
            node.expressions.forEach((e,i) => {
                values = values.flatMap(prefix => choices(e).map(value => prefix + value + node.quasis[i+1].value.cooked));
            });
            paths.push(...values);
        }
    });
    output.push({file,worker,declarations,paths:[...new Set(paths)]});
}
new vm.Script(input.classic.map(f => fs.readFileSync(f,'utf8')).join('\n'));
console.log(JSON.stringify(output));
