import { resolve } from "node:path";
import {
	API_PATH,
	EXCEPTION_KIND,
	EXCEPTION_SUBJECT,
	EXCEPTION_VIEW,
	JOURNAL_KIND,
	PAYMENT_STATUS,
	type TExceptionPageWire,
	type TExceptionWire,
	type TJournalSummaryWire,
	type TPage,
	type TPaymentPageWire,
	type TWorkbench,
	withQuery,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { expect, test } from "@playwright/test";
import { PARAM, ROUTE } from "../../web/src/app/routes";
import { EXCEPTIONS_MESSAGE } from "../../web/src/messages/exceptions/message";
import { JOURNALS_MESSAGE } from "../../web/src/messages/journals/message";
import { PAYMENTS_MESSAGE } from "../../web/src/messages/payments/message";
import { REPORTS_MESSAGE } from "../../web/src/messages/reports/message";
import { WORKBENCH_MESSAGE } from "../../web/src/messages/workbench/message";
import { getJson, settle, windowAdjustedLine } from "./support";

const OUT = resolve(__dirname, "..", "..", "docs", "screenshots");
const SHOT = {
	WORKBENCH: "01-reconciliation-workbench.png",
	EXCEPTIONS: "02-exceptions-inbox.png",
	JOURNALS: "03-journal-explorer.png",
	REPORTS: "04-cash-and-fee-reports.png",
	PAYMENTS: "05-payments-and-webhooks.png",
} as const;
const SURCHARGED_BATCH = "QRS-20261005-01";
const EXCEPTION_PAGE = 200;
const WINDOW_EXPLANATION = /gap is explained by/;

const shot = (name: string): string => resolve(OUT, name);

const isShortPaidMatch = (row: TExceptionWire): boolean =>
	row.kind === EXCEPTION_KIND.AMOUNT_MISMATCH && row.subjectType === EXCEPTION_SUBJECT.MATCH_GROUP;

test("workbench with a batch settlement explained by subset-sum", async ({
	page,
	request,
}): Promise<void> => {
	const workbench = await getJson<TWorkbench>(request, API_PATH.WORKBENCH);
	const line = windowAdjustedLine(workbench);
	await page.goto(withQuery(ROUTE.WORKBENCH, { [PARAM.STATE]: line.state, [PARAM.LINE]: line.id }));
	await expect(page.getByRole("heading", { name: WORKBENCH_MESSAGE.TITLE })).toBeVisible();
	await expect(page.getByText(WINDOW_EXPLANATION)).toBeVisible();
	await settle(page);
	await page.screenshot({ path: shot(SHOT.WORKBENCH) });
});

test("exceptions inbox resolving a short-paid settlement", async ({ page, request }): Promise<void> => {
	const exceptions = await getJson<TExceptionPageWire>(
		request,
		withQuery(API_PATH.EXCEPTIONS, { view: EXCEPTION_VIEW.ACTIVE, limit: EXCEPTION_PAGE }),
	);
	const target = A.find(exceptions.items, isShortPaidMatch);
	await page.goto(withQuery(ROUTE.EXCEPTIONS, { [PARAM.ID]: target?.id }));
	await expect(page.getByText(EXCEPTIONS_MESSAGE.PREVIEW)).toBeVisible();
	await settle(page);
	await page.screenshot({ path: shot(SHOT.EXCEPTIONS) });
});

test("journal explorer on a settlement batch with a fee variance", async ({
	page,
	request,
}): Promise<void> => {
	const journals = await getJson<TPage<TJournalSummaryWire>>(
		request,
		withQuery(API_PATH.JOURNALS, { kind: JOURNAL_KIND.SETTLEMENT_BATCH, q: SURCHARGED_BATCH }),
	);
	const journal = A.head(journals.items);
	await page.goto(
		withQuery(ROUTE.JOURNALS, { [PARAM.KIND]: JOURNAL_KIND.SETTLEMENT_BATCH, [PARAM.ID]: journal?.id }),
	);
	await expect(page.getByText(JOURNALS_MESSAGE.BALANCED)).toBeVisible();
	await settle(page);
	await page.screenshot({ path: shot(SHOT.JOURNALS) });
});

test("reports with daily cash position and fee analysis", async ({ page }): Promise<void> => {
	await page.goto(ROUTE.REPORTS);
	await expect(page.getByRole("img", { name: REPORTS_MESSAGE.CHART_LABEL })).toBeVisible();
	await expect(page.getByText(REPORTS_MESSAGE.FEES_TITLE)).toBeVisible();
	await settle(page);
	await page.screenshot({ path: shot(SHOT.REPORTS) });
});

test("payments with an out-of-order refund and webhook security", async ({
	page,
	request,
}): Promise<void> => {
	const intents = await getJson<TPaymentPageWire>(
		request,
		withQuery(API_PATH.PAYMENTS, { status: PAYMENT_STATUS.REFUNDED }),
	);
	const intent = A.head(intents.items);
	await page.goto(
		withQuery(ROUTE.PAYMENTS, { [PARAM.STATUS]: PAYMENT_STATUS.REFUNDED, [PARAM.ID]: intent?.id }),
	);
	await expect(page.getByText(PAYMENTS_MESSAGE.TIMELINE)).toBeVisible();
	await settle(page);
	await page.screenshot({ path: shot(SHOT.PAYMENTS) });
});
