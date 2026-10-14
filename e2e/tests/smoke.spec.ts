import {
	API_PATH,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	EXCEPTION_VIEW,
	LINE_STATE,
	type TExceptionPageWire,
	type TExceptionWire,
	type TWorkbench,
	type TWorkbenchLine,
	withQuery,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { type ConsoleMessage, expect, test } from "@playwright/test";
import { PARAM, ROUTE } from "../../web/src/app/routes";
import { EXCEPTIONS_MESSAGE } from "../../web/src/messages/exceptions/message";
import { IMPORTS_MESSAGE } from "../../web/src/messages/imports/message";
import { JOURNALS_MESSAGE } from "../../web/src/messages/journals/message";
import { PAYMENTS_MESSAGE } from "../../web/src/messages/payments/message";
import { REPORTS_MESSAGE } from "../../web/src/messages/reports/message";
import { WORKBENCH_MESSAGE } from "../../web/src/messages/workbench/message";
import { getJson } from "./support";

type TPageCheck = {
	readonly path: string;
	readonly heading: string;
};

const PAGES: ReadonlyArray<TPageCheck> = [
	{ path: ROUTE.WORKBENCH, heading: WORKBENCH_MESSAGE.TITLE },
	{ path: ROUTE.EXCEPTIONS, heading: EXCEPTIONS_MESSAGE.TITLE },
	{ path: ROUTE.JOURNALS, heading: JOURNALS_MESSAGE.TITLE },
	{ path: ROUTE.REPORTS, heading: REPORTS_MESSAGE.TITLE },
	{ path: ROUTE.PAYMENTS, heading: PAYMENTS_MESSAGE.TITLE },
	{ path: ROUTE.IMPORTS, heading: IMPORTS_MESSAGE.TITLE },
];
const CONSOLE_ERROR = "error";
const MOBILE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } as const;

test("every page renders without console errors", async ({ page }): Promise<void> => {
	let errors: ReadonlyArray<string> = [];
	page.on("console", (message: ConsoleMessage): void => {
		if (message.type() === CONSOLE_ERROR) {
			errors = A.append(errors, message.text());
		}
	});
	for (const check of PAGES) {
		await page.goto(check.path);
		await expect(page.getByRole("heading", { level: 1, name: check.heading })).toBeVisible();
	}
	expect(errors).toEqual([]);
});

test("a person confirms a suggestion and the receipt journal appears", async ({
	page,
	request,
}): Promise<void> => {
	const before = await getJson<TWorkbench>(request, API_PATH.WORKBENCH);
	const suggested = A.find(
		before.lines,
		(line: TWorkbenchLine): boolean => line.state === LINE_STATE.SUGGESTED,
	);
	await page.goto(withQuery(ROUTE.WORKBENCH, { [PARAM.LINE]: suggested?.id }));
	await page.getByRole("button", { name: WORKBENCH_MESSAGE.CONFIRM }).click();
	await expect(page.getByText(WORKBENCH_MESSAGE.POSTED)).toBeVisible();
	const after = await getJson<TWorkbench>(request, API_PATH.WORKBENCH);
	const confirmed = A.find(after.lines, (line: TWorkbenchLine): boolean => line.id === suggested?.id);
	expect(confirmed?.state).toBe(LINE_STATE.MATCHED);
});

test("resolving an exception posts the previewed journal", async ({ page, request }): Promise<void> => {
	const exceptions = await getJson<TExceptionPageWire>(
		request,
		withQuery(API_PATH.EXCEPTIONS, { view: EXCEPTION_VIEW.ACTIVE, kind: EXCEPTION_KIND.UNMATCHED }),
	);
	const target = A.find(
		exceptions.items,
		(row: TExceptionWire): boolean => row.subjectType === EXCEPTION_SUBJECT.STATEMENT_LINE,
	);
	await page.goto(
		withQuery(ROUTE.EXCEPTIONS, { [PARAM.KIND]: EXCEPTION_KIND.UNMATCHED, [PARAM.ID]: target?.id }),
	);
	await page.getByRole("button", { name: EXCEPTIONS_MESSAGE.RESOLVE }).click();
	await expect(page.getByText(EXCEPTIONS_MESSAGE.VIEW_JOURNAL)).toBeVisible();
});

test("the mobile layout keeps every page inside the viewport", async ({ browser }): Promise<void> => {
	const context = await browser.newContext(MOBILE);
	const page = await context.newPage();
	for (const check of PAGES) {
		await page.goto(check.path);
		await page.waitForLoadState("networkidle");
		const overflow = await page.evaluate(
			(): number => document.documentElement.scrollWidth - window.innerWidth,
		);
		expect(overflow, check.path).toBeLessThanOrEqual(0);
	}
	await context.close();
});
