import { Menu, X } from "lucide-react";
import { type FC, type ReactElement, useState } from "react";
import { Outlet } from "react-router";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { BrandMark } from "./brand-mark";
import { Sidebar } from "./sidebar";

export const AppShell: FC = (): ReactElement => {
	const [open, setOpen] = useState(false);
	return (
		<div className="min-h-dvh bg-paper lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
			<aside className="sticky top-0 hidden h-dvh lg:block">
				<Sidebar />
			</aside>
			<header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 text-white lg:hidden">
				<div className="flex items-center gap-2">
					<BrandMark />
					<span className="text-sm font-semibold">{COMMON_MESSAGE.APP_NAME}</span>
				</div>
				<button
					type="button"
					aria-label={COMMON_MESSAGE.MENU}
					aria-expanded={open}
					onClick={(): void => setOpen(true)}
					className="rounded-md p-2 hover:bg-white/10"
				>
					<Menu aria-hidden size={20} />
				</button>
			</header>
			{open ? (
				<div className="fixed inset-0 z-40 lg:hidden">
					<button
						type="button"
						aria-label={COMMON_MESSAGE.CLOSE}
						className="absolute inset-0 bg-ink/50"
						onClick={(): void => setOpen(false)}
					/>
					<div className="absolute inset-y-0 left-0 w-72 max-w-[85vw] shadow-panel">
						<button
							type="button"
							aria-label={COMMON_MESSAGE.CLOSE}
							onClick={(): void => setOpen(false)}
							className="absolute top-3 right-3 z-10 rounded-md p-1.5 text-white hover:bg-white/10"
						>
							<X aria-hidden size={18} />
						</button>
						<Sidebar onNavigate={(): void => setOpen(false)} />
					</div>
				</div>
			) : null}
			<main className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
				<Outlet />
			</main>
		</div>
	);
};
