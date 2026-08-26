// dsh-crew-flow expert-hub client bundle (browser half).
//
// Hand-written to the closure contract the DSH module loader expects:
//   window.__ModuleLoader__.load({ id, factory: (require) => { ... } })
// The factory receives a `require` that resolves platform modules the shell
// seeded into the module table (react, react/jsx-runtime, react-dom). It must
// assign `apply` and `inject` to `exports` and return `module.exports`.
//
// This bundle registers one entry into the `sidebar.footer.action` slot: a
// button labelled "专家库" that opens a modal listing the shipped expert
// presets and their descriptions. The expert metadata is static (the presets
// ship with the package); crew membership is managed through the `crew_*`
// host tools, not through this surface.
//
// Build: none. This file is the artifact. Edit it directly; keep it CJS-shaped
// (the module-table factory wraps it in a function that defines `module`/
// `exports` and returns the latter).
//
// Why hand-written instead of tsdown: the tsdown `clientBundle` helper globs
// packages/*/*/package.json inside the DSH monorepo, so an external plugin
// cannot use it. The format here mirrors the helper's emitted output exactly.
window.__ModuleLoader__.load({
	id: "dsh-crew-flow",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		let react_dom = require("react-dom");

		const { useState, useEffect, useCallback, useRef } = react;
		const { jsx, jsxs, Fragment } = react_jsx_runtime;
		const { createPortal } = react_dom;

		//#region expert data (static — mirrors preset/*/preset.yml)
		const EXPERTS = [
			{
				id: "ios-engineer",
				name: "iOS 工程师",
				description: "Swift / SwiftUI / UIKit、Xcode 构建与模拟器调试，遵守 Apple 平台惯例。",
			},
			{
				id: "backend-python",
				name: "后端 Python",
				description: "Python、FastAPI / Django、数据库与 API 设计，注重正确性、安全性与可维护性。",
			},
			{
				id: "web-frontend",
				name: "Web 前端",
				description: "TypeScript、React、CSS，注重性能、可访问性与响应式布局。",
			},
			{
				id: "android-engineer",
				name: "Android 工程师",
				description: "Kotlin、Jetpack Compose、Android 构建与设备调试，遵守 Android 平台惯例。",
			},
			{
				id: "node-engineer",
				name: "Node 工程师",
				description: "Node.js/TypeScript 后端服务、异步与流处理、API 设计与可观测性。",
			},
		];
		//#endregion

		//#region styles (inline — no CSS pipeline without a build step)
		const FOOTER_WRAP_WIDE = {
			display: "flex",
			width: "100%",
			flexBasis: "100%",
			boxSizing: "border-box",
			marginTop: "8px",
			paddingTop: "8px",
			borderTop: "1px solid var(--dsh-border, rgba(0,0,0,0.06))",
		};
		const FOOTER_BTN_WIDE = {
			display: "flex",
			alignItems: "center",
			justifyContent: "flex-start",
			gap: "8px",
			width: "100%",
			boxSizing: "border-box",
			padding: "8px 12px",
			border: "none",
			background: "transparent",
			color: "inherit",
			fontSize: "13px",
			cursor: "pointer",
			borderRadius: "6px",
			whiteSpace: "nowrap",
		};
		const FOOTER_BTN_RAIL = {
			display: "flex",
			alignItems: "center",
			justifyContent: "center",
			width: "36px",
			height: "36px",
			border: "none",
			background: "transparent",
			color: "inherit",
			cursor: "pointer",
			borderRadius: "6px",
		};
		const OVERLAY = {
			position: "fixed",
			inset: "0",
			background: "rgba(0,0,0,0.35)",
			display: "flex",
			alignItems: "flex-start",
			justifyContent: "center",
			paddingTop: "12vh",
			zIndex: "1000",
		};
		const PANEL = {
			width: "480px",
			maxWidth: "calc(100vw - 32px)",
			maxHeight: "76vh",
			overflowY: "auto",
			background: "var(--dsh-bg, #fff)",
			border: "1px solid var(--dsh-border, rgba(0,0,0,0.12))",
			borderRadius: "12px",
			boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
			padding: "0",
		};
		const HEADER = {
			display: "flex",
			alignItems: "center",
			justifyContent: "space-between",
			padding: "16px 20px",
			borderBottom: "1px solid var(--dsh-border, rgba(0,0,0,0.08))",
		};
		const TITLE = { margin: "0", fontSize: "16px", fontWeight: "600" };
		const CLOSE_BTN = {
			border: "none",
			background: "transparent",
			fontSize: "20px",
			lineHeight: "1",
			cursor: "pointer",
			padding: "4px 8px",
			borderRadius: "4px",
			color: "inherit",
		};
		const CARD_LIST = { padding: "8px", display: "flex", flexDirection: "column", gap: "8px" };
		const CARD = {
			padding: "12px 14px",
			border: "1px solid var(--dsh-border, rgba(0,0,0,0.08))",
			borderRadius: "8px",
		};
		const CARD_NAME = { margin: "0 0 4px", fontSize: "14px", fontWeight: "600" };
		const CARD_DESC = { margin: "0 0 8px", fontSize: "13px", opacity: "0.8", lineHeight: "1.5" };
		const CARD_HINT = {
			margin: "0",
			fontSize: "11px",
			opacity: "0.55",
			fontFamily: "ui-monospace, monospace",
		};
		const FOOTNOTE = {
			padding: "12px 20px 16px",
			fontSize: "12px",
			opacity: "0.6",
			borderTop: "1px solid var(--dsh-border, rgba(0,0,0,0.06))",
		};
		//#endregion

		//#region icon
		function icon() {
			return jsxs(
				"svg",
				{
					width: 18,
					height: 18,
					viewBox: "0 0 24 24",
					fill: "none",
					stroke: "currentColor",
					strokeWidth: 2,
					strokeLinecap: "round",
					strokeLinejoin: "round",
					"aria-hidden": "true",
					children: [
						jsx("path", { d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" }),
						jsx("circle", { cx: 9, cy: 7, r: 4 }),
						jsx("path", { d: "M22 21v-2a4 4 0 0 0-3-3.87" }),
						jsx("path", { d: "M16 3.13a4 4 0 0 1 0 7.75" }),
					],
				},
			);
		}
		//#endregion

		//#region modal
		function ExpertHubModal({ onClose }) {
			useEffect(() => {
				const onKey = (e) => { if (e.key === "Escape") onClose(); };
				document.addEventListener("keydown", onKey);
				return () => document.removeEventListener("keydown", onKey);
			}, [onClose]);

			const onOverlay = (e) => { if (e.target === e.currentTarget) onClose(); };

			return jsxs("div", {
				style: OVERLAY,
				onClick: onOverlay,
				role: "presentation",
				children: [
					jsxs("div", {
						style: PANEL,
						role: "dialog",
						"aria-modal": "true",
						"aria-label": "专家库",
						children: [
							jsxs("div", {
								style: HEADER,
								children: [
									jsx("h2", { style: TITLE, children: "专家库" }),
									jsx("button", {
										style: CLOSE_BTN,
										onClick: onClose,
										"aria-label": "关闭",
										children: "✕",
									}),
								],
							}),
							jsx("div", {
								style: CARD_LIST,
								children: EXPERTS.map((expert) =>
									jsxs("div", {
										style: CARD,
										children: [
											jsx("h3", { style: CARD_NAME, children: expert.name }),
											jsx("p", { style: CARD_DESC, children: expert.description }),
											jsx("p", { style: CARD_HINT, children: "crew_add " + expert.id }),
										],
									}, expert.id),
								),
							}),
							jsx("p", {
								style: FOOTNOTE,
								children: "在专家会话中用 crew_add / crew_list / crew_remove 管理项目团队；用 expert_memory_* 读写该专家的记忆 wiki。",
							}),
						],
					}),
				],
			});
		}
		//#endregion

		//#region footer action
		function ExpertHubAction({ wide }) {
			const [open, setOpen] = useState(false);
			const onClose = useCallback(() => setOpen(false), []);
			const wrapRef = useRef(null);

			// 保证展开态下独占一行：把 sidebar 的 footerActions 容器改成纵向
			//（默认是 display:flex 横向，会把"专家库"挤到余额/今日右侧）。
			// 用 DOM 方式找 [data-slot="sidebar.footer.action"] 的父级（即 footerActions），
			// 不依赖 CSS Modules 的哈希类名，折叠态（wide=false）时还原。
			useEffect(() => {
				if (!wide) return;
				const el = wrapRef.current;
				if (!el) return;
				const slot = el.closest('[data-slot="sidebar.footer.action"]');
				const container = slot ? slot.parentElement : null;
				if (!container) return;
				const prev = {
					display: container.style.display,
					flexDirection: container.style.flexDirection,
					alignItems: container.style.alignItems,
					width: container.style.width,
					gap: container.style.gap,
				};
				container.style.display = "flex";
				container.style.flexDirection = "column";
				container.style.alignItems = "stretch";
				container.style.width = "100%";
				container.style.gap = "4px";
				return () => {
					container.style.display = prev.display;
					container.style.flexDirection = prev.flexDirection;
					container.style.alignItems = prev.alignItems;
					container.style.width = prev.width;
					container.style.gap = prev.gap;
				};
			}, [wide]);

			const label = "专家库";
			const button = wide
				? jsx("div", {
					ref: wrapRef,
					style: FOOTER_WRAP_WIDE,
					children: jsxs("button", {
						style: FOOTER_BTN_WIDE,
						onClick: () => setOpen(true),
						"aria-label": label,
						children: [icon(), label],
					}),
				})
				: jsx("button", {
					style: FOOTER_BTN_RAIL,
					onClick: () => setOpen(true),
					"aria-label": label,
					title: label,
					children: icon(),
				});

			return jsxs(Fragment, {
				children: [
					button,
					open ? createPortal(jsx(ExpertHubModal, { onClose }), document.body) : null,
				],
			});
		}
		//#endregion

	//#region apply
	// Service names the browser half waits on (the module-table `inject`).
	// `slots` is the UI slot registry service — same as ui-brand-official.
	const inject = ["slots"];

	// The `sidebar.footer.action` slot is DECLARED by ui-sidebar (another
	// package), so registration must go through `ctx.slots.inject(slotName,
	// factory)`: it waits for the declaring plugin's entry, then runs the
	// factory whose return value is the registration. A bare
	// `ctx.slots.register(...)` would race the slot declaration.
	function apply(ctx) {
		ctx.slots.inject("sidebar.footer.action", () =>
			ctx.slots.register(
				{ name: "sidebar.footer.action", id: "expert-hub" },
				ExpertHubAction,
			),
		);
	}
	//#endregion

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map
