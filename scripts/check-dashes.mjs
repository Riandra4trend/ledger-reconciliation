import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative } from "node:path";

const ROOT = process.cwd();
const SKIP_DIRECTORIES = new Set([
	".git",
	"node_modules",
	"dist",
	".data",
	"coverage",
	"test-results",
	"playwright-report",
]);
const BINARY_EXTENSIONS = new Set([
	".png",
	".jpg",
	".jpeg",
	".gif",
	".ico",
	".woff",
	".woff2",
	".tar",
	".gz",
	".zip",
	".pdf",
]);
const FORBIDDEN = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`);
const NEWLINE = /\r?\n/;

const walk = (directory) =>
	readdirSync(directory).flatMap((name) => {
		const path = join(directory, name);
		if (statSync(path).isDirectory()) {
			return SKIP_DIRECTORIES.has(name) ? [] : walk(path);
		}
		return BINARY_EXTENSIONS.has(extname(name).toLowerCase()) ? [] : [path];
	});

const findings = walk(ROOT).flatMap((path) =>
	readFileSync(path, "utf8")
		.split(NEWLINE)
		.flatMap((line, index) => (FORBIDDEN.test(line) ? [`${relative(ROOT, path)}:${index + 1}`] : [])),
);

if (findings.length > 0) {
	console.error("En or em dashes found (rewrite the sentence with ordinary punctuation):");
	console.error(findings.join("\n"));
	process.exit(1);
}
console.log("No en or em dashes found.");
