// Writes build/licenses.txt: the license text of every package the server uses.
const fs = require("fs");
const path = require("path");

const backend = path.resolve(__dirname, "..");
const output = path.join(backend, "build", "licenses.txt");
const readJSON = (file) => JSON.parse(fs.readFileSync(file, "utf8"));

/** Finds an installed package the way Node does, from the folder that needs it. */
function findPackage(name, from) {
    for (let folder = from; ; folder = path.dirname(folder)) {
        const candidate = path.join(folder, "node_modules", name);
        if (fs.existsSync(path.join(candidate, "package.json"))) return fs.realpathSync(candidate);
        if (folder === path.dirname(folder)) return null;
    }
}

const packages = new Map();
function addDependencies(folder) {
    const { dependencies = {}, optionalDependencies = {}, peerDependencies = {} } =
        readJSON(path.join(folder, "package.json"));
    for (const name of Object.keys({ ...peerDependencies, ...optionalDependencies, ...dependencies })) {
        const found = findPackage(name, folder);
        if (found == null) {
            if (name in dependencies && !(name in optionalDependencies))
                throw new Error(`${name} is not installed (needed by ${folder}).`);
            continue;
        }
        if (packages.has(found)) continue;
        packages.set(found, readJSON(path.join(found, "package.json")));
        addDependencies(found);
    }
}
addDependencies(backend);

const packagesByText = new Map();
for (const [folder, { name, version, license }] of packages) {
    const files = fs.readdirSync(folder).filter((file) => /^(licen[cs]e|copying|notice)/i.test(file)).sort();
    const text = files.map((file) => fs.readFileSync(path.join(folder, file), "utf8").trim()).join("\n\n")
        || `License: ${typeof license === "string" ? license : license?.type ?? "not stated"}`;
    packagesByText.set(text, [...(packagesByText.get(text) ?? []), `${name}@${version}`]);
}

const sections = [...packagesByText]
    .map(([text, names]) => ({ text, names: names.sort() }))
    .sort((a, b) => a.names[0].localeCompare(b.names[0]))
    .map(({ text, names }) => `${names.map((name) => ` - ${name}`).join("\n")}\n\n${text}\n`);
fs.writeFileSync(output, `The server uses these npm packages:\n\n${sections.join("\n-----------\n\n")}`);
console.log(`Wrote the licenses of ${packages.size} packages.`);
