import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createLogger, LOG_LEVEL, RUNTIME_ENV, SERVICE } from "@lr/shared";
import { A } from "@mobily/ts-belt";
import { sampleFiles, type TTextFile } from "../files";
import { buildPlan } from "../plan";

const ROOT = resolve(import.meta.dirname, "..", "..", "..");
const OUT = resolve(ROOT, "samples");
const SAMPLES_EVENT = { WRITTEN: "simulator.samples_written" } as const;

const main = (): void => {
	const logger = createLogger({
		service: SERVICE.SIMULATOR,
		env: RUNTIME_ENV.DEVELOPMENT,
		level: LOG_LEVEL.INFO,
	});
	const files = sampleFiles(buildPlan());
	mkdirSync(OUT, { recursive: true });
	A.forEach(files, (file: TTextFile): void => writeFileSync(resolve(OUT, file.fileName), file.content));
	logger.info(SAMPLES_EVENT.WRITTEN, { directory: OUT, files: A.length(files) });
};

main();
