// Keep the documented entry points, using one manifest and one source for the library.
if (process.argv.includes("--install")) await import("./research/install.js");
else await import("./research/publish.js");
