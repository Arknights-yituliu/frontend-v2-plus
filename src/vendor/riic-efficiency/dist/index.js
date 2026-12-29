//#region src/utils/operatorProgression.ts
var e = /* @__PURE__ */ new Set(["processing", "training"]);
function t(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function n(e) {
	return e === 2 ? 2 : +(e === 1);
}
function r(e) {
	return Math.max(1, Math.min(90, Math.round(e)));
}
function i(e, t) {
	return `${e}-${t}`;
}
function a(e, t) {
	return e === "elite" ? `精${t}` : `${t}级`;
}
function o(e, t) {
	let n = t.unlock.type === "level" ? "level" : "elite", r = Number(t.unlock.value);
	if (Number.isInteger(r)) return {
		key: i(n, r),
		type: n,
		value: r,
		label: a(n, r),
		facilities: [e.room]
	};
}
function s(e) {
	return (e?.chains ?? []).filter((e) => e.room === "dormitory").flatMap((e) => {
		let t = e.stages.find((e) => e.effects.some((e) => e.stat !== "moodRecover")), n = t ? o(e, t) : void 0;
		return n ? [n] : [];
	});
}
function c(e, r = "") {
	if (!t(e)) return;
	let i = typeof e.id == "string" ? e.id : r, a = typeof e.name == "string" ? e.name : "", o = Number(e.elite), s = Number(e.level);
	if (!(!i || !a || !Number.isInteger(o) || o < 0 || o > 2 || !Number.isInteger(s) || s < 0 || s > 90 || typeof e.own != "boolean")) return {
		id: i,
		name: a,
		elite: n(o),
		level: Math.max(1, s),
		owned: e.own
	};
}
function l(e, t = {}) {
	if (!Array.isArray(e) || e.length === 0) throw Error("练度 JSON 必须是非空数组");
	let n = /* @__PURE__ */ new Map();
	for (let t of e) {
		let e = c(t);
		if (!e) throw Error("练度 JSON 包含无效干员记录");
		if (n.has(e.id)) throw Error("练度 JSON 包含重复干员 ID");
		n.set(e.id, e);
	}
	let r = new Map(n);
	for (let [e, i] of Object.entries(t)) {
		let t = n.get(e);
		if (!t) continue;
		r.delete(e);
		let a = r.get(i);
		(!a || t.owned && (!a.owned || m(t, a))) && r.set(i, {
			...t,
			id: i,
			name: n.get(i)?.name ?? t.name
		});
	}
	return [...r.values()];
}
function u(e) {
	return Object.fromEntries(Object.entries(e).map(([e, t]) => [e, { ...t }]));
}
function d(e) {
	if (!e) return [];
	let t = /* @__PURE__ */ new Map();
	return e.chains.forEach((e) => {
		e.stages.forEach((n) => {
			let r = n.unlock.type === "level" ? "level" : "elite", o = Number(n.unlock.value);
			if (!Number.isInteger(o)) return;
			let s = i(r, o), c = t.get(s) ?? {
				key: s,
				type: r,
				value: o,
				label: a(r, o),
				facilities: []
			};
			c.facilities.includes(e.room) || c.facilities.push(e.room), t.set(s, c);
		});
	}), [...t.values()].sort((e, t) => e.type === t.type ? e.value - t.value : e.type === "elite" ? -1 : 1);
}
function f(e, t) {
	return t.type === "elite" ? e.elite >= t.value : e.level >= t.value;
}
function p(e, t) {
	return t.every((t) => f(e, t));
}
function m(e, t) {
	return e.elite > t.elite || e.elite === t.elite && e.level > t.level;
}
function h(e) {
	if (e.length === 0) return {
		elite: 0,
		level: 1
	};
	let t = e.filter((e) => e.type === "elite"), r = e.filter((e) => e.type === "level");
	return {
		elite: n(Math.max(0, ...t.map((e) => e.value))),
		level: Math.max(1, ...r.map((e) => e.value))
	};
}
function g(t, n, r = 0, i = !1) {
	if (n === "meeting") {
		let e = d(t).filter((e) => e.facilities.includes(n));
		return {
			elite: r,
			level: Math.max(1, ...e.filter((e) => e.type === "level").map((e) => e.value))
		};
	}
	return n === "dormitory" ? h((i ? d(t) : s(t)).filter((e) => e.facilities.includes(n))) : e.has(n) ? {
		elite: 0,
		level: 1
	} : h(d(t).filter((e) => e.facilities.includes(n)));
}
function _(e) {
	let t = d(e).filter((e) => e.type === "elite");
	return n(Math.max(0, ...t.map((e) => e.value)));
}
function v(e) {
	let t = e.profile?.entries[e.operatorId], i = e.operatorId === "char_272_strong" && e.facility === "trading", a = i ? {
		elite: 0,
		level: 1
	} : g(e.operatorSkillFile, e.facility, e.maxEliteLevel, e.dormitoryDefaultIncludesMoodRecovery), o = e.manualElite === void 0 ? void 0 : n(e.manualElite), s = e.manualLevel === void 0 ? void 0 : r(e.manualLevel), c = o !== void 0 || s !== void 0, l = t?.elite ?? a.elite, u = t?.level ?? a.level, d = {
		elite: o ?? l,
		level: s ?? u,
		owned: t?.owned ?? !e.profile
	};
	if (e.treatSkillsAsUnlocked) {
		let n = i ? a : g(e.operatorSkillFile, e.facility, e.maxEliteLevel, e.dormitoryDefaultIncludesMoodRecovery);
		return {
			elite: o ?? Math.max(l, n.elite),
			level: s ?? Math.max(u, n.level),
			owned: d.owned,
			upgraded: t ? m({
				elite: o ?? n.elite,
				level: s ?? n.level
			}, t) : d.elite < n.elite || d.level < n.level
		};
	}
	return t && !t.owned && !c ? {
		...a,
		owned: !1,
		upgraded: !0
	} : {
		...d,
		upgraded: !c && !t
	};
}
function y(e) {
	return d(e);
}
function b(e) {
	if (e <= 2) return [{
		key: "level-1",
		type: "level",
		value: 1,
		label: "1级",
		facilities: []
	}, {
		key: "level-30",
		type: "level",
		value: 30,
		label: "30级",
		facilities: []
	}];
	let t = e === 3 ? 1 : 2;
	return Array.from({ length: t + 1 }, (e, t) => ({
		key: `elite-${t}`,
		type: "elite",
		value: t,
		label: a("elite", t),
		facilities: []
	}));
}
function x(e, t, n) {
	let r = d(e).filter((e) => e.facilities.includes(t)).filter((e) => {
		if (e.type === "level") return e.value === 30;
		if (n <= 2) return e.value === 0;
		let t = n === 3 ? 1 : 2;
		return e.value <= t;
	});
	if (r.length === 0) return [];
	let i = b(n), a = i[0], o = /* @__PURE__ */ new Map();
	return a && o.set(a.key, { ...a }), r.forEach((e) => {
		let t = n <= 2 && e.type === "elite" ? i[0] : n <= 2 && e.type === "level" ? i[1] : e;
		t && o.set(t.key, {
			...t,
			facilities: [...e.facilities]
		});
	}), [...o.values()].sort((e, t) => e.type === t.type ? e.value - t.value : e.type === "elite" ? -1 : 1);
}
function S(e, t) {
	return f(e, t);
}
function ee(e, t, n) {
	return p(e, d(t).filter((e) => e.facilities.includes(n)));
}
//#endregion
//#region src/types/schedule.ts
var C = {
	core: ["trading", "manufacture"],
	functional: [
		"meeting",
		"processing",
		"hire",
		"training",
		"recycle"
	],
	dormitory: "dormitory"
}, w = [C.core, [...C.functional, C.dormitory]], T = [
	"control",
	...w[0],
	"power",
	...w[1]
];
//#endregion
//#region src/utils/efficiency/catalog.ts
function te(e) {
	return e ? e.split(/\r?\n/).slice(1).join("").split(/[、,，]/).map((e) => e.trim()).filter(Boolean) : [];
}
function ne(e) {
	return Object.fromEntries(Object.entries(e).map(([e, t]) => [e, {
		...t,
		members: t.members?.length ? [...t.members] : te(t.definition)
	}]));
}
function re(e) {
	return e ? e.chains.flatMap((e) => e.stages.map((e) => e.name)) : [];
}
function ie(e, t) {
	let n = {};
	return e.forEach((e) => {
		n[e.name] = {
			id: e.id,
			name: e.name,
			maxEliteLevel: ae(e.rarity ?? 0),
			rarity: e.rarity ?? 0,
			skillFile: e,
			skillNames: re(e)
		};
	}), {
		operators: n,
		terms: ne(t)
	};
}
function ae(e) {
	return e >= 4 ? 2 : +(e === 3);
}
function oe(e, t) {
	return e.operators[t];
}
function se(e, t) {
	return t ? e.terms[t]?.members ?? [] : [];
}
function ce(e, t, n) {
	return se(e, t).includes(n);
}
//#endregion
//#region src/utils/specialOperators.ts
var le = /^\d+(?:\.\d+)?%$/;
function ue(e) {
	if (le.test(e.trim())) return Number(e.trim().slice(0, -1));
}
function de(e) {
	return ue(e) !== void 0;
}
function fe(e) {
	return "operators" in e && "terms" in e;
}
function pe(e, t) {
	let n = e.trim(), r = fe(t);
	if (r && Object.hasOwn(t.operators, n)) return [];
	let i = r ? t.terms : t;
	return Object.entries(i).filter(([e, t]) => e === n || t.name === n && (r || !t.members?.includes(n)));
}
function me(e, t) {
	return pe(e, t).map(([e]) => e);
}
function he(e, t) {
	return pe(e, t).length > 0;
}
function ge(e, t = {}) {
	return de(e) || he(e, t);
}
function _e(e, t) {
	let n = e.trim();
	if (de(n)) return n;
	let r = pe(n, t)[0]?.[1].name;
	if (r) return Array.from(r).slice(0, 2).join("");
}
function ve(e) {
	let t = /* @__PURE__ */ new Map();
	return function(n) {
		return t.has(n) || t.set(n, _e(n, e)), t.get(n);
	};
}
function E(e, t, n) {
	return se(e, t).includes(n) || t !== void 0 && me(n, e).includes(t);
}
function ye(e, t) {
	let n = me(e, t);
	return Array.from(new Set(n.flatMap((e) => se(t, e))));
}
//#endregion
//#region src/utils/schedule.ts
var be = class extends Error {
	constructor(e) {
		super(e.join("；")), this.name = "SchedulePeriodError";
	}
};
function D(e) {
	if (typeof e != "string" || !/^\d{2}:\d{2}$/.test(e)) return;
	let [t, n] = e.split(":"), r = Number(t), i = Number(n);
	return r <= 23 && i <= 59 ? r * 60 + i : void 0;
}
function xe(e, t) {
	let n = D(e), r = D(t);
	if (n !== void 0 && r !== void 0) return n <= r ? [[e, t]] : [[e, "23:59"], ["00:00", t]];
}
function Se(e) {
	let t = Math.max(0, Math.min(1439, e));
	return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
function Ce(e, t, n) {
	if (!Array.isArray(e) || e.length === 0 || e.length > 2) return {
		intervals: [],
		error: `队列 ${t + 1} 的 period 必须包含一个时间段，或包含规范的跨午夜两个时间段`
	};
	let r = [], i;
	for (let [a, o] of e.entries()) {
		if (!Array.isArray(o) || o.length !== 2) return {
			intervals: [],
			error: `队列 ${t + 1} 的 period[${a}] 必须是开始和结束时间`
		};
		let s = D(o[0]), c = D(o[1]);
		if (s === void 0 || c === void 0) return {
			intervals: [],
			error: `队列 ${t + 1} 的 period 时间必须是 HH:mm 格式且在 00:00 到 23:59 之间`
		};
		i ??= s;
		let l = a === e.length - 1 && c === n && i !== c;
		function u(e, n, i = !1) {
			let a = n + +!i;
			e < a && r.push({
				end: a,
				planIndex: t,
				start: e
			});
		}
		s === c || s < c ? u(s, c, l) : (u(s, 1439), u(0, c, l));
	}
	if (e.length === 2) {
		let n = e[0], r = e[1], i = D(n?.[0]), a = D(n?.[1]), o = D(r?.[0]), s = D(r?.[1]);
		if (i === void 0 || a !== 1439 || o !== 0 || s === void 0 || i <= s) return {
			intervals: [],
			error: `队列 ${t + 1} 的多个 period 只能表示一个规范的跨午夜时间段`
		};
	}
	return {
		intervals: r,
		start: i
	};
}
function we(e) {
	if (!e.plans.some((e) => e.period !== void 0)) return {
		durations: e.plans.map(() => void 0),
		enabled: !1,
		errors: [],
		warnings: []
	};
	let t = [], n = [], r = e.plans.map(() => void 0), i = [], a = [];
	e.plans.forEach((n, r) => {
		if (n.period === void 0) {
			t.push(`队列 ${r + 1} 缺少 period 时间设置`);
			return;
		}
		let o = e.plans[(r + 1) % e.plans.length], s = e.plans.length > 1 ? D(o?.period?.[0]?.[0]) : void 0, c = Ce(n.period, r, s);
		if (c.error || c.start === void 0) {
			t.push(c.error ?? `队列 ${r + 1} 的 period 无效`);
			return;
		}
		a.push(c.start), i.push(...c.intervals);
	});
	let o = [...i].sort((e, t) => e.start - t.start || e.end - t.end), s = 0;
	o.forEach((e, r) => {
		if (e.start < s) {
			t.push(`队列 ${e.planIndex + 1} 的 period 与其他队列时间重叠`), s = Math.max(s, e.end);
			return;
		}
		r > 0 && e.start > s && n.push(`定时换班存在 ${Se(s)} 到 ${Se(e.start - 1)} 的时间空档`), s = e.end;
	});
	let c = o[0];
	return c && c.start > 0 && n.unshift(`定时换班存在 00:00 到 ${Se(c.start - 1)} 的时间空档`), s < 1440 && n.push(`定时换班存在 ${Se(s)} 到 23:59 的时间空档`), t.length === 0 && a.length === e.plans.length && (a.length === 1 ? r[0] = i.reduce((e, t) => e + (t.end - t.start), 0) === 1 ? 1 : 1440 : a.forEach((e, t) => {
		let n = a[(t + 1) % a.length];
		n !== void 0 && (r[t] = (n - e + 1440) % 1440);
	})), {
		durations: r,
		enabled: !0,
		errors: t,
		warnings: n
	};
}
var O = {
	control: "控制中枢",
	trading: "贸易站",
	manufacture: "制造站",
	power: "发电站",
	meeting: "会客室",
	hire: "办公室",
	processing: "加工站",
	training: "训练室",
	recycle: "回收站",
	dormitory: "宿舍"
}, Te = T, Ee = [
	"control",
	"trading",
	"manufacture",
	"power",
	"meeting",
	"hire",
	"processing",
	"training",
	"recycle",
	"dormitory"
], De = {
	control: {
		min: 5,
		max: 5
	},
	trading: {
		min: 1,
		max: 3
	},
	manufacture: {
		min: 1,
		max: 3
	},
	power: {
		min: 3,
		max: 3
	},
	meeting: {
		min: 1,
		max: 3
	},
	hire: {
		min: 1,
		max: 3
	},
	dormitory: {
		min: 1,
		max: 5
	},
	processing: {
		min: 1,
		max: 3
	},
	training: {
		min: 1,
		max: 3
	},
	recycle: {
		min: 1,
		max: 3
	}
}, k = {
	control: 1,
	trading: 5,
	manufacture: 5,
	power: 3,
	meeting: 1,
	hire: 1,
	dormitory: 4,
	processing: 1,
	training: 1,
	recycle: 1
}, Oe = {
	hire: "processing",
	training: "hire",
	recycle: "training"
}, ke = [
	"trading",
	"manufacture",
	"power"
], Ae = {
	control: [
		0,
		0,
		0,
		0,
		0
	],
	trading: [
		-10,
		-30,
		-60
	],
	manufacture: [
		-10,
		-30,
		-60
	],
	power: [
		60,
		130,
		270
	],
	meeting: [
		-10,
		-30,
		-60
	],
	hire: [
		-10,
		-30,
		-60
	],
	dormitory: [
		-10,
		-20,
		-30,
		-45,
		-65
	],
	processing: [
		-10,
		-10,
		-10
	],
	training: [
		-10,
		-30,
		-60
	],
	recycle: [
		0,
		0,
		0
	]
}, je = {
	龙门币: "龙门币",
	合成玉: "合成玉",
	赤金: "赤金",
	中级作战记录: "中级作战记录",
	源石碎片: "源石碎片"
}, Me = {
	LMD: "龙门币",
	Orundum: "合成玉",
	"Pure Gold": "赤金",
	"Battle Record": "中级作战记录",
	"Originium Shard": "源石碎片"
};
function A(e) {
	let t = e.trim();
	return Me[t] ?? t;
}
var Ne = {
	trading: "龙门币",
	manufacture: "赤金"
};
function Pe(e) {
	let t = Ne[e];
	return t ? { product: t } : {};
}
var Fe = new Set(T), j = class extends Error {
	constructor(e) {
		super(e), this.name = "ScheduleError";
	}
};
function M(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function N(e, t) {
	return Object.prototype.hasOwnProperty.call(e, t);
}
function P(e, t) {
	throw new j(`${e}：${t}`);
}
function Ie(e) {
	return typeof e == "string" && Fe.has(e);
}
function Le(e) {
	return De[e];
}
function Re(e) {
	let t = De[e];
	return t ? t.min === t.max : !1;
}
function ze(e) {
	let t = e.replace(/\r\n?/g, "\n").trim();
	if (!t) throw new j("布局输入不能为空");
	let n = t.split("\n");
	if (n.length !== w.length) throw new j("布局输入必须为 2 行");
	let r = n.map((e) => e.trim().split(/\s+/));
	if (r.some((e) => e.length !== 2)) throw new j("每行必须由两个数字段组成，并使用空格分隔");
	let i = [{
		type: "control",
		level: 5
	}];
	C.core.forEach((e, t) => {
		let n = r[0]?.[t] ?? "";
		if (n !== "0") {
			if (!/^\d+$/.test(n) || n.includes("0")) throw new j(`${O[e]}只能使用 0 表示不建造，或填写连续的设施等级数字`);
			if (n.length > k[e]) throw new j(`${O[e]}最多填写 ${k[e]} 个设施等级数字`);
			[...n].forEach((t) => {
				let n = Number(t), r = Le(e);
				if (n < r.min || n > r.max) throw new j(`${O[e]}等级必须在 ${r.min} 到 ${r.max} 之间`);
				i.push({
					type: e,
					level: n
				});
			});
		}
	});
	let a = 9 - i.filter((e) => e.type === "trading").length - i.filter((e) => e.type === "manufacture").length;
	if (a < 0) throw new j("贸易站和制造站的总数不能超过 9 个");
	a <= k.power && i.push(...Array.from({ length: a }, () => ({
		type: "power",
		level: 3
	})));
	let o = r[1]?.[0] ?? "", s = C.functional;
	if (!/^\d+$/.test(o) || o.length !== 4 && o.length !== s.length) throw new j(`第 2 行第 1 段必须按${s.map((e) => O[e]).join("、")}填写 4 或 ${s.length} 位数字`);
	[...o].forEach((e, t) => {
		if (e === "0") return;
		let n = s[t];
		if (!n) throw new j("第 2 行功能设施顺序无效");
		let r = Number(e), a = Le(n);
		if (r < a.min || r > a.max) throw new j(`${O[n]}等级必须在 ${a.min} 到 ${a.max} 之间`);
		i.push({
			type: n,
			level: r
		});
	});
	let c = r[1]?.[1] ?? "", l = C.dormitory;
	if (c !== "0") {
		if (!/^\d+$/.test(c)) throw new j("宿舍只能使用 0 表示不建造，或填写连续的设施等级数字");
		if (c.length > k[l]) throw new j(`宿舍最多填写 ${k[l]} 个设施等级数字`);
		[...c].forEach((e) => {
			let t = Number(e), n = Le(l);
			if (t < n.min || t > n.max) throw new j(`${O[l]}等级必须在 ${n.min} 到 ${n.max} 之间`);
			i.push({
				type: l,
				level: t
			});
		});
	}
	return i;
}
function Be(e, t) {
	return e === "control" || e === "trading" || e === "manufacture" ? t : e === "power" || e === "hire" || e === "processing" ? 1 : e === "meeting" || e === "training" ? 2 : e === "recycle" ? t >= 2 ? 2 : 1 : 5;
}
function Ve(e) {
	return Array.isArray(e) || P("layout", "必须是数组"), e.length === 0 && P("layout", "至少需要一个设施"), e.map((e, t) => {
		M(e) || P(`layout[${t}]`, "必须是对象"), Ie(e.type) || P(`layout[${t}].type`, "不是支持的设施类型"), (typeof e.level != "number" || !Number.isInteger(e.level)) && P(`layout[${t}].level`, "必须是整数");
		let n = Le(e.type);
		return (e.level < n.min || e.level > n.max) && P(`layout[${t}].level`, `必须在 ${n.min} 到 ${n.max} 之间`), e;
	});
}
function He(e, t, n) {
	if (!N(e, t)) return [];
	let r = `${n}.${t}`, i = e[t];
	Array.isArray(i) || P(r, "必须是干员名称字符串数组");
	for (let [e, t] of i.entries()) (typeof t != "string" || t !== "" && !t.trim()) && P(`${r}[${e}]`, "必须是干员名称字符串");
	return i;
}
function Ue(e, t, n, r) {
	let i = e.operators ?? [], a = Be(t, n);
	i.length > a && P(`${r}.operators`, `超过该设施 ${a} 个槽位上限`), (e.runOrderOperators?.length ?? 0) > a && P(`${r}.runOrderOperators`, `超过该设施 ${a} 个跑单槽位上限`);
}
function We(e, t, n) {
	N(e, "operatorStates") && (M(e.operatorStates) || P(`${n}.operatorStates`, "必须是对象"), Object.entries(e.operatorStates).forEach(([e, r]) => {
		(!e.trim() || !t.includes(e)) && P(`${n}.operatorStates.${e}`, "该干员不在同一房间的 operators 中"), M(r) || P(`${n}.operatorStates.${e}`, "必须是对象"), N(r, "mood") && (typeof r.mood != "number" || !Number.isFinite(r.mood) || r.mood < 0 || r.mood > 24) && P(`${n}.operatorStates.${e}.mood`, "必须是 0 到 24 之间的数字"), N(r, "elite") && (typeof r.elite != "number" || !Number.isInteger(r.elite) || r.elite < 0 || r.elite > 2) && P(`${n}.operatorStates.${e}.elite`, "必须是 0 到 2 之间的整数"), N(r, "level") && (typeof r.level != "number" || !Number.isInteger(r.level) || r.level < 1 || r.level > 90) && P(`${n}.operatorStates.${e}.level`, "必须是 1 到 90 之间的整数");
	}));
}
function Ge(e, t) {
	M(e) || P(t, "必须是对象"), We(e, He(e, "operators", t), t);
}
function Ke(e) {
	if (M(e) || P("fiammetta", "必须是对象"), N(e, "queue")) {
		Array.isArray(e.queue) || P("fiammetta.queue", "必须是数组");
		for (let [t, n] of e.queue.entries()) Ge(n, `fiammetta.queue[${t}]`);
	}
	N(e, "direct") && Ge(e.direct, "fiammetta.direct");
}
function qe(e, t) {
	M(e) || P(t, "必须是对象"), Object.entries(e).forEach(([e, n]) => {
		(!e.trim() || typeof n != "number" || !Number.isFinite(n) || n < 0) && P(`${t}.${e}`, "必须是非负有限数字");
	});
}
function Je(e) {
	return M(e) || P("settings", "必须是对象"), N(e, "clueExchanging") && typeof e.clueExchanging != "boolean" && P("settings.clueExchanging", "必须是布尔值"), N(e, "dormFullTreat") && typeof e.dormFullTreat != "boolean" && P("settings.dormFullTreat", "必须是布尔值"), N(e, "preferMaxJieEfficiency") && typeof e.preferMaxJieEfficiency != "boolean" && P("settings.preferMaxJieEfficiency", "必须是布尔值"), N(e, "runOrderEnabled") && typeof e.runOrderEnabled != "boolean" && P("settings.runOrderEnabled", "必须是布尔值"), N(e, "lmdDroneStrategy") && typeof e.lmdDroneStrategy != "string" && P("settings.lmdDroneStrategy", "必须是字符串"), N(e, "recycleBoostItemId") && (typeof e.recycleBoostItemId != "string" || e.recycleBoostItemId.length === 0) && P("settings.recycleBoostItemId", "必须是非空字符串"), N(e, "overflowMode") && e.overflowMode !== "continue" && e.overflowMode !== "zero" && P("settings.overflowMode", "必须是 continue 或 zero"), N(e, "droneOverflowMode") && e.droneOverflowMode !== "continue" && e.droneOverflowMode !== "zero" && P("settings.droneOverflowMode", "必须是 continue 或 zero"), N(e, "fiammettaMode") && e.fiammettaMode !== "queue" && e.fiammettaMode !== "direct" && P("settings.fiammettaMode", "必须是 queue 或 direct"), N(e, "fiammettaDirectCount") && (typeof e.fiammettaDirectCount != "number" || !Number.isInteger(e.fiammettaDirectCount) || e.fiammettaDirectCount < 0) && P("settings.fiammettaDirectCount", "必须是非负整数"), N(e, "firstItemProgress") && (typeof e.firstItemProgress == "number" ? (!Number.isFinite(e.firstItemProgress) || e.firstItemProgress < 0 || e.firstItemProgress > 1) && P("settings.firstItemProgress", "必须在 0 到 1 之间") : M(e.firstItemProgress) ? (qe(e.firstItemProgress, "settings.firstItemProgress"), Object.entries(e.firstItemProgress).forEach(([e, t]) => {
		t > 1 && P(`settings.firstItemProgress.${e}`, "必须在 0 到 1 之间");
	})) : P("settings.firstItemProgress", "必须是 0 到 1 之间的数字")), e;
}
function Ye(e, t, n, r) {
	let i = `plans[${r}].rooms.${t}[${n}]`;
	return M(e) || P(i, "必须是对象"), N(e, "skip") && typeof e.skip != "boolean" && P(`${i}.skip`, "必须是布尔值"), N(e, "product") && (typeof e.product != "string" || !e.product.trim()) && P(`${i}.product`, "必须是非空字符串"), N(e, "sourceMaterial") && typeof e.sourceMaterial != "string" && P(`${i}.sourceMaterial`, "必须是字符串"), N(e, "runOrderOperators") && t !== "trading" && P(`${i}.runOrderOperators`, "只支持贸易站跑单槽位"), We(e, [...He(e, "operators", i), ...He(e, "runOrderOperators", i)], i), e;
}
function Xe(e, t, n = "") {
	for (let r of t) e[r] !== void 0 && typeof e[r] != "string" && P(n + r, "必须是字符串");
}
function Ze(e, t, n) {
	let r = `plans[${t}]`;
	if (M(e) || P(r, "必须是对象"), Xe(e, [
		"name",
		"description",
		"description_post"
	], `${r}.`), M(e.rooms) || P(`${r}.rooms`, "必须是对象"), N(e, "drones")) {
		M(e.drones) || P(`${r}.drones`, "必须是对象");
		let t = e.drones;
		N(t, "enable") && typeof t.enable != "boolean" && P(`${r}.drones.enable`, "必须是布尔值"), N(t, "room") && t.room !== "trading" && t.room !== "manufacture" && P(`${r}.drones.room`, "必须是 trading 或 manufacture"), N(t, "index") && (typeof t.index != "number" || !Number.isInteger(t.index) || t.index < 0) && P(`${r}.drones.index`, "必须是非负整数"), N(t, "rule") && typeof t.rule != "string" && P(`${r}.drones.rule`, "必须是字符串"), N(t, "order") && t.order !== "pre" && t.order !== "post" && P(`${r}.drones.order`, "必须是 pre 或 post");
	}
	let i = e.rooms;
	return Ee.forEach((e) => {
		let a = i[e];
		if (a !== void 0 && !Array.isArray(a) && P(`${r}.rooms.${e}`, "必须是数组"), !a?.length) return;
		let o = n?.filter((t) => t.type === e);
		a.forEach((n, i) => {
			let a = Ye(n, e, i, t);
			o && Ue(a, e, o[i]?.level ?? Le(e).max, `${r}.rooms.${e}[${i}]`);
		});
	}), e;
}
function Qe(e, t) {
	return (!Array.isArray(e) || e.length === 0) && P("plans", "必须是非空数组"), e.map((e, n) => Ze(e, n, t));
}
function $e(e, t, n) {
	return e?.length ? Math.min(n.length, e.filter((e) => e.type === t).length) : n.length;
}
function* et(e, t, n) {
	let r = e.plans[t];
	for (let i of n) {
		let n = r.rooms[i];
		if (!Array.isArray(n)) continue;
		let a = $e(e.layout, i, n);
		for (let n = 0; n < a; n += 1) {
			let { assignment: r, sourcePlanIndex: a = t } = ut(e, t, i, n);
			if (Array.isArray(r.operators)) for (let [e, t] of r.operators.entries()) typeof t == "string" && t && (yield {
				sourcePlanIndex: a,
				room: i,
				roomIndex: n,
				slotIndex: e,
				name: t
			});
		}
	}
}
function tt(e, t, n = {}) {
	let r = /* @__PURE__ */ new Map();
	for (let i of et(e, t, Ee)) {
		if (ge(i.name, n)) continue;
		let e = r.get(i.name) ?? [];
		e.push(i), r.set(i.name, e);
	}
	return [...r.values()].filter((e) => e.length > 1);
}
function nt(e, t = {}) {
	return e.plans.flatMap((n, r) => tt(e, r, t).map((e) => ({
		planIndex: r,
		name: e[0].name,
		locations: e.map(({ room: e, roomIndex: t, slotIndex: n }) => `${O[e]} ${t + 1} 槽位${n + 1}`)
	})));
}
function rt(e, t = {}) {
	return nt(e, t).map(({ planIndex: t, name: n, locations: r }) => `${e.plans[t]?.name?.trim() || `队列${t + 1}`}：${n}（${r.join("、")}）`).join("；");
}
function it(e, t) {
	let n = e.filter((e) => e.type === t).length, r = k[t];
	if (n >= r) return {
		ok: !1,
		reason: `${O[t]}最多 ${r} 个`
	};
	let i = Oe[t];
	return i && !e.some((e) => e.type === i) ? {
		ok: !1,
		reason: `需先建造 ${O[i]}`
	} : ke.includes(t) && ke.reduce((t, n) => t + e.filter((e) => e.type === n).length, 0) >= 9 ? {
		ok: !1,
		reason: "贸易站 + 制造站 + 发电站合计最多 9 个"
	} : { ok: !0 };
}
function at(e, t) {
	return Ae[e][t - 1] ?? 0;
}
function ot(e) {
	if (!M(e)) throw new j("文档根节点必须是对象");
	Xe(e, ["title", "description"]);
	let t = Ve(e.layout);
	if (N(e, "settings") && Je(e.settings), N(e, "fiammetta") && Ke(e.fiammetta), !Array.isArray(e.plans) || e.plans.length === 0) throw new j("缺少非空 plans 数组");
	Qe(e.plans, t);
}
function st(e) {
	return JSON.parse(JSON.stringify(e));
}
function ct(e, t, n) {
	let r = e.rooms[t];
	if (!Array.isArray(r)) return {};
	let i = r[n];
	if (!M(i)) return {};
	let a = i;
	if (typeof a.product != "string") return a;
	let o = A(a.product);
	return o === a.product ? a : {
		...a,
		product: o
	};
}
function lt(e) {
	if (!e) return;
	let t = Object.fromEntries(Object.entries(e).map(([e, t]) => {
		let n = { ...t };
		return delete n.mood, [e, n];
	}));
	return Object.keys(t).length > 0 ? t : void 0;
}
function ut(e, t, n, r) {
	let i = e.plans[t], a = i ? ct(i, n, r) : {};
	if (!a.skip || e.plans.length === 0) return {
		assignment: a,
		inherited: !1
	};
	for (let i = 1; i <= e.plans.length; i += 1) {
		let o = (t - i + e.plans.length) % e.plans.length, s = e.plans[o];
		if (!s) continue;
		let c = ct(s, n, r);
		if (c.skip || !c.operators?.some(Boolean)) continue;
		let l = lt(c.operatorStates);
		return {
			inherited: !0,
			sourcePlanIndex: o,
			assignment: {
				...a,
				skip: !1,
				operators: c.operators ? [...c.operators] : void 0,
				...l ? { operatorStates: l } : { operatorStates: void 0 }
			}
		};
	}
	return {
		assignment: {
			...a,
			operators: void 0,
			operatorStates: void 0
		},
		inherited: !1
	};
}
//#endregion
//#region src/utils/efficiency/baseRules.ts
var dt = [
	"control",
	"trading",
	"manufacture",
	"power",
	"meeting",
	"hire",
	"recycle"
], ft = {
	trading: 100,
	manufacture: 100,
	power: 100,
	meeting: 107,
	hire: 100
}, pt = {
	1: 107,
	2: 109,
	3: 111
}, mt = {
	1: 24,
	2: 36,
	3: 54
}, ht = {
	1: 6,
	2: 8,
	3: 10
}, gt = {
	productAmount: 20,
	materialAmount: 2,
	hours: 2
}, F = {
	schemaVersion: 2,
	version: "arknights-riic-2026-09",
	defaultDurationMinutes: 720,
	powerOutputPerHour: 10,
	clueBaseTimeHours: 20,
	clueOutputPerHour: 1 / 20,
	clueLimit: 11,
	creditPerClue: 40,
	hireOutputPerHour: 1 / 12,
	hireLimit: 3,
	droneLimit: 250,
	baseEfficiency: ft,
	meetingEfficiencyByLevel: pt,
	manufactureStorageByLevel: mt,
	tradeOrderLimitByLevel: ht,
	manufactureRules: {
		中级作战记录: {
			product: "中级作战记录",
			recipe: "作战记录",
			amount: 1,
			hours: 3,
			volume: 5
		},
		赤金: {
			product: "赤金",
			recipe: "贵金属",
			amount: 1,
			hours: 1.2,
			volume: 2
		},
		"源石碎片:固源岩": {
			product: "源石碎片",
			recipe: "源石碎片",
			amount: 1,
			hours: 1,
			volume: 3,
			materials: {
				固源岩: 2,
				龙门币: 1600
			}
		},
		"源石碎片:装置": {
			product: "源石碎片",
			recipe: "源石碎片",
			amount: 1,
			hours: 1,
			volume: 3,
			materials: {
				装置: 1,
				龙门币: 1e3
			}
		}
	},
	tradeOrdersByLevel: {
		1: [{
			name: "2贵金属订单",
			product: "龙门币",
			amount: 2,
			gold: 1e3,
			hours: 2.4,
			probability: 1
		}],
		2: [{
			name: "2贵金属订单",
			product: "龙门币",
			amount: 2,
			gold: 1e3,
			hours: 2.4,
			probability: .6
		}, {
			name: "3贵金属订单",
			product: "龙门币",
			amount: 3,
			gold: 1500,
			hours: 3.5,
			probability: .4
		}],
		3: [
			{
				name: "2贵金属订单",
				product: "龙门币",
				amount: 2,
				gold: 1e3,
				hours: 2.4,
				probability: .3
			},
			{
				name: "3贵金属订单",
				product: "龙门币",
				amount: 3,
				gold: 1500,
				hours: 3.5,
				probability: .5
			},
			{
				name: "4贵金属订单",
				product: "龙门币",
				amount: 4,
				gold: 2e3,
				hours: 4.6,
				probability: .2
			}
		]
	},
	orundumTradeOrder: gt,
	tailorProbabilities: {
		"1α": [
			.15,
			.3,
			.55
		],
		"2α": [
			.13,
			.22,
			.65
		],
		"1α1β": [
			.05,
			.1,
			.85
		]
	},
	cluePreferenceByFaction: {
		莱茵生命: 1,
		企鹅物流: 2,
		黑钢国际: 3,
		乌萨斯学生自治团: 4,
		格拉斯哥帮: 5,
		喀兰贸易: 6,
		罗德岛制药: 7
	},
	resourceKeyAliases: {
		LMD: "龙门币",
		Orundum: "合成玉",
		"Pure Gold": "赤金",
		"Battle Record": "中级作战记录",
		"Originium Shard": "源石碎片"
	},
	maxEliteLevelByRarity: {
		1: 0,
		2: 0,
		3: 1,
		4: 2,
		5: 2,
		6: 2
	}
};
function _t(e, t) {
	return `${e}-${t + 1}`;
}
function vt(e) {
	let t = /* @__PURE__ */ new Map();
	return e.map((e) => {
		let n = t.get(e.type) ?? 0;
		return t.set(e.type, n + 1), {
			id: _t(e.type, n),
			type: e.type,
			level: e.level,
			index: n
		};
	});
}
function yt(e) {
	return pt[e] ?? pt[1] ?? 107;
}
function bt(e, t, n = F) {
	return e === "meeting" ? n.meetingEfficiencyByLevel[t] ?? 107 : e === "recycle" ? (n.recycle?.phases[t - 1]?.recycleSpeed ?? 0) * 100 : n.baseEfficiency[e] ?? 0;
}
function I(e, t, n = F) {
	if (!e) return;
	let r = A(e);
	return r === "源石碎片" ? n.manufactureRules[`源石碎片:${t || "固源岩"}`] : n.manufactureRules[r];
}
function xt(e) {
	return e.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
}
function St(e) {
	return e >= 4e3 ? 15 : e >= 3e3 ? 10 : e >= 2e3 ? 5 : 0;
}
function Ct(e) {
	return e >= 6 ? 5 : e === 5 ? 4 : e === 4 ? 2 : 0;
}
function wt(e) {
	return e >= 2 ? 16 : e >= 1 ? 8 : 0;
}
//#endregion
//#region src/utils/importLayout.ts
function Tt(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function Et(e, t, n) {
	return e.reduce((e, r) => {
		let i = r.rooms[t];
		if (!Array.isArray(i)) return e;
		let a = i[n];
		return Tt(a) ? Math.max(e, Array.isArray(a.operators) ? a.operators.length : 0, Array.isArray(a.runOrderOperators) ? a.runOrderOperators.length : 0) : e;
	}, 0);
}
function Dt(e, t) {
	return e.reduce((e, n) => {
		let r = n.rooms[t];
		return Array.isArray(r) ? Math.max(e, r.length) : e;
	}, 0);
}
function Ot(e) {
	return e.reduce((e, t) => {
		let n = Ae[t.type][t.level - 1] ?? 0;
		return n >= 0 ? e.provided += n : e.used += -n, e.net = e.provided - e.used, e;
	}, {
		provided: 0,
		used: 0,
		net: 0
	});
}
function kt(e, t, n) {
	t.slice(0, k[e]).forEach((t) => {
		n.push({
			type: e,
			level: t
		});
	});
}
function At(e, t) {
	let n = [], r = Math.max(0, t);
	for (; n.length < Math.min(e, 4) && r >= 10;) n.push(1), r -= 10;
	let i = [
		10,
		10,
		15,
		20
	];
	for (let e = 0; e < n.length; e += 1) for (; n[e] < 5;) {
		let t = n[e], a = i[t - 1] ?? 0;
		if (a > r) break;
		n[e] = t + 1, r -= a;
	}
	return n;
}
function jt(e) {
	let t = [], n = Object.fromEntries(T.map((t) => [t, Dt(e, t)]));
	n.control > 0 && kt("control", [5], t), ["trading", "manufacture"].forEach((r) => {
		kt(r, Array.from({ length: n[r] }, (t, n) => Math.max(1, Math.min(3, Et(e, r, n) || 3))), t);
	});
	let r = Math.min(k.power, Math.max(n.power, e.reduce((e, t) => {
		let n = t.rooms.power;
		return Array.isArray(n) ? Math.max(e, n.reduce((e, t) => e + (Tt(t) && Array.isArray(t.operators) ? t.operators.filter(Boolean).length : 0), 0)) : e;
	}, 0)));
	kt("power", Array.from({ length: r }, () => 3), t);
	let i = [
		"meeting",
		"processing",
		"hire",
		"training"
	], a = [
		3,
		3,
		3,
		3
	], o = [
		1,
		3,
		1,
		3
	];
	function s(e) {
		return i.reduce((t, n, r) => t - (Ae[n][e[r] - 1] ?? 0), 0);
	}
	let c = Ot(t).net >= s(a) ? a : o;
	i.forEach((e, n) => {
		kt(e, Array.from({ length: k[e] }, () => c[n]), t);
	}), kt("recycle", [3], t);
	let l = Ot(t);
	return kt("dormitory", At(k.dormitory, l.net), t), t;
}
function Mt(e, t) {
	return e.map((e) => {
		let n = { ...e.rooms };
		return T.forEach((e) => {
			let r = t.filter((t) => t.type === e).length;
			if (r === 0) return;
			let i = Array.isArray(n[e]) ? [...n[e]] : [];
			if (e === "power" && i.length === 1) {
				let t = i[0];
				if (Tt(t) && Array.isArray(t.operators) && t.operators.length > 1) {
					let r = t, i = r.operatorStates, a = { ...r };
					delete a.operators, delete a.operatorStates;
					let o = t.operators.filter(Boolean);
					if (o.length > k.power) throw new j(`发电站干员超过 ${k.power} 个槽位上限`);
					n[e] = o.map((e) => ({
						...a,
						operators: [e],
						...i?.[e] ? { operatorStates: { [e]: i[e] } } : {}
					}));
					return;
				}
			}
			for (; i.length < r;) i.push(Pe(e));
			n[e] = i;
		}), {
			...e,
			rooms: n
		};
	});
}
function Nt(e, t) {
	let n = [];
	for (let r of ["operators", "runOrderOperators"]) {
		let i = e[r];
		i && n.push({
			field: r,
			kept: i.slice(0, t),
			removed: i.slice(t)
		});
	}
	return n;
}
function Pt(e, t, n) {
	let r = Nt(e, Be(t, n));
	for (let { field: t, kept: n } of r) e[t] = n;
	if (e.operatorStates) {
		let t = new Set(r.flatMap(({ kept: e }) => e));
		e.operatorStates = Object.fromEntries(Object.entries(e.operatorStates).filter(([e]) => t.has(e))), Object.keys(e.operatorStates).length === 0 && delete e.operatorStates;
	}
	return e;
}
function Ft(e, t) {
	return e.map((e) => {
		let n = { ...e.rooms };
		return Te.forEach((e) => {
			let r = t.filter((t) => t.type === e);
			if (r.length === 0) {
				delete n[e];
				return;
			}
			let i = Array.isArray(n[e]) ? n[e] : [];
			n[e] = r.map((t, n) => {
				let r = Tt(i[n]) ? { ...i[n] } : Pe(e);
				return Pt(r, e, t.level), r.operators?.length === 0 && delete r.operators, r;
			});
		}), {
			...e,
			rooms: n
		};
	});
}
function It(e) {
	return Ot(e);
}
//#endregion
//#region src/utils/efficiency/basePoints.ts
var Lt = [
	"cc.t.flow_gold",
	"cc.bd_a1",
	"cc.bd_malist",
	"cc.bd_a1_a1",
	"cc.bd_a1_a2",
	"cc.bd_dungeon",
	"cc.bd_felyne",
	"cc.bd_ash",
	"cc.bd_mujica",
	"cc.bd_b1",
	"cc.bd_wang_2",
	"cc.bd_A",
	"cc.bd_wang_1",
	"cc.bd_tachanka",
	"cc.bd_C",
	"cc.bd_B",
	"cc.bd_a1_a3"
];
function Rt(e, t) {
	return e.localeCompare(t, "zh-CN") || e.localeCompare(t);
}
function zt(e, t) {
	return Rt(e.name, t.name) || e.key.localeCompare(t.key);
}
function Bt(e) {
	return Lt.map((t) => ({
		key: t,
		name: e[t]?.name ?? t
	})).sort(zt);
}
function Vt(e, t, n) {
	return t.value - e.value || zt({
		key: e.term,
		name: n[e.term]?.name ?? e.term
	}, {
		key: t.term,
		name: n[t.term]?.name ?? t.term
	});
}
function Ht(e, t) {
	return t.value - e.value || (e.kind === t.kind ? 0 : e.kind === "gain" ? -1 : 1) || Ee.indexOf(e.facility) - Ee.indexOf(t.facility) || e.facilityIndex - t.facilityIndex || e.slotIndex - t.slotIndex;
}
//#endregion
//#region src/utils/efficiency/model.ts
var L = 1e-6, Ut = "菲亚梅塔", Wt = 630 + 300 / 7, Gt = [
	"龙门币",
	"合成玉",
	"赤金",
	"中级作战记录",
	"源石碎片",
	"无人机",
	"信用",
	"公开招募标签刷新次数",
	"精英材料"
], Kt = /* @__PURE__ */ new Set([
	"tradeSpd",
	"manuProd",
	"recycleSpd",
	"clueSpeed",
	"hireSpd",
	"droneCharge",
	"abyssalBoost"
]), qt = /* @__PURE__ */ new Set([
	"tradeSpd",
	"manuProd",
	"recycleSpd",
	"droneCharge",
	"clueSpeed",
	"hireSpd"
]), Jt = {
	trading: "tradeSpd",
	manufacture: "manuProd",
	recycle: "recycleSpd",
	power: "droneCharge",
	meeting: "clueSpeed",
	hire: "hireSpd"
}, Yt = /* @__PURE__ */ new Set(["orderLimit", "storageCap"]), Xt = /* @__PURE__ */ new Set(["basePointGain", "basePointConvert"]), Zt = [
	"绮良",
	"鸿雪",
	"图耶"
], Qt = {
	operators: /* @__PURE__ */ new Set(),
	exceptSources: /* @__PURE__ */ new Set()
};
function R(e) {
	return Math.max(0, Math.min(24, Number.isFinite(e) ? e : 24));
}
function $t(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function z(e, t, n) {
	return ut(e, t, n.type, n.index).assignment;
}
function en(e) {
	return e.facilities.filter((e) => e.type === "trading").some((t) => (z(e.document, e.index, t).operators ?? []).some((e) => Zt.includes(e)));
}
function tn(e, t) {
	return e.operatorStates?.[t] ?? {};
}
function nn(e, t) {
	let n = e.firstItemProgress;
	if (typeof n == "number") return Math.max(0, Math.min(1, n));
	if ($t(n)) {
		let e = n[t] ?? n[t.replace(/-\d+$/, "")];
		return typeof e == "number" ? Math.max(0, Math.min(1, e)) : 0;
	}
	return 0;
}
//#endregion
//#region src/utils/efficiency/aggregate.ts
function rn(e) {
	return typeof e == "number" ? e : e === "unowned" ? 8 : 9;
}
function an(e) {
	return [...new Set(e)].sort((e, t) => rn(e) - rn(t));
}
function on(e, t, n) {
	for (let [r, i] of Object.entries(t ?? {})) {
		let t = A(r);
		e[t] = (e[t] ?? 0) + i * n;
	}
}
function sn(e, t, n) {
	let { production: r } = t;
	if (!r) return;
	let i = A(r.product), a = e.get(i);
	a || (a = {
		first: t,
		basePerCycle: 0,
		actualPerCycle: 0,
		effectivePerCycle: 0,
		cluePreferences: [],
		baseMaterialsPerCycle: {},
		materialsPerCycle: {},
		effectiveMaterialsPerCycle: {}
	}, e.set(i, a)), a.conversion ??= r.conversion, a.cluePreferences.push(...r.cluePreferences ?? t.cluePreferences ?? []), a.basePerCycle += r.baseAmountPerHour * n, a.actualPerCycle += r.amountPerHour * n, a.effectivePerCycle += (r.effectiveAmountPerHour ?? r.amountPerHour) * n, on(a.baseMaterialsPerCycle, r.baseMaterialPerHour ?? r.materialPerHour, n), on(a.materialsPerCycle, r.materialPerHour, n), on(a.effectiveMaterialsPerCycle, r.effectiveMaterialPerHour ?? r.materialPerHour, n);
}
function cn(e, t) {
	return Object.fromEntries(Object.entries(e).map(([e, n]) => [e, n / t]));
}
function ln(e, t, n, r) {
	let i = t.basePerCycle / n, a = t.actualPerCycle / n, o = t.effectivePerCycle / n, s = cn(t.baseMaterialsPerCycle, n), c = cn(t.materialsPerCycle, n), l = cn(t.effectiveMaterialsPerCycle, n), u = r?.effectiveAmountPerHour !== void 0 || Math.abs(o - a) > 1e-6;
	return {
		...r,
		product: e,
		...t.cluePreferences.length > 0 ? { cluePreferences: an(t.cluePreferences) } : {},
		...t.conversion ? { conversion: t.conversion } : {},
		baseAmountPerHour: i,
		baseAmountPerDay: i * 24,
		...Object.keys(s).length > 0 ? { baseMaterialPerHour: s } : {},
		amountPerHour: a,
		amountPerDay: a * 24,
		...Object.keys(c).length > 0 ? { materialPerHour: c } : {},
		...u ? {
			effectiveAmountPerHour: o,
			effectiveAmountPerDay: o * 24,
			...Object.keys(l).length > 0 ? { effectiveMaterialPerHour: l } : {}
		} : {}
	};
}
function un(e, t) {
	if (t <= 1e-6) return e[0]?.facilities.slice() ?? [];
	let n = /* @__PURE__ */ new Map();
	for (let { facilities: t, durationHours: r } of e) for (let e of t) {
		let { id: t } = e.facility, i = n.get(t);
		i || (i = {
			first: e,
			products: /* @__PURE__ */ new Map()
		}, n.set(t, i)), sn(i.products, e, r);
	}
	return [...n.values()].flatMap(({ first: e, products: n }) => n.size === 0 ? [e] : Array.from(n, ([e, n]) => {
		let r = ln(e, n, t, n.first.production);
		return {
			...n.first,
			...r.cluePreferences ? { cluePreferences: r.cluePreferences } : {},
			production: r
		};
	}));
}
function dn(e, t) {
	if (t <= 1e-6) return [];
	let n = /* @__PURE__ */ new Map();
	for (let { facilities: t, durationHours: r } of e) for (let e of t) sn(n, e, r);
	return Array.from(n, ([e, n]) => ln(e, n, t));
}
function fn(e) {
	return e.effectiveAmountPerDay ?? e.amountPerDay;
}
function pn(e, t, n = F) {
	let r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
	t.forEach((e) => {
		let t = A(e.product);
		t !== "线索" && r.set(t, fn(e));
		let n = e.effectiveMaterialPerHour ?? e.materialPerHour ?? {};
		Object.entries(n).forEach(([e, t]) => {
			let n = A(e);
			i.set(n, (i.get(n) ?? 0) + t * 24);
		});
	});
	let a = e.layout.filter((e) => e.type === "dormitory").reduce((e, t) => e + Math.floor(10 + t.level * 1e3 / 125), 0), o = t.find((e) => A(e.product) === "线索");
	r.set("信用", Wt + a + (o ? fn(o) * n.creditPerClue : 0));
	let s = Gt.flatMap((e) => {
		let t = r.get(e);
		return t === void 0 || Math.abs(t) <= 1e-6 ? [] : [{
			product: e,
			kind: "production",
			amountPerDay: t
		}];
	}), c = Array.from(i, ([e, t]) => ({
		product: e,
		kind: "net",
		amountPerDay: (r.get(e) ?? 0) + t,
		consumed: t
	})).filter((e) => e.consumed < -1e-6 && Math.abs(e.amountPerDay) > 1e-6).sort((e, t) => (Gt.indexOf(e.product) < 0 ? Gt.length : Gt.indexOf(e.product)) - (Gt.indexOf(t.product) < 0 ? Gt.length : Gt.indexOf(t.product)) || e.product.localeCompare(t.product)).map(({ product: e, kind: t, amountPerDay: n }) => ({
		product: e,
		kind: t,
		amountPerDay: n
	}));
	return [...s, ...c];
}
//#endregion
//#region src/utils/efficiency/recycling.ts
var mn = "精英材料";
function hn(e, t) {
	for (; t > 0;) {
		let n = e % t;
		e = t, t = n;
	}
	return e;
}
function gn(e, t) {
	let n = /* @__PURE__ */ new Map(), r = 0;
	for (let { extraPoolValueChange: t, weight: i } of e.normalItems) t <= 0 || i <= 0 || (n.set(t, (n.get(t) ?? 0) + i), r += i);
	if (r === 0 || e.extraPoolRequirement <= 0) return 0;
	let i = [...n.keys()].reduce(hn), a = Math.ceil(e.extraPoolRequirement / i), o = Array.from(n, ([e, t]) => ({
		steps: e / i,
		weight: t
	})), s = new Float64Array(a + 1);
	for (let e = 1; e <= a; e++) {
		let n = t;
		for (let { steps: t, weight: r } of o) n += r * s[Math.max(0, e - t)];
		s[e] = n / r;
	}
	return 1 / (s[a] + 1);
}
function _n(e) {
	let t = e?.outputPool;
	if (!t) return [];
	let n = t.normalItems.reduce((e, t) => e + t.weight, 0), r = t.extraItems.reduce((e, t) => e + t.weight, 0);
	if (n <= 0 || r <= 0) return [];
	let i = gn(t, n), a = 1 - i, o = /* @__PURE__ */ new Map();
	function s(e, t, n) {
		e.forEach((e) => {
			let r = n * (e.weight / t) * e.count, i = o.get(e.itemId);
			o.set(e.itemId, {
				itemId: e.itemId,
				name: e.name,
				amount: (i?.amount ?? 0) + r
			});
		});
	}
	return s(t.normalItems, n, a), s(t.extraItems, r, i), [...o.values()];
}
function vn(e, t) {
	return _n(e).map((e) => ({
		itemId: e.itemId,
		name: e.name,
		amountPerHour: e.amount * t
	}));
}
function yn(e, t) {
	let n = _n(e), r = n.reduce((e, t) => e + t.amount, 0);
	if (r <= 0) return null;
	let i = 0;
	for (let e of n) {
		let n = t[e.itemId];
		if (n == null) return null;
		i += n * e.amount;
	}
	return i / r;
}
//#endregion
//#region src/utils/sanity.ts
var bn = 3, xn = 1e3, Sn = 500, Cn = {
	lmd: .0036,
	goldExperienceRatio: 1.2,
	orundum: .75,
	credit: 5.3271 / 129,
	recruitRefresh: 19.0787820209763
}, wn = [
	{
		resource: "龙门币",
		label: "龙门币",
		amountUnit: "龙门币",
		amountFactor: 1,
		value: (e) => e.lmd
	},
	{
		resource: "合成玉",
		label: "合成玉",
		amountUnit: "合成玉",
		amountFactor: 1,
		value: (e) => e.orundum
	},
	{
		resource: "赤金",
		label: "赤金点数",
		amountUnit: "赤金点数",
		amountFactor: 500,
		value: (e) => e.pureGoldPoint
	},
	{
		resource: "中级作战记录",
		label: "中级作战记录（经验）",
		amountUnit: "经验",
		amountFactor: xn,
		value: (e) => e.experience
	},
	{
		resource: "无人机",
		label: "无人机",
		amountUnit: "无人机",
		amountFactor: 1,
		value: (e) => e.drone
	},
	{
		resource: "信用",
		label: "信用",
		amountUnit: "信用",
		amountFactor: 1,
		value: (e) => e.credit
	},
	{
		resource: "公开招募标签刷新次数",
		label: "公开招募标签刷新次数",
		amountUnit: "次",
		amountFactor: 1,
		value: (e) => e.recruitRefresh
	},
	{
		resource: "精英材料",
		label: "精英材料",
		amountUnit: "件",
		amountFactor: 1,
		value: (e) => e.recycleItemSanity
	},
	{
		resource: "源石碎片",
		label: "源石碎片",
		amountUnit: "源石碎片",
		amountFactor: 1,
		value: (e) => e.originiumShard
	}
];
function Tn(e) {
	return e * 60 / 3;
}
function En(e) {
	let t = e.goldExperienceRatio > 0 ? e.lmd / e.goldExperienceRatio : 0, n = t * xn, r = I("中级作战记录", void 0)?.hours ?? 0, i = I("赤金", void 0)?.hours ?? 0, a = Tn(r), o = a > 0 ? n / a : 0, s = o * Tn(i), c = (gt.productAmount * e.orundum - Tn(gt.hours) * o) / gt.materialAmount;
	return {
		lmd: e.lmd,
		goldExperienceRatio: e.goldExperienceRatio,
		orundum: e.orundum,
		pureGoldPoint: s / 500,
		experience: t,
		drone: o,
		credit: e.credit,
		recruitRefresh: e.recruitRefresh,
		originiumShard: c,
		recycleItemSanity: e.recycleItemSanity ?? null
	};
}
function Dn(e, t, n) {
	if (n === 0) return;
	let r = A(t);
	e[r] = (e[r] ?? 0) + n;
}
function On(e, t, n) {
	let r = t.effectiveAmountPerHour ?? t.amountPerHour;
	t.product === "线索" ? Dn(e, "信用", r * n * (t.conversion?.amountPerUnit ?? 0)) : Dn(e, t.product, r * n);
	let i = t.effectiveMaterialPerHour ?? t.materialPerHour ?? {};
	Object.entries(i).forEach(([t, r]) => {
		Dn(e, t, r * n);
	});
}
function kn(e, t) {
	let n = [], r = 0, i = new Map(Object.entries(t.materials ?? {}));
	for (let t of Object.keys(e)) !i.has(t) && !wn.some((e) => e.resource === t) && i.set(t, null);
	return {
		items: [...wn.filter((e) => !i.has(e.resource)), ...Array.from(i, ([e, t]) => ({
			resource: e,
			label: e,
			amountUnit: e,
			amountFactor: 1,
			value: () => t
		}))].flatMap((i) => {
			let a = e[i.resource] ?? 0;
			if (Math.abs(a) <= 1e-6) return [];
			let o = a * i.amountFactor, s = i.value(t);
			if (s === null) return n.push(i.label), [{
				resource: i.resource,
				label: i.label,
				amount: o,
				amountUnit: i.amountUnit
			}];
			let c = s === 0 ? 0 : o * s;
			return r += c, [{
				resource: i.resource,
				label: i.label,
				amount: o,
				amountUnit: i.amountUnit,
				sanityPerUnit: s,
				contribution: c
			}];
		}),
		total: r,
		complete: n.length === 0,
		missing: n
	};
}
function An() {
	return wn;
}
//#endregion
//#region src/utils/efficiency/calculate.ts
function jn(e) {
	return e.ruleset ?? F;
}
function Mn(e) {
	return e.effect.stat === "facBase" || ii(e);
}
function Nn(e, t, n, r, i, a, o) {
	let s = oe(n, t);
	return v({
		operatorId: s?.id ?? t,
		facility: r.type,
		operatorSkillFile: s?.skillFile,
		maxEliteLevel: s?.maxEliteLevel,
		manualElite: i.elite,
		manualLevel: i.level,
		profile: e,
		treatSkillsAsUnlocked: a,
		dormitoryDefaultIncludesMoodRecovery: o
	});
}
function Pn(e, t) {
	let n = Number(e.unlock?.value ?? 0);
	return e.unlock?.type === "level" ? (t.level ?? 30) >= n : (t.elite ?? 0) >= n;
}
function Fn(e, t, n, r) {
	let i = t ? t.chains.filter((e) => e.room === n).flatMap((e) => {
		let t = e.stages.filter((e) => Pn(e, r)).at(-1);
		return t ? t.effects.map((e) => ({
			skill: t.name,
			effect: e
		})) : [];
	}) : [], a = ue(e), o = Jt[n];
	return a !== void 0 && o !== void 0 ? [...i, {
		skill: `${e}效率`,
		effect: {
			target: n,
			stat: o,
			value: a
		}
	}] : i;
}
function In(e, t, n, r = !1, i = !1) {
	let a = vt(e.layout), o = t.ruleset ?? F, s = we(e);
	return e.plans.map((c, l) => {
		let u = Math.max(0, Number(s.durations[l] ?? c.duration ?? o.defaultDurationMinutes) / 60), d = [], f = [], p = [];
		return a.forEach((a) => {
			let o = z(e, l, a);
			function s(e, s, c) {
				if (!e) return;
				let u = oe(t, e);
				!u && !ge(e, t) && p.push(`队列 ${l + 1}：找不到干员“${e}”的技能数据`);
				let m = tn(o, e), h = ge(e, t), g = Nn(n, e, t, a, m, r, i), _ = {
					...m,
					elite: g.elite,
					level: g.level
				}, v = {
					name: e,
					facility: a,
					assignment: o,
					index: s,
					state: _,
					profile: u,
					skillFile: u?.skillFile,
					selected: Fn(e, u?.skillFile, a.type, _).filter(({ effect: e }) => !c || e.stat === "tradeOrder" && e.order?.type !== "tailor"),
					explicitMood: !c && !h && Object.prototype.hasOwnProperty.call(m, "mood"),
					moodStart: c || h ? 24 : R(m.mood ?? 24),
					moodEnd: c || h ? 24 : R(m.mood ?? 24),
					costRate: 0,
					moodRateDetails: [],
					working: !0,
					workHoursBefore: 0,
					fiammettaForced: !1
				};
				(c ? f : d).push(v);
			}
			(o.operators ?? []).forEach((e, t) => s(e, t, !1));
			let c = e.settings?.runOrderEnabled === !0, u = A(o.product ?? "龙门币") === "龙门币";
			c && a.type === "trading" && u && (o.runOrderOperators ?? []).forEach((e, t) => s(e, t, !0));
		}), {
			catalog: t,
			ruleset: o,
			document: e,
			plan: c,
			settings: e.settings ?? {},
			index: l,
			durationHours: u,
			facilities: a,
			placements: d,
			runOrderPlacements: f,
			active: [],
			basePoints: {},
			basePointDetails: [],
			statValues: /* @__PURE__ */ new Map(),
			moodWarnings: [],
			autoRestWarnings: [],
			dormitoryRecoveries: [],
			fiammettaWarnings: [],
			warnings: p
		};
	});
}
function Ln(e) {
	return dt.includes(e.facility.type);
}
function Rn(e, t) {
	return e.facility.type !== "dormitory" && !ge(e.name, t);
}
function zn(e) {
	return e.placements.find((e) => e.name === "菲亚梅塔" && e.facility.type === "dormitory");
}
function Bn(e, t, n) {
	let r = {}, i = tn(r, Ut), a = Nn(e.settings.progressionProfile, Ut, e.catalog, t, i, e.settings.treatSkillsAsUnlocked ?? !1, e.settings.dormitoryDefaultIncludesMoodRecovery ?? !1), o = {
		...i,
		elite: a.elite,
		level: a.level
	}, s = oe(e.catalog, Ut);
	return {
		name: Ut,
		facility: t,
		assignment: r,
		index: n,
		state: o,
		profile: s,
		skillFile: s?.skillFile,
		selected: Fn(Ut, s?.skillFile, "dormitory", o),
		explicitMood: !1,
		moodStart: 24,
		moodEnd: 24,
		costRate: 0,
		moodRateDetails: [],
		working: !0,
		workHoursBefore: 0,
		fiammettaForced: !1
	};
}
function Vn(e, t, n) {
	function r(t, n) {
		return !e.placements.some((e) => e.facility.id === t.id && e.index === n);
	}
	let i = e.facilities.find((e) => e.id === n?.facilityId);
	if (t === "queue" && i?.type === "dormitory" && n && r(i, n.slotIndex)) return {
		facility: i,
		slotIndex: n.slotIndex
	};
	let a = e.facilities.filter((e) => e.type === "dormitory").sort((e, n) => t === "direct" ? e.level - n.level || e.index - n.index : n.level - e.level || e.index - n.index);
	for (let e of a) {
		let t = Array.from({ length: Be("dormitory", e.level) }, (e, t) => t).find((t) => r(e, t));
		if (t !== void 0) return {
			facility: e,
			slotIndex: t
		};
	}
}
function Hn(e) {
	let t = Pr(e[0]?.settings ?? {}), n = e.findIndex((e, t) => Fr(e, t));
	if (n < 0) return;
	let r, i = t === "queue" ? n : 0;
	e.forEach((n, a) => {
		let o = e[(i + a) % e.length];
		if (!o) return;
		let s = zn(o);
		if (s) {
			r = {
				facilityId: s.facility.id,
				slotIndex: s.index
			};
			return;
		}
		let c = Vn(o, t, t === "queue" ? r : void 0);
		c && (o.placements.push(Bn(o, c.facility, c.slotIndex)), r = {
			facilityId: c.facility.id,
			slotIndex: c.slotIndex
		});
	});
}
function B(e) {
	return e.working && (!Ln(e) || e.moodStart > 1e-6);
}
function V(e, t) {
	return e.placements.filter((e) => e.facility.id === t.id);
}
function Un(e, t) {
	return e.placements.filter((e) => e.facility.type === t);
}
function H(e, t = !1) {
	return !t || e.moodStart > 1e-6;
}
function Wn(e, t, n) {
	if (Xt.has(e.stat) || e.stat === "facilityCount" || e.stat === "skillTagConvert") return [void 0];
	if (e.target === "training" || e.target === "processing") return [];
	if (e.target === "any") return e.facilities?.length ? n.filter((t) => e.facilities?.includes(t.type)) : n.filter((e) => dt.includes(e.type) || e.type === "dormitory");
	let r = e.target, i = n.filter((e) => e.type === r);
	return i.length === 0 ? [] : t.facility.type === r ? [t.facility] : i;
}
function Gn(e, t, n = "ge") {
	return n === "gt" ? e > t : n === "le" ? e <= t : n === "lt" ? e < t : e >= t;
}
function Kn(e, t) {
	return typeof t == "number" ? t : t ? e.basePoints[t] ?? 0 : 0;
}
function qn(e, t, n, r, i) {
	return i.terms[n]?.members?.includes(t) ? !0 : r.active.some((r) => r.effect.stat === "skillTagConvert" && r.effect.tagTo === n && r.owner.facility.id === e.facility.id && r.effect.tagFrom?.some((e) => i.terms[e]?.members?.includes(t)) === !0);
}
function Jn(e, t, n) {
	return t === "same" ? V(e, n.facility) : t ? Un(e, t) : [];
}
function Yn(e, t, n, r, i) {
	if (!e) return !0;
	let a;
	switch (e.type) {
		case "opAtFacility":
			a = Jn(r, e.facility, t).some((t) => t.name === String(e.op ?? "") && H(t, e.moodCheck));
			break;
		case "opInBase":
			a = r.placements.some((t) => t.name === String(e.op ?? "") && (!e.facilities?.length || e.facilities.includes(t.facility.type)) && H(t, e.moodCheck));
			break;
		case "opInFacilityAndTarget":
			a = r.placements.some((t) => t.name === String(e.op ?? "") && t.facility.type === e.facility && t.facility.id === n?.id && H(t, e.moodCheck));
			break;
		case "opGroupInFacility":
		case "opGroupNotInFacility": {
			let n = Jn(r, e.facility, t).filter((t) => H(t, e.moodCheck)).filter((n) => !e.other || n.name !== t.name).some((t) => E(i, e.group, t.name));
			a = e.type === "opGroupNotInFacility" ? !n : n;
			break;
		}
		case "opGroupCountInFacility":
			a = Jn(r, e.facility, t).filter((t) => H(t, e.moodCheck)).filter((t) => E(i, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length >= Number(e.min ?? 1);
			break;
		case "opGroupCountInBase":
			a = r.placements.filter((t) => !e.exclude?.includes(t.facility.type)).filter((t) => H(t, e.moodCheck)).filter((t) => E(i, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length >= Number(e.min ?? 1);
			break;
		case "onlySelf": {
			let e = r.placements.filter((e) => e.facility.id === t.facility.id && B(e));
			a = e.length === 1 && e[0]?.name === t.name;
			break;
		}
		case "clueExchanging":
			a = r.plan.rooms.meeting !== void 0 && r.settings.clueExchanging !== !1;
			break;
		case "moodCmp":
			a = Gn(t.moodStart, Number(e.value ?? 0), e.op);
			break;
		case "moodDrop":
			a = Gn(rr(t, r.durationHours), Number(e.value ?? 0), e.op ?? "gt");
			break;
		case "termCmp":
			a = Gn(Kn(r, e.a), Kn(r, e.b), e.op);
			break;
		case "statCmp": {
			let i = `${n?.id ?? t.facility.id}:${e.stat ?? ""}`, o = n?.type === "hire" ? bt(n.type, n.level, r.ruleset) : 0;
			a = Gn(r.statValues.get(i) ?? 0, Number(e.value ?? 0) + o, e.op);
			break;
		}
		case "workHours":
			a = t.workHoursBefore + r.durationHours >= Number(e.value ?? 0);
			break;
		default: a = !1;
	}
	return e.negate ? !a : a;
}
function Xn(e, t) {
	return e.facilities.filter((e) => e.type === t).length + e.active.filter((e) => e.effect.stat === "facilityCount" && e.effect.target === t).reduce((e, t) => e + Number(t.effect.value ?? 0), 0);
}
function Zn(e, t) {
	return t ? e.basePoints[t] ?? 0 : 0;
}
function Qn(e, t) {
	return e.selected.some((e) => e.skill === t && (e.effect.per?.source === "moodDrop" || e.effect.condition?.type === "moodDrop"));
}
function $n(e) {
	return Qn(e.owner, e.skill);
}
function er(e, t) {
	return e.moodStart <= 1e-6 ? 0 : e.costRate > 1e-6 ? Math.min(t, e.moodStart / e.costRate) : t;
}
function tr(e, t) {
	return R(e.moodStart - e.costRate * t);
}
function nr(e, t) {
	return 24 - tr(e, t);
}
function rr(e, t) {
	if (t <= 1e-6) return 0;
	let n = er(e, t);
	return n <= 1e-6 ? 0 : (nr(e, 0) + nr(e, n)) / 2 * (n / t);
}
function U(e) {
	return Number(e.value ?? 0) + Number(e.baseValue ?? 0);
}
function ir(e, t, n, r, i, a, o) {
	let s = r === "any" || !n ? t.facility : n;
	function c(e) {
		return e === "same" || !e ? V(i, s) : Un(i, e);
	}
	let l = 0;
	switch (e.source) {
		case "basePoint":
			l = Zn(i, e.term);
			break;
		case "facilityCount":
			l = Xn(i, e.facility ?? "power");
			break;
		case "facilityLevel":
			l = i.facilities.filter((t) => t.type === (e.facility ?? "trading")).reduce((e, t) => e + t.level, 0);
			break;
		case "facilityLevelTotal":
			l = i.facilities.reduce((e, t) => e + t.level, 0);
			break;
		case "ownLevel":
			l = n?.level ?? t.facility.level;
			break;
		case "trainLevel":
			l = i.facilities.filter((e) => e.type === "training").reduce((e, t) => e + t.level, 0);
			break;
		case "dormLevel":
			l = i.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level, 0);
			break;
		case "dormHere": {
			let e = t.facility.type === "dormitory" ? t.facility : void 0;
			if (!e) break;
			l = i.settings.dormFullTreat === !1 ? V(i, e).length : Be("dormitory", e.level);
			break;
		}
		case "dormOccupants":
			l = i.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + (i.settings.dormFullTreat === !1 ? V(i, t).length : Be("dormitory", t.level)), 0);
			break;
		case "dormOccupantsOwn":
			l = t.facility.type === "dormitory" ? V(i, t.facility).filter((e) => e.name !== t.name).length : 0;
			break;
		case "dormNotFull":
			l = t.facility.type === "dormitory" ? V(i, t.facility).filter((e) => e.moodStart < 24 - L).length : 0;
			break;
		case "recruitSlots":
			l = i.facilities.filter((e) => e.type === "hire").reduce((e, t) => e + Math.max(0, t.level - 1), 0);
			break;
		case "opCount":
			l = c(e.facility).filter((t) => H(t, e.moodCheck)).filter((n) => !e.other || n.name !== t.name).length;
			break;
		case "opGroupInBase":
			l = i.placements.filter((t) => !e.exclude?.includes(t.facility.type)).filter((t) => H(t, e.moodCheck)).filter((t) => E(a, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length;
			break;
		case "opGroupInFacility":
			l = c(e.facility).filter((t) => H(t, e.moodCheck)).filter((t) => E(a, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).filter((t) => !e.fullMood || t.moodStart >= 24 - 1e-6).length;
			break;
		case "baseFacilityWithGroup":
			l = i.facilities.filter((t) => V(i, t).some((t) => E(a, e.group, t.name) && H(t, e.moodCheck))).length;
			break;
		case "skillOwners": {
			let t = a.terms[e.term ?? ""]?.members ?? [];
			l = Un(i, "control").filter((t) => H(t, e.moodCheck)).filter((e) => e.selected.some((e) => t.includes(e.skill))).length;
			break;
		}
		case "skillTagCount":
			l = c(e.facility).filter((t) => H(t, e.moodCheck)).reduce((t, n) => t + n.selected.filter(({ skill: t }) => qn(n, t, e.tag ?? "", i, a)).length, 0);
			break;
		case "stat": {
			let r = e.stat ?? "", i = n?.id ?? t.facility.id, a = e.statScope === "targetFacility" ? o.bonusByFacility : o.sameFacilityBonusByFacility ?? o.bonusByFacility;
			l = Object.entries(a[i] ?? {}).filter(([n]) => !e.other || n !== t.name).reduce((e, [, t]) => e + (Number(t[r]) || 0), 0);
			break;
		}
		case "facCap":
			l = Object.values(o.capBoosts[e.stat ?? "storageCap"] ?? {}).reduce((e, t) => e + t, 0);
			break;
		case "capTier": {
			let t = e.tiers ?? [];
			l = Object.values(o.capBoosts[e.stat ?? "storageCap"] ?? {}).reduce((e, n) => {
				if (n <= 0 || t.length === 0) return e;
				let r = t.find((e) => e.cap === void 0 || n <= e.cap) ?? t[t.length - 1];
				return e + n * Number(r?.value ?? 0);
			}, 0);
			break;
		}
		case "moodDrop":
			l = rr(t, i.durationHours);
			break;
		case "orderLimitNet":
			l = o.capBoosts.orderLimit ? Object.values(o.capBoosts.orderLimit).reduce((e, t) => e + t, 0) : 0;
			break;
		case "droneLimit":
			l = jn(a).droneLimit;
			break;
		case "manuRecipes":
			l = new Set(i.facilities.filter((e) => e.type === "manufacture").map((e) => {
				let t = z(i.document, i.index, e);
				return I(t.product, t.sourceMaterial, jn(a))?.recipe;
			}).filter((e) => !!e)).size;
			break;
		case "abyssalBoost": {
			let t = c("same").filter((t) => E(a, e.group, t.name) && H(t, e.moodCheck)).length, n = i.placements.filter((e) => e.facility.type === "manufacture").filter((t) => E(a, e.group, t.name) && H(t, e.moodCheck)).length, r = t * n * Number(e.value ?? 0);
			return {
				value: e.capUnit === "value" ? Math.min(r, Number(e.cap ?? Infinity)) : r,
				count: t,
				times: t * n
			};
		}
		default: l = 0;
	}
	let u = Math.max(L, Number(e.per) || 1), d = e.floor ?? e.source !== "facCap" ? e.source === "stat" && e.statScope === "targetFacility" ? Math.floor(l / u) : Math.max(0, Math.floor(l / u)) : l / u, f = d * (Number(e.value) || 0);
	return {
		value: e.capUnit === "value" ? Math.min(f, Number(e.cap ?? Infinity)) : e.cap === void 0 ? f : Math.min(d, e.cap) * (Number(e.value) || 0),
		count: l,
		times: d
	};
}
function ar(e, t, n) {
	let r = 0, i = [];
	for (let a = 1; a <= Math.ceil(t); a += 1) {
		let o = Math.max(0, Math.min(1, t - (a - 1))), s = Math.min(e.startValue + (n + a - e.startHours) * e.step, e.cap);
		r += s * o, i.push({
			hour: a,
			weight: o,
			value: s
		});
	}
	return {
		value: t > 1e-6 ? r / t : 0,
		steps: i
	};
}
function or(e, t) {
	let n = Math.max(L, Number(e.per) || 1), r = e.floor ?? !0 ? Math.max(0, Math.floor(t / n)) : Math.max(0, t / n), i = r * (Number(e.value) || 0);
	return e.capUnit === "value" ? Math.min(i, Number(e.cap ?? Infinity)) : e.cap === void 0 ? i : Math.min(r, e.cap) * (Number(e.value) || 0);
}
function sr(e, t) {
	let n = Gn(t, Number(e.value ?? 0), e.op ?? "gt");
	return e.negate ? !n : n;
}
function cr(e, t, n, r, i, a) {
	let { effect: o, owner: s } = e, c = dr(i, a), l = er(s, n.durationHours);
	if (a > l + 1e-6 || a >= l - 1e-6 && tr(s, a) <= 1e-6) return 0;
	let u;
	if (u = o.per?.source === "moodDrop" ? U(o) + or(o.per, nr(s, a)) : o.curve ? Math.min(o.curve.startValue + (s.workHoursBefore + a - o.curve.startHours) * o.curve.step, o.curve.cap) : o.per ? U(o) + ir(o.per, s, t, o.target, n, r, c).value : U(o), o.condition?.type === "moodDrop" && !sr(o.condition, nr(s, a))) return 0;
	if (o.condition?.type === "workHours") {
		let e = Number(o.condition.value ?? 0);
		if (s.workHoursBefore + a < e) return 0;
	}
	return u;
}
function lr(e, t) {
	let { effect: n, owner: r } = e, i = er(r, t), a = [0, i], o = r.costRate;
	if (Math.abs(o) > 1e-6) {
		let e = nr(r, 0);
		function t(t) {
			let n = (t - e) / o;
			n > 1e-6 && n < i - 1e-6 && a.push(n);
		}
		if (n.per?.source === "moodDrop") {
			let e = Math.max(L, Number(n.per.per) || 1);
			for (let n = 0; n <= 24 + L; n += e) t(n);
		}
		n.condition?.type === "moodDrop" && t(Number(n.condition.value ?? 0));
	}
	if (n.condition?.type === "workHours") {
		let e = Number(n.condition.value ?? 0) - r.workHoursBefore;
		e > 1e-6 && e < i - 1e-6 && a.push(e);
	}
	return Array.from(new Set(a.map((e) => Math.max(0, e)))).sort((e, t) => e - t);
}
function ur(e, t, n, r, i) {
	let a = n.durationHours;
	if (a <= 1e-6) return 0;
	let o = Array.from(/* @__PURE__ */ new Set([...lr(e, a), ...(i.capacitySegments ?? []).flatMap(({ startHours: e, endHours: t }) => [e, t])])).sort((e, t) => e - t), s = 0;
	for (let a = 1; a < o.length; a += 1) {
		let c = o[a - 1] ?? 0, l = o[a] ?? c;
		l <= c + 1e-6 || (s += cr(e, t, n, r, i, (c + l) / 2) * (l - c));
	}
	return s / a;
}
function dr(e, t) {
	let n = e.capacitySegments, r = n?.find((e) => t >= e.startHours - 1e-6 && t < e.endHours - 1e-6) ?? (t <= (n?.at(-1)?.endHours ?? 0) + 1e-6 ? n?.at(-1) : void 0), i = e.bonusSegments?.find((e) => t >= e.startHours - 1e-6 && t < e.endHours - 1e-6) ?? (t <= (e.bonusSegments?.at(-1)?.endHours ?? 0) + 1e-6 ? e.bonusSegments?.at(-1) : void 0);
	return !r && !i ? e : {
		...e,
		...r ? { capBoosts: r.capBoosts } : {},
		...i ? {
			bonusByFacility: i.bonusByFacility,
			sameFacilityBonusByFacility: i.sameFacilityBonusByFacility
		} : {}
	};
}
function fr(e, t, n, r, i) {
	let a = e.effect.per, o = i.bonusSegments;
	if (a?.source !== "stat") return {
		value: 0,
		steps: []
	};
	if (!o) return {
		value: U(e.effect) + ir(a, e.owner, t, e.effect.target, n, r, i).value,
		steps: []
	};
	let s = o.flatMap((o) => {
		if (o.endHours <= o.startHours + 1e-6) return [];
		let s = (o.startHours + o.endHours) / 2, c = dr(i, s), l = $n(e) ? cr(e, t, n, r, c, s) : e.effect.condition?.type === "workHours" && e.owner.workHoursBefore + s < Number(e.effect.condition.value ?? 0) ? 0 : U(e.effect) + ir(a, e.owner, t, e.effect.target, n, r, c).value;
		return [{
			startHours: o.startHours,
			endHours: o.endHours,
			value: l
		}];
	});
	return {
		value: n.durationHours > 1e-6 ? s.reduce((e, t) => e + t.value * (t.endHours - t.startHours), 0) / n.durationHours : 0,
		steps: s
	};
}
function pr(e, t, n, r, i) {
	if (e.effect.per?.source !== "stat" || !i.bonusSegments) return;
	let { steps: a } = fr(e, t, n, r, i), o = [];
	if (a.forEach((e) => {
		let t = o[o.length - 1];
		t && Math.abs(t.value - e.value) <= 1e-6 ? t.endHours = e.endHours : o.push({ ...e });
	}), !(o.length < 2)) return {
		type: "stat",
		durationHours: n.durationHours,
		steps: o
	};
}
function mr(e, t, n, r, i) {
	let a = n.durationHours, o = i.capacitySegments;
	return a <= 1e-6 || !o || o.length === 0 ? 0 : o.reduce((a, o) => {
		let s = Math.max(0, o.endHours - o.startHours);
		if (s <= 1e-6) return a;
		let c = dr(i, (o.startHours + o.endHours) / 2), l = ir(e.effect.per, e.owner, t, e.effect.target, n, r, c);
		return a + (U(e.effect) + l.value) * s;
	}, 0) / a;
}
function hr(e, t) {
	if (e.effect.condition?.type !== "workHours") return;
	let n = Number(e.effect.condition.value ?? 0);
	return {
		threshold: n,
		activeHours: Math.max(0, Math.min(t.durationHours, e.owner.workHoursBefore + t.durationHours - n))
	};
}
function W(e, t, n, r, i) {
	if (e.effect.per?.source === "stat" && i.bonusSegments) return fr(e, t, n, r, i).value;
	if ($n(e)) return ur(e, t, n, r, i);
	if ((e.effect.per?.source === "facCap" || e.effect.per?.source === "capTier") && (i.capacitySegments?.length ?? 0) > 1) return mr(e, t, n, r, i);
	let { effect: a, owner: o } = e, s;
	s = a.curve ? ar(a.curve, n.durationHours, o.workHoursBefore).value : a.per ? U(a) + ir(a.per, o, t, a.target, n, r, i).value : U(a);
	let c = hr(e, n);
	return c && (s *= n.durationHours > 1e-6 ? c.activeHours / n.durationHours : 0), s;
}
function gr(e, t, n, r, i, a) {
	if ($n(e)) return cr(e, t, n, r, i, a);
	if (e.effect.condition?.type === "workHours" && e.owner.workHoursBefore + a < Number(e.effect.condition.value ?? 0)) return 0;
	let o = dr(i, a);
	if (e.effect.curve) {
		let t = Math.max(1, Math.ceil(a));
		return Math.min(e.effect.curve.startValue + (e.owner.workHoursBefore + t - e.effect.curve.startHours) * e.effect.curve.step, e.effect.curve.cap);
	}
	return e.effect.per ? U(e.effect) + ir(e.effect.per, e.owner, t, e.effect.target, n, r, o).value : U(e.effect);
}
function _r(e, t) {
	let { effect: n, owner: r } = e, i = hr(e, t);
	if (n.curve) {
		let e = ar(n.curve, t.durationHours, r.workHoursBefore);
		return {
			type: "curve",
			beforeHours: r.workHoursBefore,
			durationHours: t.durationHours,
			startValue: n.curve.startValue,
			startHours: n.curve.startHours,
			step: n.curve.step,
			cap: n.curve.cap,
			steps: e.steps,
			...i ? { workHours: i } : {}
		};
	}
	if (i) return {
		type: "workHours",
		beforeHours: r.workHoursBefore,
		durationHours: t.durationHours,
		threshold: i.threshold,
		activeHours: i.activeHours,
		baseValue: Number(n.value ?? 0) + Number(n.baseValue ?? 0)
	};
}
function vr(e, t, n, r) {
	let { effect: i, owner: a } = e;
	return !(e.target?.id !== n.id || i.other && t.name === a.name || i.scope === "op" && t.name !== i.op || i.scope === "room" && t.facility.id !== a.facility.id || i.moodBelow !== void 0 && !(t.moodStart < Number(i.moodBelow)) || i.scopeGroup && !E(r, i.scopeGroup, t.name) || !i.scope && i.target !== "any" && t.name !== a.name);
}
function yr(e, t, n, r) {
	return vr(e, t, n, r) && (!e.effect.group || E(r, e.effect.group, t.name));
}
function br(e, t) {
	return e.owner.name === t.name ? e.effect.scope === "self" ? !0 : e.effect.scope === "op" ? e.effect.op === t.name : e.effect.scope === void 0 && e.effect.target !== "any" : !1;
}
function xr(e, t, n = !1) {
	let r = [];
	function i(i, a) {
		B(i) && i.selected.forEach(({ skill: o, effect: s }) => {
			n && s.condition?.type === "statCmp" || Wn(s, i, e.facilities).forEach((e) => {
				(s.condition?.type === "moodDrop" && (Kt.has(s.stat) || Yt.has(s.stat)) || Yn(s.condition, i, e, a, t)) && r.push({
					owner: i,
					effect: s,
					skill: o,
					target: e
				});
			});
		});
	}
	e.placements.forEach((t) => i(t, e));
	let a = e.runOrderPlacements.length > 0 ? {
		...e,
		placements: [...e.placements, ...e.runOrderPlacements]
	} : e;
	return e.runOrderPlacements.forEach((e) => i(e, a)), r;
}
function Sr(e, t) {
	if (typeof e.cluePreference == "number" || e.cluePreference === "unowned" || e.cluePreference === "owned") return e.cluePreference;
	let n = e.text ?? "";
	return n.includes("尚未拥有") ? "unowned" : n.includes("已经拥有") ? "owned" : Object.entries(jn(t).cluePreferenceByFaction).find(([e]) => n.includes(e))?.[1];
}
function Cr(e) {
	return typeof e == "number" ? e : e === "unowned" ? 8 : 9;
}
function wr(e) {
	return [...new Set(e)].sort((e, t) => Cr(e) - Cr(t));
}
function Tr(e, t) {
	let n = /* @__PURE__ */ new Map();
	e.active.forEach((r) => {
		if (r.target?.id !== t.id || r.effect.stat !== "clueChance") return;
		let i = Sr(r.effect, e.catalog);
		if (i === void 0) return;
		let a = n.get(r.owner.name) ?? [];
		a.push(i), n.set(r.owner.name, a);
	});
	let r = Object.fromEntries([...n.entries()].map(([e, t]) => [e, wr(t)]));
	return {
		preferences: wr(Object.values(r).flat()),
		byOperator: r
	};
}
function Er(e, t) {
	let n = e.active.flatMap((n) => {
		let r = n.target;
		if (!r || r.type !== "dormitory" || n.effect.stat !== "moodRecover") return [];
		let { effect: i } = n;
		return [{
			contribution: {
				operator: n.owner.name,
				skill: n.skill,
				facilityId: r.id,
				value: W(n, r, e, t, $r()),
				...i.scope === void 0 ? {} : { scope: i.scope },
				...i.op === void 0 ? {} : { op: i.op },
				...i.moodBelow === void 0 ? {} : { moodBelow: i.moodBelow },
				...i.subjects === void 0 ? {} : { subjects: i.subjects },
				...i.scopeGroup === void 0 ? {} : { scopeGroup: i.scopeGroup },
				...i.maxGroup === void 0 ? {} : { maxGroup: i.maxGroup }
			},
			stack: i.stack,
			groupKey: i.maxGroup ?? `${i.target}|${i.stat}|${i.recipe ?? ""}`
		}];
	}), r = n.filter((e) => e.stack !== "max").map((e) => e.contribution), i = /* @__PURE__ */ new Map();
	return n.forEach((e) => {
		if (e.stack !== "max") return;
		let t = `${e.contribution.facilityId}|${e.contribution.operator}|${e.groupKey}`, n = i.get(t) ?? [];
		n.push(e), i.set(t, n);
	}), i.forEach((e) => {
		let t = e.reduce((e, t) => t.contribution.value > e.contribution.value ? t : e);
		r.push(t.contribution);
	}), r;
}
function Dr(e, t, n) {
	let r = e[t] ?? (e[t] = []), i = r.find((e) => e.kind === n.kind && e.operator === n.operator && e.skill === n.skill && e.facility === n.facility && e.facilityIndex === n.facilityIndex && e.slotIndex === n.slotIndex && e.from === n.from && e.rate === n.rate);
	i ? i.value += n.value : r.push(n);
}
function Or(e) {
	let t = e.filter((e) => e.effect.stat === "basePointConvert" && !!e.effect.from && !!e.effect.to), n = [];
	for (; t.length > 0;) {
		let e = t.findIndex((e) => !t.some((t) => t !== e && t.effect.to === e.effect.from)), [r] = t.splice(e >= 0 ? e : 0, 1);
		r && n.push(r);
	}
	return n;
}
function kr(e) {
	return e.effect.stat === "basePointGain" && e.effect.per?.source === "basePoint" && e.effect.per.term === e.effect.term;
}
function Ar(e, t, n, r) {
	let i = {}, a = {};
	return e.basePoints = i, e.facilities.filter((e) => e.type === "manufacture").filter((t) => {
		let n = z(e.document, e.index, t);
		return I(n.product, n.sourceMaterial, e.ruleset)?.recipe === "贵金属";
	}).forEach((e) => {
		i["cc.t.flow_gold"] = (i["cc.t.flow_gold"] ?? 0) + 1, Dr(a, "cc.t.flow_gold", {
			kind: "gain",
			operator: "生产赤金",
			facility: "manufacture",
			facilityIndex: e.index,
			slotIndex: 0,
			value: 1
		});
	}), e.basePoints = { ...i }, t.filter(kr).forEach((t) => {
		let o = t.effect.term;
		if (!o) return;
		let s = W(t, t.target, e, n, r);
		i[o] = (i[o] ?? 0) + s, s > 1e-6 && Dr(a, o, {
			kind: "gain",
			operator: t.owner.name,
			skill: t.skill,
			facility: t.owner.facility.type,
			facilityIndex: t.owner.facility.index,
			slotIndex: t.owner.index,
			value: s
		});
	}), e.basePoints = i, t.filter((e) => e.effect.stat === "basePointGain").filter((e) => !kr(e)).forEach((t) => {
		let o = t.effect.term;
		if (!o) return;
		let s = W(t, t.target, e, n, r);
		i[o] = (i[o] ?? 0) + s, s > 1e-6 && Dr(a, o, {
			kind: "gain",
			operator: t.owner.name,
			skill: t.skill,
			facility: t.owner.facility.type,
			facilityIndex: t.owner.facility.index,
			slotIndex: t.owner.index,
			value: s
		});
	}), Or(t).forEach((e) => {
		let t = e.effect.from, n = e.effect.to;
		if (!t || !n) return;
		let r = Math.max(0, (i[t] ?? 0) * Number(e.effect.rate ?? 0));
		i[n] = (i[n] ?? 0) + r, r > 1e-6 && Dr(a, n, {
			kind: "convert",
			operator: e.owner.name,
			skill: e.skill,
			facility: e.owner.facility.type,
			facilityIndex: e.owner.facility.index,
			slotIndex: e.owner.index,
			value: r,
			from: t,
			rate: Number(e.effect.rate ?? 0)
		});
	}), {
		points: i,
		details: Object.entries(i).filter(([t, n]) => n > 1e-6 && (t !== "cc.t.flow_gold" || en(e))).map(([e, t]) => ({
			term: e,
			value: t,
			sources: [...a[e] ?? []].sort(Ht)
		})).sort((e, t) => Vt(e, t, n.terms))
	};
}
function jr(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	return e.facilities.forEach((i) => {
		let a = {
			capBoosts: {},
			bonusByFacility: {}
		}, o = ni(e, i), s = si(e, i, n, t, a, Qt, /* @__PURE__ */ new Set([...Kt, "facBase"]), "base"), c = si(e, i, n, t, a, o, Kt, "combination"), l = si(e, i, n, t, a, o, Kt, "combination", "stat"), u = V(e, i).reduce((t, n) => t + mi(i, n, e.ruleset), 0), d = bt(i.type, i.level, e.ruleset);
		if (i.type === "meeting") {
			let t = e.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
			d += St(t);
		}
		r.set(`${i.id}:${i.type === "hire" ? "hireSpd" : i.type === "trading" ? "tradeSpd" : i.type === "manufacture" ? "manuProd" : i.type === "recycle" ? "recycleSpd" : "clueSpeed"}`, d + s.total + u + c.total + l.total);
	}), r;
}
function Mr(e, t, n, r) {
	if (ge(t.name, n) || !B(t) || !Ln(t)) return {
		rate: 0,
		details: []
	};
	let i = [{
		kind: "base",
		value: 1
	}], a = Un(e, "control").filter((e) => B(e)).length, o = 1 - a * .05;
	if (a > 0 && i.push({
		kind: "controlWorkers",
		value: -a * .05,
		count: a
	}), t.facility.type === "trading" || t.facility.type === "manufacture") {
		let n = V(e, t.facility).filter((e) => B(e)).length;
		n >= 3 ? (o -= .1, i.push({
			kind: "facilityWorkers",
			value: -.1,
			count: n
		})) : n === 2 && (o -= .05, i.push({
			kind: "facilityWorkers",
			value: -.05,
			count: n
		}));
	}
	let s = e.active.filter((e) => e.effect.stat === "zeroOpMood");
	return Nr(e, t, n, r).flatMap(({ item: e, value: r }) => {
		let i = e.effect.stat === "moodRecover" ? -r : r;
		return s.some((r) => yr(r, t, t.facility, n) && (br(e, t) || r.effect.target === "control" && r.target?.id === e.target?.id)) ? [] : [{
			cost: i,
			detail: {
				kind: "skill",
				value: i,
				operator: e.owner.name,
				skill: e.skill,
				stat: e.effect.stat
			}
		}];
	}).forEach(({ cost: e, detail: t }) => {
		o += e, i.push(t);
	}), {
		rate: o,
		details: i
	};
}
function Nr(e, t, n, r) {
	let i = [], a = /* @__PURE__ */ new Map();
	e.active.filter((e) => e.effect.stat === "moodCost" || e.effect.stat === "moodRecover").filter((e) => vr(e, t, t.facility, n)).forEach((o) => {
		let s = W(o, t.facility, e, n, r);
		if (o.effect.stack !== "max") {
			i.push({
				item: o,
				value: s
			});
			return;
		}
		let c = o.effect.maxGroup ?? `${o.effect.target}|${o.effect.stat}|${o.effect.recipe ?? ""}`, l = a.get(c) ?? /* @__PURE__ */ new Map(), u = l.get(o.owner.name) ?? [];
		u.push({
			item: o,
			value: s
		}), l.set(o.owner.name, u), a.set(c, l);
	});
	let o = [...i];
	return a.forEach((e) => {
		let t = "", n = -Infinity;
		e.forEach((e, r) => {
			let i = e.reduce((e, t) => e + t.value, 0);
			i < n || (t = r, n = i);
		}), t && o.push(...e.get(t) ?? []);
	}), o;
}
function Pr(e) {
	return e.fiammettaMode === "queue" ? "queue" : "direct";
}
function Fr(e, t) {
	return (Pr(e.settings) === "queue" ? e.document.fiammetta?.queue?.[t] : t === 0 ? e.document.fiammetta?.direct : void 0)?.operators?.find(Boolean);
}
function Ir(e) {
	return e.fiammetta?.direct?.operators?.filter(Boolean) ?? [];
}
function Lr(e, t, n) {
	return Pr(e.settings) === "queue" ? Fr(e, t) === n : Ir(e.document).includes(n);
}
function Rr(e, t) {
	return t.name === "菲亚梅塔" ? !1 : Pr(e.settings) === "queue" ? Fr(e, e.index) === t.name : Ir(e.document).includes(t.name);
}
function zr(e, t) {
	let n = e.placements.find((e) => e.name === "菲亚梅塔" && e.facility.type === "dormitory");
	return n ? n.selected.filter(({ effect: e }) => e.stat === "moodRecover").reduce((r, { effect: i, skill: a }) => r + W({
		owner: n,
		effect: i,
		skill: a,
		target: n.facility
	}, n.facility, e, t, $r()), 0) : 0;
}
function Br(e, t) {
	e.forEach((e) => {
		e.fiammettaWarnings = [];
	});
	let n = Pr(e[0]?.settings ?? {}), r = [];
	if (n === "queue") {
		let i = 24;
		return e.forEach((n, a) => {
			let o = Fr(n, a), s = (a - 1 + e.length) % e.length, c = o ? e[s]?.placements.find((e) => e.name === o) : void 0, l = o ? c?.moodEnd ?? 24 : i;
			o && i < 24 - 1e-6 && e.length > 1 && n.fiammettaWarnings.push(`菲亚梅塔在${a + 1}队列使用时心情未满`), o && (i = l);
			let u = i, d = zr(n, t), f = d * n.durationHours > 1e-6 ? d * n.durationHours : 0, p = R(i + (d > 1e-6 ? f : 0));
			n.fiammetta = {
				...o ? { target: o } : {},
				targetMood: l,
				start: u,
				end: p,
				recoverRate: d,
				recoverHours: f,
				resting: d > L
			}, r.push(n.fiammetta), i = p;
		}), {
			mode: n,
			plans: r,
			directTargets: [],
			totalConsumption: 0,
			totalRecovery: r.reduce((e, t) => e + (t?.recoverHours ?? 0), 0)
		};
	}
	let i = Ir(e[0].document), a = 0, o = 0;
	return e.forEach((e) => {
		let n = zr(e, t), s = n * e.durationHours;
		o += s, e.placements.forEach((t) => {
			i.includes(t.name) && Ln(t) && (a += t.costRate * e.durationHours);
		}), e.fiammetta = {
			target: i[e.index],
			targetMood: (i[e.index], 24),
			start: 24,
			end: 24,
			recoverRate: n,
			recoverHours: s,
			resting: n > L
		}, r.push(e.fiammetta);
	}), a > o + 1e-6 && i.length > 0 && e[0]?.fiammettaWarnings.push("菲亚梅塔无法完全恢复这些干员心情"), {
		mode: n,
		plans: r,
		directTargets: i,
		totalConsumption: a,
		totalRecovery: o
	};
}
function Vr(e, t, n) {
	for (let r = 1; r <= e.length; r += 1) {
		let i = e[(t + r) % e.length]?.placements.find((e) => e.name === n && Ln(e));
		if (i) return i.fiammettaForced ? 24 : i.explicitMood ? R(i.state.mood ?? 24) : 24;
	}
	return 24;
}
function Hr(e, t) {
	let n = /* @__PURE__ */ new Map();
	for (let { facility: r, name: i } of t.placements) r.type === "dormitory" && n.set(i, Vr(e, t.index, i));
	return n;
}
function Ur(e, t, n, r) {
	let { effect: i, owner: a } = e;
	return !(e.target?.id !== n.id || i.other && t.name === a.name || i.scope === "self" && t.name !== a.name || i.scope === "op" && t.name !== i.op || i.scope === "room" && a.facility.type === "dormitory" && a.facility.id !== n.id || i.op && t.name !== i.op || i.moodBelow !== void 0 && !(t.moodStart < Number(i.moodBelow)) || i.scopeGroup && !E(r, i.scopeGroup, t.name) || !i.scope && i.target !== "any" && t.name !== a.name);
}
function Wr(e, t, n) {
	let { catalog: r } = n;
	return W(e, t.facility, n, r, $r()) + (e.effect.targetBonuses ?? []).reduce((e, n) => e + (n.targets.some((e) => e.op === t.name || e.scopeGroup !== void 0 && E(r, e.scopeGroup, t.name)) ? n.value : 0), 0);
}
function Gr(e) {
	return 1.5 + .5 * e.level;
}
function Kr(e, t, n, r, i) {
	let a = 0, o = /* @__PURE__ */ new Map();
	function s(e, n) {
		if (a += e, !i || !n) return;
		let { effect: r } = n, o = t === "shared" && r.maxGroup !== "dormRec-overall" && (r.scope === "op" || r.op !== void 0 || r.moodBelow !== void 0 || r.scopeGroup !== void 0);
		i.push({
			operator: n.owner.name,
			skill: n.skill,
			distribution: o ? "specific" : t,
			value: e
		});
	}
	return e.forEach((e) => {
		let t = Wr(e, n, r);
		if (e.effect.stack !== "max") {
			s(t, e);
			return;
		}
		let i = e.effect.maxGroup ?? `${e.effect.target}|${e.effect.stat}|${e.effect.recipe ?? ""}`, c = o.get(i) ?? { value: -Infinity };
		t > c.value ? (c.value = t, c.item = e) : Number.isNaN(t) && (a = NaN), o.set(i, c);
	}), o.forEach(({ item: e, value: t }) => s(t, e)), a;
}
function qr(e, t, n, r, i) {
	let { catalog: a } = e, o = t.facility, s = e.active.filter((e) => e.target?.id === o.id && e.effect.stat === "moodRecover"), c = s.filter((e) => e.owner.name === t.name);
	function l(n, r) {
		return Kr(n, r, t, e, i);
	}
	if (c.some((e) => e.effect.blockOtherRecovery === !0)) return {
		rate: l(c.filter((e) => e.effect.scope === "self"), "self"),
		blocksOtherRecovery: !0
	};
	function u(e) {
		return Ur(e, t, o, a);
	}
	let d = s.filter((e) => e.effect.subjects === void 0 && (e.effect.scope === "room" || e.owner.facility.type !== "dormitory") && u(e)), f = c.filter((e) => e.effect.scope === "self" && u(e)), p = n.filter((e) => e.moodStart < (r.get(e.name) ?? 24) - L), m = s.filter((e) => e.effect.subjects === "single" && p.filter((t) => Ur(e, t, o, a)).sort((e, t) => e.moodStart - t.moodStart || e.index - t.index)[0]?.name === t.name && u(e)), h = p.length, g = h > 0 ? s.filter((e) => e.effect.subjects === "spread").filter(u).map((t) => ({
		...t,
		effect: {
			...t.effect,
			value: W(t, o, e, a, $r()) / h,
			baseValue: void 0,
			per: void 0,
			curve: void 0
		}
	})) : [];
	return {
		rate: Gr(o) + l(d, "shared") + l(f, "self") + l(m, "single") + l(g, "spread"),
		blocksOtherRecovery: !1
	};
}
function Jr(e, t, n = /* @__PURE__ */ new Map(), r = e.placements, i = /* @__PURE__ */ new Set()) {
	let a = r.filter((e) => e.facility.type === "dormitory"), o = Er(e, e.catalog);
	return e.facilities.filter((e) => e.type === "dormitory").map((r) => {
		let s = e.placements.filter((e) => e.facility.id === r.id), c = a.filter((e) => e.facility.id === r.id).flatMap((a) => {
			let o = s.find((e) => e.name === a.name);
			if (!o) return [];
			let c = [], { rate: l, blocksOtherRecovery: u } = qr(e, o, s, t, c), d = n.get(`${r.id}|${o.name}`);
			return [{
				operator: o.name,
				slotIndex: o.index,
				...i.has(o.name) ? { automaticRest: !0 } : {},
				rate: l,
				contributions: c,
				...u ? { blocksOtherRecovery: !0 } : {},
				...d ? {
					startMood: d.startMood,
					expectedMood: d.expectedMood,
					recoveredMood: d.endMood - d.startMood,
					endMood: d.endMood
				} : {}
			}];
		});
		return {
			facilityId: r.id,
			facilityIndex: r.index,
			baseRate: Gr(r),
			contributions: o.filter((e) => e.facilityId === r.id),
			operators: c
		};
	});
}
function Yr(e, t, n, r, i, a) {
	let o = tn(t.assignment, t.name), s = Nn(e.settings.progressionProfile, t.name, a, n, o, e.settings.treatSkillsAsUnlocked ?? !1, e.settings.dormitoryDefaultIncludesMoodRecovery ?? !1), c = {
		...o,
		elite: s.elite,
		level: s.level
	}, l = oe(a, t.name);
	return {
		...t,
		facility: n,
		assignment: z(e.document, e.index, n),
		index: r,
		state: c,
		profile: l,
		skillFile: l?.skillFile,
		selected: Fn(t.name, l?.skillFile, "dormitory", c),
		explicitMood: !1,
		moodStart: i,
		moodEnd: i,
		costRate: 0,
		moodRateDetails: [],
		working: !0,
		workHoursBefore: 0,
		fiammettaForced: !1
	};
}
function Xr(e, t) {
	e.forEach((n, r) => {
		if (n.dormitoryRecoveries = [], e.length <= 1) {
			n.dormitoryRecoveries = Jr(n, Hr(e, n));
			return;
		}
		let i = e[(r - 1 + e.length) % e.length];
		if (!i) return;
		n.autoRestWarnings = [], n.dormitoryRecoveries = [];
		let a = [];
		i.placements.forEach((i, o) => {
			if (!Rn(i, t) || Lr(n, r, i.name)) return;
			let s = Vr(e, r, i.name);
			if (i.moodEnd >= s - 1e-6) return;
			let c = n.placements.find((e) => e.name === i.name);
			n.placements.some((e) => e.name === i.name && e.facility.type !== "dormitory" && B(e)) || a.some((e) => e.source.name === i.name) || a.push({
				source: i,
				current: c,
				expectedMood: s,
				startMood: i.moodEnd,
				order: o
			});
		}), a.sort((e, t) => e.startMood - t.startMood || e.order - t.order);
		let o = n.facilities.filter((e) => e.type === "dormitory").sort((e, t) => t.level - e.level || e.index - t.index), s = new Map(o.map((e) => [e.id, new Set(n.placements.filter((t) => t.facility.id === e.id).map((e) => e.index))]));
		a.forEach((e) => {
			let t = n.placements.find((t) => t.name === e.source.name && t.facility.type === "dormitory");
			if (t) {
				e.dormitory = t.facility, e.slotIndex = t.index, e.restPlacement = t;
				return;
			}
			for (let t of o) {
				let n = Be("dormitory", t.level), r = s.get(t.id) ?? /* @__PURE__ */ new Set(), i = Array.from({ length: n }, (e, t) => t).find((e) => !r.has(e));
				if (i !== void 0) {
					r.add(i), s.set(t.id, r), e.dormitory = t, e.slotIndex = i;
					break;
				}
			}
		});
		let c = n.placements, l = n.active, u = /* @__PURE__ */ new Set(), d = /* @__PURE__ */ new Map(), f = [], p = /* @__PURE__ */ new Set();
		a.forEach((e) => {
			if (!e.dormitory || e.slotIndex === void 0) {
				n.autoRestWarnings.push({
					operator: e.source.name,
					reason: "no-space",
					startMood: e.startMood,
					endMood: e.startMood,
					expectedMood: e.expectedMood
				});
				return;
			}
			if (e.restPlacement) {
				p.add(e.source.name), d.set(e.restPlacement, {
					start: e.restPlacement.moodStart,
					end: e.restPlacement.moodEnd
				}), e.restPlacement.moodStart = e.startMood, e.restPlacement.moodEnd = e.startMood;
				return;
			}
			e.current && u.add(e.current), p.add(e.source.name), f.push(Yr(n, e.current ?? e.source, e.dormitory, e.slotIndex, e.startMood, t));
		});
		try {
			n.placements = [...c.filter((e) => !u.has(e)), ...f], n.active = xr(n, t);
			let r = Hr(e, n), i = /* @__PURE__ */ new Map();
			a.forEach((e) => {
				if (!e.dormitory || e.slotIndex === void 0) return;
				let t = e.restPlacement ?? f.find((t) => t.name === e.source.name);
				if (!t) return;
				let { rate: a } = qr(n, t, n.placements.filter((t) => t.facility.id === e.dormitory?.id), r), o = Math.min(e.expectedMood, R(e.startMood + a * n.durationHours));
				i.set(`${e.dormitory.id}|${e.source.name}`, {
					startMood: e.startMood,
					expectedMood: e.expectedMood,
					endMood: o
				}), o < e.expectedMood - 1e-6 && n.autoRestWarnings.push({
					operator: e.source.name,
					reason: "not-recovered",
					startMood: e.startMood,
					endMood: o,
					expectedMood: e.expectedMood,
					facilityId: e.dormitory.id,
					facilityIndex: e.dormitory.index
				});
			}), n.dormitoryRecoveries = Jr(n, r, i, [...c, ...f], p);
		} finally {
			d.forEach((e, t) => {
				t.moodStart = e.start, t.moodEnd = e.end;
			}), n.placements = c, n.active = l;
		}
	});
}
function Zr(e, t) {
	Hn(e);
	function n(t, n) {
		if (e.length <= 1) return {};
		let r = e[(t - 1 + e.length) % e.length];
		return {
			placement: r?.placements.find(n),
			context: r
		};
	}
	function r(t, n) {
		if (e.length <= 1) return {};
		let r = e[(t - 1 + e.length) % e.length];
		return {
			placement: r?.placements.find((e) => e.name === n.name && e.facility.id === n.facility.id && e.index === n.index),
			context: r
		};
	}
	function i(e, t) {
		return n(e, (e) => e.name === t.name);
	}
	e.forEach((e) => {
		e.placements.forEach((t) => {
			t.fiammettaForced = Rr(e, t);
		});
	});
	let a = new Set(e.flatMap((e) => e.placements.filter((e) => e.fiammettaForced).map((e) => e.name))), o = new Set(e.length > 1 ? e[0]?.placements.map((e) => e.name).filter((n) => !a.has(n) && e.every((e) => {
		let r = e.placements.find((e) => e.name === n);
		return !!r && Rn(r, t) && !r.explicitMood;
	})).filter((t) => e.some((e) => {
		let n = e.placements.find((e) => e.name === t);
		return !!n && Ln(n);
	})) : []), s = /* @__PURE__ */ new Map();
	function c(e, n) {
		return !!e && Rn(e, t) && Rn(n, t);
	}
	function l(e, t) {
		return !!e && B(e) && e.moodEnd > 1e-6 && Ln(e) && Ln(t) && (!t.explicitMood || R(t.state.mood ?? 24) > 1e-6);
	}
	e.forEach((e, t) => {
		e.placements.forEach((e) => {
			let n = i(t, e).placement, a = c(n, e), o = r(t, e), u = o.placement, d = l(u, e), f = s.get(e.name);
			e.moodStart = e.fiammettaForced ? 24 : e.explicitMood ? R(e.state.mood ?? 24) : f === void 0 ? a ? n.moodEnd : 24 : f, e.working = !0, e.workHoursBefore = d ? u.workHoursBefore + (o.context?.durationHours ?? 0) : 0, e.moodEnd = e.moodStart;
		});
	});
	for (let n = 0; n < 16; n += 1) {
		let a = 0, u = 0;
		if (e.forEach((e, n) => {
			e.placements.forEach((e) => {
				let t = i(n, e).placement, o = c(t, e), u = r(n, e), d = u.placement, f = l(d, e), p = s.get(e.name), m = e.fiammettaForced ? 24 : e.explicitMood ? R(e.state.mood ?? 24) : p === void 0 ? o ? t.moodEnd : 24 : p;
				a = Math.max(a, Math.abs(m - e.moodStart)), e.moodStart = m, e.working = !0, e.workHoursBefore = f ? d.workHoursBefore + (u.context?.durationHours ?? 0) : 0;
			});
			let o = {
				capBoosts: {},
				bonusByFacility: {}
			};
			e.active = xr(e, t, !0);
			let d = Ar(e, e.active, t, o);
			e.basePoints = d.points, e.basePointDetails = d.details, e.statValues = jr(e, e.active, t), e.active = xr(e, t, !1);
			let f = Ar(e, e.active, t, o);
			e.basePoints = f.points, e.basePointDetails = f.details, e.placements.forEach((n) => {
				let r = Mr(e, n, t, o);
				n.costRate = r.rate, n.moodRateDetails = r.details;
				let i = Ln(n) ? R(n.moodStart - n.costRate * e.durationHours) : n.moodStart;
				u = Math.max(u, Math.abs(i - n.moodEnd)), n.moodEnd = i;
			});
		}), n === 7 && o.size > 0 && (o.forEach((t) => {
			let n = e.reduce((e, n) => e + (n.placements.find((e) => e.name === t)?.costRate ?? 0) * n.durationHours, 0);
			s.set(t, n < -1e-6 ? 24 : 0);
		}), a = Infinity), a <= 1e-6 && u <= 1e-6 && (o.size === 0 || s.size === o.size)) break;
	}
	e.forEach((e, n) => {
		e.moodWarnings = e.placements.flatMap((e) => {
			if (!e.explicitMood) return [];
			let r = i(n, e).placement, a = R(e.state.mood ?? 24);
			return !r || !Rn(r, t) || !Rn(e, t) || r.moodEnd >= a ? [] : [{
				operator: e.name,
				facility: e.facility.type,
				facilityId: e.facility.id,
				facilityIndex: e.facility.index,
				slotIndex: e.index,
				previousEnd: r.moodEnd,
				configuredStart: a
			}];
		});
	});
	let u = Br(e, t);
	return Xr(e, t), e.some((e, t) => Fr(e, t) !== void 0) && e.forEach((e) => {
		if (zn(e)) return;
		let t = e.fiammetta?.end ?? 24;
		e.autoRestWarnings.push({
			operator: Ut,
			reason: "no-space",
			startMood: t,
			endMood: t,
			expectedMood: 24
		});
	}), u;
}
function Qr(e, t, n = F) {
	return !e.recipe || !t.product ? !e.recipe : I(t.product, t.sourceMaterial, n)?.recipe === e.recipe;
}
function $r() {
	return {
		capBoosts: {},
		bonusByFacility: {}
	};
}
function ei(e, t, n, r, i) {
	return $n(e) ? cr(e, t, n, r, i, n.durationHours) : W(e, t, n, r, i);
}
function ti(e, t, n, r) {
	let i = $r(), a = z(e.document, e.index, t), o = t.type === "trading" ? e.ruleset.tradeOrderLimitByLevel[t.level] ?? 0 : 0, s = t.type === "manufacture" ? e.ruleset.manufactureStorageByLevel[t.level] ?? 0 : 0, c = {
		orderLimit: 0,
		storageCap: 0
	}, l = {
		orderLimit: {},
		storageCap: {}
	}, u = ri(e, t);
	r.filter((e) => e.target?.id === t.id && Yt.has(e.effect.stat)).filter((e) => !u.has(e.skill)).filter((e) => e.effect.per?.source !== "stat" && e.effect.per?.source !== "facCap" && e.effect.per?.source !== "capTier").filter((t) => Qr(t.effect, a, e.ruleset)).forEach((r) => {
		let a = ei(r, t, e, n, i);
		c[r.effect.stat] = (c[r.effect.stat] ?? 0) + a;
		let o = l[r.effect.stat] ?? (l[r.effect.stat] = {});
		o[r.owner.name] = (o[r.owner.name] ?? 0) + a;
	});
	let d = {
		capBoosts: l,
		bonusByFacility: {}
	};
	r.filter((e) => e.target?.id === t.id && Yt.has(e.effect.stat)).filter((e) => !u.has(e.skill)).filter((e) => ["facCap", "capTier"].includes(e.effect.per?.source ?? "")).filter((t) => Qr(t.effect, a, e.ruleset)).forEach((r) => {
		let i = ei(r, t, e, n, d);
		c[r.effect.stat] = (c[r.effect.stat] ?? 0) + i;
		let a = l[r.effect.stat] ?? (l[r.effect.stat] = {});
		a[r.owner.name] = (a[r.owner.name] ?? 0) + i;
	});
	let f = t.type === "trading" && r.some((e) => e.target?.id === t.id && !u.has(e.skill) && e.effect.per?.source === "stat" && e.effect.stat === "orderLimit"), p = {};
	if (t.type === "trading") {
		let e = c.orderLimit ?? 0;
		p.orderLimit = {
			base: o,
			skill: e,
			total: Math.max(1, o + e)
		};
	}
	if (t.type === "manufacture") {
		let e = c.storageCap ?? 0;
		p.storageCap = {
			base: s,
			skill: e,
			total: s + e
		};
	}
	return {
		attributes: p,
		rawOrderLimit: c.orderLimit ?? 0,
		capBoosts: l,
		linked: f,
		orderLimitNet: c.orderLimit ?? 0
	};
}
function ni(e, t) {
	let n = e.active.filter((e) => e.target?.id === t.id && e.effect.stat === "zeroOpBonus"), r = new Set(n.map((e) => e.owner.name));
	return r.size === 0 ? Qt : {
		operators: new Set(e.active.filter((e) => e.target?.id === t.id && !r.has(e.owner.name)).map((e) => e.owner.name)),
		exceptSources: new Set(n.flatMap((e) => e.effect.except ?? []))
	};
}
function ri(e, t) {
	return new Set(e.active.filter((e) => e.target?.id === t.id).flatMap((e) => e.effect.suppresses ?? []));
}
function ii(e) {
	return e.effect.stack === "max" && qt.has(e.effect.stat);
}
function ai(e, t) {
	let n = e.effect.per?.source;
	return Mn(e) || typeof n == "string" && t.has(n);
}
function oi(e, t) {
	return !t.operators.has(e.owner.name) || ai(e, t.exceptSources);
}
function si(e, t, n, r, i, a, o, s = "all", c = "regular", l) {
	let u = ri(e, t);
	function d(r) {
		let a = l === void 0 ? W(r, t, e, n, i) : gr(r, t, e, n, i, l), o = l === void 0 ? pr(r, t, e, n, i) : void 0;
		return {
			item: r,
			value: a,
			...o ? { calculation: o } : {}
		};
	}
	function f(e) {
		let t = Mn(e);
		return s === "all" || (s === "base" ? t : !t);
	}
	function p(e) {
		return c === "stat" ? e.effect.per?.source === "stat" : e.effect.per?.source !== "stat" && e.effect.per?.source !== "orderCount";
	}
	let m = [];
	r.filter((e) => e.target?.id === t.id && o.has(e.effect.stat)).filter(f).filter((n) => Qr(n.effect, z(e.document, e.index, t), e.ruleset)).filter((e) => e.effect.stat !== "tradeNetEff").filter(p).filter((e) => !["moodCost", "moodRecover"].includes(e.effect.stat)).filter((e) => e.effect.stack !== "max").filter((e) => !u.has(e.skill)).filter((e) => oi(e, a)).forEach((e) => m.push(d(e)));
	let h = /* @__PURE__ */ new Map();
	r.filter((e) => e.target?.id === t.id && o.has(e.effect.stat)).filter(f).filter((n) => Qr(n.effect, z(e.document, e.index, t), e.ruleset)).filter(p).filter((e) => e.effect.stack === "max").filter((e) => e.effect.stat !== "tradeNetEff").filter((e) => !u.has(e.skill)).filter((e) => oi(e, a)).forEach((e) => {
		let t = e.effect.maxGroup ?? `${e.effect.target}|${e.effect.stat}|${e.effect.recipe ?? ""}`, n = h.get(t) ?? /* @__PURE__ */ new Map(), r = n.get(e.owner.name) ?? [];
		r.push(d(e)), n.set(e.owner.name, r), h.set(t, n);
	});
	let g = m.reduce((e, t) => e + t.value, 0), _ = [...m];
	return h.forEach((e) => {
		let t = "", n = -Infinity;
		e.forEach((e, r) => {
			let i = e.reduce((e, t) => e + t.value, 0);
			i > n && (t = r, n = i);
		}), t && Number.isFinite(n) && (g += n, _.push(...e.get(t) ?? []));
	}), {
		total: g,
		details: _
	};
}
function ci(e, t, n, r, i, a) {
	let o = {};
	return e.facilities.forEach((s) => {
		let c = r.get(s.id), l = {
			capBoosts: n.get(s.id)?.capBoosts ?? {},
			bonusByFacility: o,
			...c ? { capacitySegments: c.segments } : {}
		}, u = ni(e, s), d = /* @__PURE__ */ new Set([
			"tradeSpd",
			"manuProd",
			"recycleSpd",
			"clueSpeed",
			"hireSpd",
			"droneCharge",
			"abyssalBoost"
		]), f = si(e, s, t, e.active.filter((e) => e.target?.id === s.id && (i === "targetFacility" || e.owner.facility.id === s.id) && !["facilityCount", "powerCount"].includes(e.effect.per?.source ?? "")), l, u, d, "combination", "regular", a), p = {};
		function m(e, t) {
			if (e.effect.excludeFromStat) return;
			let n = e.effect.stat === "tradeNetEff" || e.effect.stat === "tradeGapEff" ? "tradeSpd" : e.effect.stat, r = p[e.owner.name] ?? (p[e.owner.name] = {});
			r[n] = (r[n] ?? 0) + t;
		}
		if (f.details.forEach(({ item: e, value: t }) => m(e, t)), i === "targetFacility" && s.type === "trading") {
			let r = n.get(s.id);
			r && fi(e, s, t, r, e.active, l, u, f.total, 0).details.forEach(({ item: e, value: t }) => m(e, t));
		}
		o[s.id] = p;
	}), o;
}
function li(e, t) {
	let n = e.durationHours, r = [0, n];
	return e.active.filter((e) => Kt.has(e.effect.stat)).forEach((e) => {
		if (e.effect.curve) for (let e = 1; e < n - L; e += 1) r.push(e);
		e.effect.condition?.type === "workHours" && r.push(Number(e.effect.condition.value ?? 0) - e.owner.workHoursBefore), $n(e) && r.push(...lr(e, n));
	}), t.forEach(({ segments: e }) => {
		e.forEach(({ startHours: e, endHours: t }) => {
			r.push(e, t);
		});
	}), Array.from(new Set(r.map((e) => Math.max(0, Math.min(n, e))).sort((e, t) => e - t)));
}
function ui(e, t, n, r) {
	if (!e.active.some((e) => e.effect.per?.source === "stat")) return;
	let i = li(e, r), a = [];
	for (let o = 1; o < i.length; o += 1) {
		let s = i[o - 1] ?? 0, c = i[o] ?? s;
		if (c <= s + 1e-6) continue;
		let l = (s + c) / 2;
		a.push({
			startHours: s,
			endHours: c,
			bonusByFacility: ci(e, t, n, r, "targetFacility", l),
			sameFacilityBonusByFacility: ci(e, t, n, r, "sameFacility", l)
		});
	}
	return a;
}
function di(e, t) {
	let n = /* @__PURE__ */ new Map();
	return e.facilities.forEach((r) => {
		n.set(r.id, ti(e, r, t, e.active));
	}), n;
}
function fi(e, t, n, r, i, a, o, s, c) {
	if (t.type !== "trading") return {
		value: 0,
		orderLimitNet: r.rawOrderLimit,
		details: []
	};
	let l = ri(e, t), u = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "orderLimit" && e.effect.per?.source === "stat"), d = i.filter((e) => e.target?.id === t.id && e.effect.stat === "tradeNetEff").filter((e) => !l.has(e.skill)).filter((e) => oi(e, o)), f = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "tradeSpd" && e.effect.per?.source === "orderCount").filter((e) => oi(e, o)), p = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "tradeGapEff").filter((e) => oi(e, o)), m = e.ruleset.tradeOrderLimitByLevel[t.level] ?? 0;
	if (u.length === 0 && d.length === 0 && f.length === 0 && p.length === 0) return {
		value: 0,
		orderLimitNet: r.rawOrderLimit,
		details: []
	};
	let h = u.reduce((e, t) => {
		let n = t.effect.per, r = Number(n?.per ?? 10), i = Math.abs(Number(n?.value ?? 1));
		return e + Math.floor(Math.max(0, s) / r) * i;
	}, 0), g = u.length > 0 ? r.rawOrderLimit - h : r.rawOrderLimit, _ = [], v = 0;
	if (d.forEach((r) => {
		let i = W(r, t, e, n, {
			...a,
			capBoosts: {
				...a.capBoosts,
				orderLimit: { linked: g }
			}
		});
		v += i, _.push({
			item: r,
			value: i
		});
	}), f.forEach((e) => {
		let t = Number(e.effect.per?.value ?? e.effect.value ?? 0), n = m * t;
		v += n, _.push({
			item: e,
			value: n
		});
	}), p.length > 0) {
		let a = f.length > 0 ? g : Math.max(1, m + r.rawOrderLimit), o = p.map((e) => a * Number(e.effect.value ?? 0)), s = o.reduce((e, t) => e + t, 0), l = c + v + s, u = e.settings.preferMaxJieEfficiency !== !1, d = (u ? void 0 : yi(e, t, 100, n, i))?.orders ?? [], h = d.reduce((e, t) => e + t.probability * t.time, 0), y = d.length === 1 && d[0]?.ignoreEfficiency ? "fixedOrder" : d.length === 0 || h <= 1e-6 ? "missingOrders" : void 0, b = !u && !y && e.durationHours > 1e-6, x = l, S = 0, ee = nn(e.settings, t.id), C = p.reduce((e, t) => e + Number(t.effect.value ?? 0), 0), w = f.reduce((e, t) => e + Number(t.effect.per?.value ?? t.effect.value ?? 0), 0), T = C - w;
		if (b) {
			let t = 0, n = l, r = 0;
			for (; t < e.durationHours - 1e-6 && n > 1e-6;) {
				let i = S === 0 ? 1 - ee : 1, a = h / (n / 100) * i;
				if (a <= 1e-6) {
					S += 1, n -= T;
					continue;
				}
				if (t + a > e.durationHours + 1e-6) break;
				r += n * a, t += a, S += 1, n -= T;
			}
			x = (r + Math.max(0, n) * Math.max(0, e.durationHours - t)) / e.durationHours;
		}
		let te = b ? x - c - v : s, ne = {
			type: "tradeGap",
			mode: b ? "integral" : "max",
			durationHours: e.durationHours,
			gapBase: a,
			gapValue: s,
			initialEfficiency: l,
			averageEfficiency: b ? x : l,
			...b || y ? { expectedOrderHours: h } : {},
			firstItemProgress: ee,
			completedOrders: S,
			decrement: T,
			orderIncrement: w,
			...y ? { fallbackReason: y } : {}
		};
		p.forEach((e, t) => {
			let n = o[t] ?? 0, r = Math.abs(s) > 1e-6 ? n / s : 0;
			_.push({
				item: e,
				value: b ? te * r : n,
				calculation: ne
			});
		}), v += b ? te : s;
	}
	return {
		value: v,
		orderLimitNet: g,
		details: _
	};
}
function pi(e, t, n, r) {
	return e.details.map(({ item: e, value: t, calculation: n }) => ({
		item: e,
		value: t,
		calculation: n ?? _r(e, r)
	})).filter(({ value: e, calculation: t }) => Math.abs(e) > 1e-6 || t !== void 0).map(({ item: e, value: r, calculation: i }) => ({
		operator: e.owner.name,
		skill: e.skill,
		stat: e.effect.stat,
		value: r,
		facility: t,
		ownerFacility: e.owner.facility.type,
		...e.effect.stack === void 0 ? {} : { stack: e.effect.stack },
		category: n,
		...i ? { calculation: i } : {}
	}));
}
function mi(e, t, n) {
	if (e.type === "meeting") return B(t) ? 5 : 0;
	if (e.type === "power" || e.type === "hire" || e.type === "trading" || e.type === "manufacture") {
		let n = e.type === "trading" || e.type === "manufacture" ? 1 : 5;
		return B(t) ? n : 0;
	}
	return e.type === "recycle" && B(t) ? (n.recycle?.basicSpeedBuff ?? 0) * 100 : 0;
}
function hi(e, t) {
	let n = e.ruleset.recycle, r = e.settings.recycleBoostItemId;
	if (!(t.type !== "recycle" || !n || !n.outputPool || t.level < n.speedUpUnlockLevel || !r)) return n.inputItems.find((e) => e.itemId === r);
}
function gi(e) {
	return Ct(e.profile?.rarity ?? 0) + wt(e.state.elite ?? 0);
}
function _i(e, t, n, r, i, a, o, s) {
	let c = ut(e.document, e.index, t.type, t.index), l = {
		capBoosts: r.capBoosts,
		bonusByFacility: i,
		sameFacilityBonusByFacility: a,
		...o ? { bonusSegments: o } : {},
		...s ? { capacitySegments: s.segments } : {}
	}, u = ni(e, t), d = si(e, t, n, e.active, l, Qt, /* @__PURE__ */ new Set([...Kt, "facBase"]), "base"), f = si(e, t, n, e.active, l, u, Kt, "combination"), p = si(e, t, n, e.active, l, u, Kt, "combination", "stat"), m = V(e, t), h = m.reduce((n, r) => n + mi(t, r, e.ruleset), 0), g = bt(t.type, t.level, e.ruleset);
	if (t.type === "recycle" && hi(e, t) && (g += (e.ruleset.recycle?.boostSpeed ?? 0) * 100), t.type === "meeting") {
		let t = e.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
		g += St(t);
	}
	g += d.total;
	let _ = t.type === "meeting" ? m.map((e) => ({
		operator: e.name,
		stat: "operatorTraining",
		value: gi(e),
		facility: t.type,
		ownerFacility: e.facility.type,
		category: "combination"
	})).filter((e) => Math.abs(e.value) > L) : [], v = _.reduce((e, t) => e + t.value, 0), y = fi(e, t, n, r, e.active, l, u, f.total, g + h + f.total + p.total + v);
	if (t.type === "trading" && r.attributes.orderLimit) {
		let e = r.rawOrderLimit, t = r.linked ? y.orderLimitNet : e;
		r.attributes.orderLimit = {
			base: r.attributes.orderLimit.base,
			skill: t,
			total: Math.max(1, r.attributes.orderLimit.base + t)
		};
	}
	let b = f.total + p.total + y.value + v, x = pi(d, t.type, "base", e), S = [
		...pi(f, t.type, "combination", e),
		...pi(p, t.type, "combination", e),
		...pi(y, t.type, "combination", e),
		..._
	], ee = b, C = [...x, ...S], w = t.type === "meeting" ? Tr(e, t) : void 0, T = {
		facility: t,
		inherited: c.inherited,
		inheritedFromPlanIndex: c.sourcePlanIndex,
		baseEfficiency: g,
		moodEfficiency: h,
		operatorEfficiency: h,
		skillEfficiency: b,
		operatorSkillEfficiency: ee,
		efficiency: g + h + b,
		attributes: r.attributes,
		...w?.preferences.length ? { cluePreferences: w.preferences } : {},
		...w && Object.keys(w.byOperator).length > 0 ? { cluePreferencesByOperator: w.byOperator } : {},
		details: C,
		baseDetails: x,
		combinationDetails: S
	}, te = bi(e, t, T.efficiency, n, e.active);
	if (T.capacity = Ei(e, t, r, n, e.active)?.capacity, T.production = Di(e, t, te, T.capacity), T.production && w?.preferences.length && (T.production.cluePreferences = w.preferences), t.type === "recycle" && te && T.production) {
		let t = e.ruleset.recycle?.timeRequirement ?? 0, n = t > 0 ? 3600 / t : 0, r = T.production.effectiveAmountPerHour ?? T.production.amountPerHour, i = te.amountPerHour > 1e-6 ? r / te.amountPerHour : 0;
		T.recycleOutputs = vn(e.ruleset.recycle, n * (T.efficiency / 100) * i);
	}
	return T;
}
function vi(e, t) {
	return e.filter((e) => e.target?.id === t.id && e.effect.stat === "tradeOrder").map((e) => e.effect);
}
function yi(e, t, n, r, i) {
	let a = jn(r), o = A(z(e.document, e.index, t).product ?? "龙门币");
	if (o === "合成玉") {
		let e = n / 100, t = a.orundumTradeOrder.productAmount / a.orundumTradeOrder.hours, r = { 源石碎片: -a.orundumTradeOrder.materialAmount / a.orundumTradeOrder.hours };
		return {
			product: o,
			baseAmountPerHour: t,
			baseAmountPerDay: t * 24,
			baseMaterialPerHour: r,
			amountPerHour: t * e,
			amountPerDay: t * e * 24,
			itemRate: e / a.orundumTradeOrder.hours,
			orderRule: "开采协力",
			orders: [{
				name: "源石订单",
				probability: 1,
				quantity: a.orundumTradeOrder.productAmount,
				time: a.orundumTradeOrder.hours,
				material: "源石碎片",
				amount: a.orundumTradeOrder.materialAmount
			}],
			materialPerHour: Object.fromEntries(Object.entries(r).map(([t, n]) => [t, n * e]))
		};
	}
	let s = vi(i, t), c = s.filter((e) => e.order?.type === "fixed").sort((e, t) => Number(e.order?.priority ?? 99) - Number(t.order?.priority ?? 99))[0], l = n / 100;
	if (c?.order) {
		let e = Number(c.order.qty ?? 0) / Number(c.order.time ?? 1), t = e * (c.order.ignoreEff ? 1 : l), n = c.order.material ? A(c.order.material) : null, r = {}, i = {};
		if (n && c.order.amount) {
			let e = Number(c.order.amount) / Number(c.order.time ?? 1);
			r[n] = -e, i[n] = -e * (c.order.ignoreEff ? 1 : l);
		}
		return {
			product: "龙门币",
			baseAmountPerHour: e,
			baseAmountPerDay: e * 24,
			baseMaterialPerHour: r,
			amountPerHour: t,
			amountPerDay: t * 24,
			itemRate: (c.order.ignoreEff ? 1 : l) / Number(c.order.time ?? 1),
			orderRule: `固定订单：${c.order.orderName ?? "特殊订单"}`,
			orders: [{
				name: c.order.orderName ?? "特殊订单",
				probability: 1,
				quantity: Number(c.order.qty ?? 0),
				time: Number(c.order.time ?? 0),
				material: n,
				amount: Number(c.order.amount ?? 0),
				ignoreEfficiency: c.order.ignoreEff
			}],
			materialPerHour: i
		};
	}
	let u = (a.tradeOrdersByLevel[t.level] ?? a.tradeOrdersByLevel[1] ?? []).map((e) => ({ ...e })), d = s.filter((e) => e.order?.type === "tailor" && e.order.level === "α").length, f = s.filter((e) => e.order?.type === "tailor" && e.order.level === "β").length, p = d === 1 && f === 0 ? "1α" : d === 2 && f === 0 ? "2α" : d === 1 && f === 1 ? "1α1β" : "";
	if (t.level === 3 && p) {
		let e = a.tailorProbabilities[p];
		u.forEach((t, n) => {
			t.probability = e?.[n] ?? t.probability;
		});
	}
	let m = s.find((e) => e.order?.type === "fixValues")?.order, h = m ? [] : s.filter((e) => e.order?.type === "breach"), g = m ? [] : s.filter((e) => e.order?.type === "invest"), _ = h.reduce((e, t) => e + Number(t.order?.amount ?? 0), 0), v = h.reduce((e, t) => e + Number(t.order?.qty ?? 0), 0), y = g.reduce((e, t) => e + Number(t.order?.qty ?? 0), 0), b = 0, x = 0, S = 0, ee = [];
	if (u.forEach((e) => {
		let t = h.length > 0 && [2, 3].includes(e.amount), n = m?.qty === void 0 ? Number(e.gold) + (t ? v : 0) + (e.amount === 4 ? y : 0) : Number(m.qty), r = m?.amount === void 0 ? e.amount + (t ? _ : 0) : Number(m.amount), i = [];
		m?.qty !== void 0 && i.push("金额替换"), t && (_ !== 0 || v !== 0) && i.push("违约索赔"), e.amount === 4 && y > 0 && i.push("投资"), b += e.probability * n, x += e.probability * e.hours, S += e.probability * r, ee.push({
			name: e.name,
			probability: e.probability,
			quantity: n,
			time: e.hours,
			material: "赤金",
			amount: r,
			...i.length ? { note: i.join("、") } : {}
		});
	}), x <= 1e-6) return;
	let C = b / x, w = { 赤金: -(S / x) }, T = C * l;
	return {
		product: "龙门币",
		baseAmountPerHour: C,
		baseAmountPerDay: C * 24,
		baseMaterialPerHour: w,
		amountPerHour: T,
		amountPerDay: T * 24,
		itemRate: l / x,
		orderRule: m || h.length || g.length || p ? "龙门商法（含特殊规则）" : "龙门商法",
		orders: ee,
		materialPerHour: Object.fromEntries(Object.entries(w).map(([e, t]) => [e, t * l]))
	};
}
function bi(e, t, n, r, i) {
	let a = z(e.document, e.index, t);
	if (t.type === "trading") return yi(e, t, n, r, i);
	if (t.type === "manufacture") {
		let t = I(a.product, a.sourceMaterial, e.ruleset);
		if (!t) return;
		let r = n / 100, i = t.amount / t.hours, o = Object.fromEntries(Object.entries(t.materials ?? {}).map(([e, n]) => [e, -n / t.hours]));
		return {
			product: t.product,
			baseAmountPerHour: i,
			baseAmountPerDay: i * 24,
			baseMaterialPerHour: o,
			amountPerHour: i * r,
			amountPerDay: i * r * 24,
			itemRate: i * r,
			materialPerHour: Object.fromEntries(Object.entries(o).map(([e, t]) => [e, t * r]))
		};
	}
	if (t.type === "recycle") {
		let r = e.ruleset.recycle, i = (r?.timeRequirement ?? 0) / 3600;
		if (!r || i <= 0) return;
		let a = _n(r).reduce((e, t) => e + t.amount, 0) / i, o = n / 100 * a, s = hi(e, t), c = s ? { [s.name]: -3600 / s.addedTime } : void 0;
		return {
			product: mn,
			baseAmountPerHour: a,
			baseAmountPerDay: a * 24,
			amountPerHour: o,
			amountPerDay: o * 24,
			itemRate: o,
			...c ? { baseMaterialPerHour: c } : {},
			...c ? { materialPerHour: c } : {}
		};
	}
	if (t.type === "meeting") {
		let t = e.ruleset.clueOutputPerHour, r = t * n / 100;
		return {
			product: "线索",
			conversion: {
				label: "信用",
				amountPerUnit: e.ruleset.creditPerClue,
				sourceUnit: "线索",
				baseCycleHours: e.ruleset.clueBaseTimeHours
			},
			baseAmountPerHour: t,
			baseAmountPerDay: t * 24,
			amountPerHour: r,
			amountPerDay: r * 24,
			itemRate: r
		};
	}
	if (t.type === "hire") {
		let t = e.ruleset.hireOutputPerHour, r = t * n / 100;
		return {
			product: "公开招募标签刷新次数",
			baseAmountPerHour: t,
			baseAmountPerDay: t * 24,
			amountPerHour: r,
			amountPerDay: r * 24,
			itemRate: r
		};
	}
}
function xi(e, t) {
	return [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].every((n) => {
		let r = e[n] ?? {}, i = t[n] ?? {};
		return [.../* @__PURE__ */ new Set([...Object.keys(r), ...Object.keys(i)])].every((e) => Math.abs((r[e] ?? 0) - (i[e] ?? 0)) <= L);
	});
}
function Si(e) {
	return Object.fromEntries(Object.entries(e).map(([e, t]) => [e, { ...t }]));
}
function Ci(e) {
	return e.map((e) => ({
		startHours: e.startHours,
		endHours: e.endHours,
		base: e.base,
		skill: e.skill,
		total: e.total
	}));
}
function wi(e, t, n, r, i, a) {
	let o = z(e.document, e.index, t), s = {
		capBoosts: n.capBoosts,
		bonusByFacility: {}
	}, c = ri(e, t), l = {};
	return {
		skill: r.filter((e) => e.target?.id === t.id && Yt.has(e.effect.stat)).filter((e) => !c.has(e.skill)).filter((e) => e.effect.per?.source !== "stat").filter((t) => Qr(t.effect, o, e.ruleset)).reduce((n, r) => {
			let o = $n(r) ? cr(r, t, e, i, s, a) : W(r, t, e, i, s), c = l[r.effect.stat] ?? (l[r.effect.stat] = {});
			return c[r.owner.name] = (c[r.owner.name] ?? 0) + o, n + o;
		}, 0),
		capBoosts: l
	};
}
function Ti(e, t, n, r, i, a, o, s = 0) {
	let c = e.durationHours, l = r.filter((n) => n.target?.id === t.id && Yt.has(n.effect.stat) && $n(n) && n.effect.per?.source !== "stat" && !ri(e, t).has(n.skill) && Qr(n.effect, z(e.document, e.index, t), e.ruleset));
	if (l.length === 0) return [{
		startHours: 0,
		endHours: c,
		base: a,
		skill: o,
		total: Math.max(s, a + o),
		capBoosts: Si(n.capBoosts)
	}];
	let u = [0, c];
	l.forEach((e) => {
		u.push(...lr(e, c));
	});
	let d = Array.from(new Set(u.map((e) => Math.max(0, Math.min(c, e))).sort((e, t) => e - t))), f = [];
	for (let o = 1; o < d.length; o += 1) {
		let c = d[o - 1] ?? 0, l = d[o] ?? c;
		if (l <= c + 1e-6) continue;
		let u = wi(e, t, n, r, i, (c + l) / 2), p = Math.max(s, a + u.skill), m = f[f.length - 1];
		if (m && Math.abs(m.total - p) <= 1e-6 && xi(m.capBoosts, u.capBoosts)) {
			m.endHours = l;
			continue;
		}
		f.push({
			startHours: c,
			endHours: l,
			base: a,
			skill: u.skill,
			total: p,
			capBoosts: u.capBoosts
		});
	}
	return f.length > 0 ? f : [{
		startHours: 0,
		endHours: c,
		base: a,
		skill: o,
		total: Math.max(s, a + o),
		capBoosts: Si(n.capBoosts)
	}];
}
function Ei(e, t, n, r, i) {
	let a = n.attributes;
	if (t.type === "trading") {
		let o = a.orderLimit;
		if (!o) return;
		let s = Ti(e, t, n, i, r, o.base, o.skill, 1);
		return {
			capacity: {
				label: "订单上限",
				unit: "单",
				base: o.base,
				skill: o.skill,
				total: o.total,
				segments: Ci(s)
			},
			segments: s
		};
	}
	if (t.type === "manufacture") {
		let o = a.storageCap;
		if (!o) return;
		let s = z(e.document, e.index, t), c = I(s.product, s.sourceMaterial, e.ruleset), l = Ti(e, t, n, i, r, o.base, o.skill), u = i.some((n) => n.target?.id === t.id && Yt.has(n.effect.stat) && $n(n) && n.effect.per?.source !== "stat" && !ri(e, t).has(n.skill) && Qr(n.effect, s, e.ruleset)) ? wi(e, t, n, i, r, e.durationHours).skill : o.skill;
		return {
			capacity: {
				label: "仓库容量",
				unit: "格",
				base: o.base,
				skill: u,
				total: o.base + u,
				segments: Ci(l),
				itemVolume: c?.volume
			},
			segments: l
		};
	}
	if (t.type === "recycle") {
		let a = e.ruleset.recycle, o = a?.phases[t.level - 1];
		if (!a || !o) return;
		let s = n.attributes.storageCap?.skill ?? 0, c = a.baseCapacity + o.recycleCapacity, l = Ti(e, t, n, i, r, c, s);
		return {
			capacity: {
				label: "储藏容量",
				unit: "件",
				base: c,
				skill: s,
				total: c + s,
				segments: Ci(l)
			},
			segments: l
		};
	}
	if (t.type === "power") {
		let t = [{
			startHours: 0,
			endHours: e.durationHours,
			base: e.ruleset.droneLimit,
			skill: 0,
			total: e.ruleset.droneLimit,
			capBoosts: {}
		}];
		return {
			capacity: {
				label: "无人机上限",
				unit: "架",
				base: e.ruleset.droneLimit,
				skill: 0,
				total: e.ruleset.droneLimit,
				segments: Ci(t)
			},
			segments: t
		};
	}
	if (t.type === "meeting") {
		let t = [{
			startHours: 0,
			endHours: e.durationHours,
			base: e.ruleset.clueLimit,
			skill: 0,
			total: e.ruleset.clueLimit,
			capBoosts: {}
		}];
		return {
			capacity: {
				label: "线索上限",
				unit: "条",
				base: e.ruleset.clueLimit,
				skill: 0,
				total: e.ruleset.clueLimit,
				segments: Ci(t)
			},
			segments: t
		};
	}
	if (t.type === "hire") {
		let t = [{
			startHours: 0,
			endHours: e.durationHours,
			base: e.ruleset.hireLimit,
			skill: 0,
			total: e.ruleset.hireLimit,
			capBoosts: {}
		}];
		return {
			capacity: {
				label: "刷新次数上限",
				unit: "次",
				base: e.ruleset.hireLimit,
				skill: 0,
				total: e.ruleset.hireLimit,
				segments: Ci(t)
			},
			segments: t
		};
	}
}
function Di(e, t, n, r) {
	if (!n) return;
	if (!r || !n.itemRate || n.itemRate <= 1e-6) return n;
	let i = n.itemRate, a = nn(e.settings, t.id), o = Infinity;
	if (r.segments.forEach((e) => {
		if (Number.isFinite(o)) return;
		let n = t.type === "manufacture" && r.itemVolume ? Math.floor(e.total / r.itemVolume) : e.total, s = e.startHours, c = Math.max(0, e.endHours - s);
		if (a >= n - 1e-6) {
			o = s;
			return;
		}
		let l = (n - a) / i;
		if (l <= c + 1e-6) {
			o = s + Math.max(0, l);
			return;
		}
		a += i * c;
	}), !Number.isFinite(o)) {
		let n = t.type === "manufacture" && r.itemVolume ? Math.floor(r.total / r.itemVolume) : r.total;
		o = a >= n - 1e-6 ? e.durationHours : e.durationHours + (n - a) / i;
	}
	let s = o <= e.durationHours + L;
	if (!s || e.settings.overflowMode !== "zero") return {
		...n,
		breachTime: o,
		overflowed: s
	};
	let c = Math.max(0, Math.min(e.durationHours, o)), l = e.durationHours > 1e-6 ? c / e.durationHours : 0, u = n.amountPerHour * l, d = Object.fromEntries(Object.entries(n.materialPerHour ?? {}).map(([e, t]) => [e, t * l]));
	return {
		...n,
		effectiveAmountPerHour: u,
		effectiveAmountPerDay: u * 24,
		effectiveMaterialPerHour: d,
		breachTime: o,
		overflowed: s
	};
}
function Oi(e) {
	return [
		e.owner.facility.id,
		e.owner.index,
		e.owner.name,
		e.skill,
		e.effect.stat,
		JSON.stringify(e.effect.per ?? e.effect.value ?? null)
	].join("|");
}
function ki(e, t, n, r, i, a, o) {
	let s = e.facilities.filter((e) => e.type === "power"), c = s[0];
	if (!c) return;
	let l = n ? V(e, c) : Un(e, "power");
	if (!l.length) return;
	let u = n ? e.active.filter(({ owner: e }) => e.facility.id === c.id) : e.active, d = l.filter((e) => B(e)).length * 5, f = /* @__PURE__ */ new Set(), p = /* @__PURE__ */ new Set(), m = 0, h = 0, g = [], _ = [];
	s.forEach((n) => {
		let s = {
			capBoosts: r.get(n.id)?.capBoosts ?? {},
			bonusByFacility: i,
			sameFacilityBonusByFacility: a,
			...o ? { bonusSegments: o } : {}
		}, c = si(e, n, t, u, s, Qt, /* @__PURE__ */ new Set(["droneCharge", "abyssalBoost"]), "combination"), l = si(e, n, t, u, s, Qt, /* @__PURE__ */ new Set([
			"droneCharge",
			"abyssalBoost",
			"facBase"
		]), "base");
		c.details.forEach(({ item: t, value: r }) => {
			let i = Oi(t);
			f.has(i) || (f.add(i), m += r, g.push(...pi({ details: [{
				item: t,
				value: r
			}] }, n.type, "combination", e)));
		}), l.details.forEach(({ item: t, value: r }) => {
			let i = Oi(t);
			p.has(i) || (p.add(i), h += r, _.push(...pi({ details: [{
				item: t,
				value: r
			}] }, n.type, "base", e)));
		});
	});
	let v = 100 + h, y = m, b = v + d + m, x = {
		product: "无人机",
		baseAmountPerHour: e.ruleset.powerOutputPerHour,
		baseAmountPerDay: e.ruleset.powerOutputPerHour * 24,
		amountPerHour: e.ruleset.powerOutputPerHour * b / 100,
		amountPerDay: e.ruleset.powerOutputPerHour * b / 100 * 24,
		itemRate: e.ruleset.powerOutputPerHour * b / 100
	}, S = {
		label: "无人机上限",
		unit: "架",
		base: e.ruleset.droneLimit,
		skill: 0,
		total: e.ruleset.droneLimit,
		segments: [{
			startHours: 0,
			endHours: e.durationHours,
			base: e.ruleset.droneLimit,
			skill: 0,
			total: e.ruleset.droneLimit
		}]
	}, ee = Di(e, c, x, S);
	return {
		facility: c,
		baseEfficiency: v,
		moodEfficiency: d,
		operatorEfficiency: d,
		skillEfficiency: m,
		operatorSkillEfficiency: y,
		efficiency: b,
		attributes: {},
		production: ee,
		capacity: S,
		details: [...g, ..._],
		baseDetails: _,
		combinationDetails: g
	};
}
function Ai(e, t, n) {
	let r = di(e, t), i = /* @__PURE__ */ new Map();
	e.facilities.forEach((n) => {
		let a = Ei(e, n, r.get(n.id) ?? {
			attributes: {},
			rawOrderLimit: 0,
			capBoosts: {},
			linked: !1,
			orderLimitNet: 0
		}, t, e.active);
		a && i.set(n.id, a);
	});
	let a = ci(e, t, r, i, "targetFacility"), o = ci(e, t, r, i, "sameFacility"), s = ui(e, t, r, i), c = [], l = ki(e, t, n, r, a, o, s);
	return e.facilities.forEach((n) => {
		if (n.type === "control" || n.type === "processing" || n.type === "training" || n.type === "dormitory") return;
		if (n.type === "power") {
			n.index === 0 && l && c.push(l);
			return;
		}
		if (!V(e, n).length && n.type !== "recycle") return;
		let u = r.get(n.id) ?? {
			attributes: {},
			rawOrderLimit: 0,
			capBoosts: {},
			linked: !1,
			orderLimitNet: 0
		};
		c.push(_i(e, n, t, u, a, o, s, i.get(n.id)));
	}), {
		name: e.plan.name ?? `队列${e.index + 1}`,
		durationHours: e.durationHours,
		facilities: c,
		dormitoryRecoveries: e.dormitoryRecoveries,
		moodRecoveryContributions: Er(e, t),
		moods: e.placements.filter((e) => Rn(e, t)).map((e) => ({
			operator: e.name,
			facility: e.facility.type,
			facilityId: e.facility.id,
			facilityIndex: e.facility.index,
			slotIndex: e.index,
			start: e.moodStart,
			end: e.moodEnd,
			costRate: e.costRate,
			working: B(e),
			rateDetails: e.moodRateDetails
		})),
		moodWarnings: e.moodWarnings,
		autoRestWarnings: e.autoRestWarnings,
		fiammetta: e.fiammetta,
		fiammettaWarnings: e.fiammettaWarnings,
		basePoints: e.basePoints,
		basePointDetails: e.basePointDetails,
		warnings: e.warnings,
		droneAccelerations: []
	};
}
function ji(e, t, n) {
	let r = [], i = [];
	return e.plans.forEach((a, o) => {
		let s = a.drones;
		if (!s || s.enable === !1) return;
		let c = s.room, l = s.index, u = c !== void 0 && l !== void 0 ? n.find((e) => e.type === c && e.index === l) : void 0;
		if (!u || !t[o]) {
			r.push({
				code: "invalidTarget",
				message: `${a.name || `队列${o + 1}`}：无人机目标设施无效，未参与无人机计算`
			});
			return;
		}
		let d = s.order === "post" ? o : (o - 1 + e.plans.length) % e.plans.length;
		if (!t[d]?.facilities.some((e) => e.facility.id === u.id && e.production)) {
			r.push({
				code: "noProduction",
				message: `${a.name || `队列${o + 1}`}：无人机目标设施没有有效产出，未参与无人机计算`
			});
			return;
		}
		i.push({
			planIndex: o,
			facility: u,
			order: s.order === "post" ? "post" : "pre",
			sourcePlanIndex: d
		});
	}), {
		targets: i,
		warnings: r
	};
}
function Mi(e, t) {
	return e.map((e) => {
		let n = e.facilities.find((e) => e.facility.id === t?.id && e.production)?.production;
		return Math.max(0, (n?.effectiveAmountPerHour ?? n?.amountPerHour ?? 0) * e.durationHours);
	});
}
function Ni(e) {
	return e.type === "trading" || e.type === "manufacture";
}
function Pi(e, t) {
	let n = t.baseMaterialPerHour ?? t.materialPerHour ?? {}, r = Object.keys(n).sort().map((e) => `${e}:${n[e]}`).join(",");
	return `${e.type}:${t.product}:${t.baseAmountPerHour}:${r}`;
}
function Fi(e, t, n, r, i) {
	let a = [], o = /* @__PURE__ */ new Map();
	return n.forEach((n) => {
		let s = e[n.sourcePlanIndex];
		if (!s) return;
		let c = r.get(n.planIndex) ?? 0, l = c * 3 / 60, u = i.get(n.planIndex) ?? 0, d = t.filter(Ni).flatMap((e) => {
			let t = s.facilities.find((t) => t.facility.id === e.id)?.production;
			if (!t) return [];
			let r = Pi(e, t), i = o.get(r);
			return i || (i = {
				product: t.product,
				baseAmountPerHour: t.baseAmountPerHour,
				baseMaterialPerHour: t.baseMaterialPerHour ?? t.materialPerHour ?? {}
			}, o.set(r, i)), [{
				planIndex: n.planIndex,
				facilityId: e.id,
				room: e.type,
				facilityIndex: e.index,
				order: n.order,
				sourcePlanIndex: n.sourcePlanIndex,
				sourceDurationHours: s.durationHours,
				product: i.product,
				droneAmount: c,
				acceleratedHours: l,
				baseAmountPerHour: i.baseAmountPerHour,
				baseMaterialPerHour: i.baseMaterialPerHour,
				extraAmount: i.baseAmountPerHour * l,
				extraMaterial: Object.fromEntries(Object.entries(i.baseMaterialPerHour).map(([e, t]) => [e, t * l])),
				overflowed: u > 0,
				overflowAmount: u,
				accelerated: e.id === n.facility.id
			}];
		}).sort((e, t) => Number(t.accelerated) - Number(e.accelerated));
		a.push(...d);
	}), a;
}
function Ii(e, t, n, r) {
	let { targets: i, warnings: a } = ji(e, t, n);
	if (i.length === 0) return a.length > 0 ? {
		enabled: !1,
		details: [],
		candidates: [],
		warnings: a,
		generatedDrones: 0,
		usedDrones: 0
	} : void 0;
	let o = Mi(t, n.find((e) => e.type === "power")), s = [...i].sort((e, t) => e.planIndex - t.planIndex), c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
	s.forEach((n, i) => {
		let u = s[(i - 1 + s.length) % s.length], d = 0, f = u.planIndex, p = s.length === 1, m = 0;
		do {
			if (d += o[f] ?? 0, d > r.droneLimit) {
				let n = d - r.droneLimit;
				l.set(f, Math.max(l.get(f) ?? 0, n)), a.push({
					code: "overflow",
					message: `${t[f]?.name || `队列${f + 1}`}：无人机库存 ${d.toFixed(2)} 架，超过 ${r.droneLimit} 架上限`
				}), e.settings?.droneOverflowMode === "zero" && (d = r.droneLimit);
			}
			f = (f + 1) % t.length, m += 1;
		} while (p ? m < t.length : f !== n.planIndex);
		c.set(n.planIndex, d);
	});
	let u = [];
	return i.forEach((e) => {
		if (e.facility.type !== "trading" && e.facility.type !== "manufacture") return;
		let n = t[e.sourcePlanIndex];
		if (!n) return;
		let r = n?.facilities.find((t) => t.facility.id === e.facility.id)?.production;
		if (!r) return;
		let i = c.get(e.planIndex) ?? 0, a = i * 3 / 60, o = r.baseAmountPerHour * a, s = Object.fromEntries(Object.entries(r.baseMaterialPerHour ?? r.materialPerHour ?? {}).map(([e, t]) => [e, t * a])), d = {
			planIndex: e.planIndex,
			facilityId: e.facility.id,
			room: e.facility.type,
			facilityIndex: e.facility.index,
			order: e.order,
			sourcePlanIndex: e.sourcePlanIndex,
			sourceDurationHours: n.durationHours,
			product: r.product,
			droneAmount: i,
			acceleratedHours: a,
			baseAmountPerHour: r.baseAmountPerHour,
			baseMaterialPerHour: r.baseMaterialPerHour ?? r.materialPerHour ?? {},
			extraAmount: o,
			extraMaterial: s,
			overflowed: (l.get(e.planIndex) ?? 0) > 0,
			overflowAmount: l.get(e.planIndex) ?? 0
		};
		t[e.planIndex]?.droneAccelerations.push(d), u.push(d);
	}), {
		enabled: !0,
		details: u,
		candidates: Fi(t, n, i, c, l),
		warnings: a,
		generatedDrones: o.reduce((e, t) => e + t, 0),
		usedDrones: u.reduce((e, t) => e + t.droneAmount, 0)
	};
}
function Li(e, t, n) {
	n <= 1e-6 || t.forEach((t) => {
		let r = e.find((e) => e.product === t.product);
		if (!r) return;
		let i = t.extraAmount / n;
		r.amountPerHour += i, r.amountPerDay = r.amountPerHour * 24, r.effectiveAmountPerHour !== void 0 && (r.effectiveAmountPerHour += i, r.effectiveAmountPerDay = r.effectiveAmountPerHour * 24);
		function a(e, t) {
			let r = { ...e ?? {} };
			return Object.entries(t).forEach(([e, t]) => {
				r[e] = (r[e] ?? 0) + t / n;
			}), r;
		}
		r.materialPerHour = a(r.materialPerHour, t.extraMaterial), r.effectiveMaterialPerHour &&= a(r.effectiveMaterialPerHour, t.extraMaterial);
	});
}
function Ri(e, t, n = {}) {
	let r = In(e, t, n.progressionProfile, n.treatSkillsAsUnlocked, n.dormitoryDefaultIncludesMoodRecovery), i = Zr(r, t), a = r.map((e) => Ai(e, t, n.powerContributionScope === "first")), o = Ii(e, a, vt(e.layout), t.ruleset ?? F), s = a.reduce((e, t) => e + t.durationHours, 0), c = /* @__PURE__ */ new Map();
	s > 1e-6 && a.forEach((e) => {
		e.facilities.forEach((t) => {
			t.recycleOutputs?.forEach((t) => {
				let n = c.get(t.itemId);
				c.set(t.itemId, {
					itemId: t.itemId,
					name: t.name,
					amount: (n?.amount ?? 0) + t.amountPerHour * e.durationHours
				});
			});
		});
	});
	let l = [...c.values()].map(({ itemId: e, name: t, amount: n }) => ({
		itemId: e,
		name: t,
		amountPerDay: n * 24 / s
	})).filter((e) => Math.abs(e.amountPerDay) > L), u = dn(a, s);
	o?.enabled && Li(u, o.details, s);
	let d = pn(e, u, t.ruleset ?? F);
	return {
		document: e,
		plans: a,
		dailyHours: s,
		dailyFacilities: un(a, s),
		dailyProductions: u,
		dailyOutputs: o?.enabled ? d.filter((e) => e.product !== "无人机") : d,
		recycleOutputs: l,
		...i ? { fiammetta: i } : {},
		fiammettaWarnings: a.flatMap((e) => e.fiammettaWarnings),
		warnings: a.flatMap((e) => e.warnings),
		...o ? { maaDroneAcceleration: o } : {}
	};
}
function zi(e) {
	return Array.isArray(e.layout) && e.layout.length > 0 ? {
		document: e,
		layoutSource: "document"
	} : {
		document: {
			...e,
			layout: jt(e.plans)
		},
		layoutSource: "inferred"
	};
}
function Bi(e, t) {
	let n = zi(e), r = n.document.settings ?? {}, i = {
		...t.catalog,
		ruleset: t.ruleset ?? t.catalog.ruleset ?? F
	}, a = we(n.document);
	if (a.errors.length > 0) throw new be(a.errors);
	return {
		...Ri(n.document, i, {
			powerContributionScope: t.powerContributionScope,
			progressionProfile: r.progressionProfile,
			treatSkillsAsUnlocked: r.treatSkillsAsUnlocked,
			dormitoryDefaultIncludesMoodRecovery: r.dormitoryDefaultIncludesMoodRecovery
		}),
		layoutSource: n.layoutSource
	};
}
//#endregion
//#region src/utils/efficiency/drone.ts
var Vi = [
	"龙门币",
	"合成玉",
	"赤金",
	"中级作战记录",
	"源石碎片"
], Hi = {
	1: "1 但书",
	2: "2 但书",
	3: "3 但书 龙舌兰"
};
function Ui(e) {
	let t = Math.min(...e.layout.filter((e) => e.type === "trading").map((e) => e.level));
	return Number.isInteger(t) && t >= 1 && t <= 3 ? t : void 0;
}
function Wi(e, t, n) {
	let r = A(t);
	e[r] = (e[r] ?? 0) + n;
}
function Gi(e, t) {
	if (t.operators[e]) return { name: e };
	let n = e.match(/^(.+)([012])$/), r = n?.[1];
	if (r && t.operators[r]) return {
		name: r,
		state: { elite: Number(n[2]) }
	};
}
function Ki(e, t) {
	let n = e.trim();
	if (!n) return {};
	let r = n.split(/\s+/), i = Number(r[0]);
	if (!Number.isInteger(i) || i < 1 || i > 3) return { error: "龙门币策略格式应为“贸易站等级 干员名…”，等级必须是 1 到 3" };
	let a = [], o = {};
	for (let e of r.slice(1)) {
		let n = Gi(e, t);
		if (!n) return { error: `找不到干员“${e}”，或练度后缀不是 0、1、2` };
		if (a.includes(n.name)) return { error: `干员“${n.name}”重复输入` };
		a.push(n.name), n.state && (o[n.name] = n.state);
	}
	return a.length > i ? { error: `等级 ${i} 的贸易站最多输入 ${i} 名干员` } : { strategy: {
		level: i,
		operators: a,
		operatorStates: o
	} };
}
function qi(e) {
	return Vi.includes(e);
}
function Ji(e) {
	let t = e.baseAmountPerHour;
	if (t <= 0) return;
	let n = e.baseMaterialPerHour ?? {};
	return {
		amountPerHour: t,
		materialPerHour: Object.fromEntries(Object.entries(n).map(([e, t]) => [A(e), t]))
	};
}
function Yi(e, t) {
	return e === "trading" ? A(t.product ?? "龙门币") : t.product ? A(t.product) : void 0;
}
function Xi(e, t, n, r) {
	let i = r.ruleset ?? F, a = Yi(e, t);
	if (e === "trading" && a === "龙门币") return Qi((i.tradeOrdersByLevel[n] ?? i.tradeOrdersByLevel[1] ?? []).map((e) => ({
		probability: e.probability,
		quantity: e.gold,
		time: e.hours,
		material: "赤金",
		amount: e.amount
	})));
	if (e === "trading" && a === "合成玉") return {
		amountPerHour: i.orundumTradeOrder.productAmount / i.orundumTradeOrder.hours,
		materialPerHour: { 源石碎片: -i.orundumTradeOrder.materialAmount / i.orundumTradeOrder.hours }
	};
	if (e !== "manufacture") return;
	let o = I(a, t.sourceMaterial, i);
	if (o) return {
		amountPerHour: o.amount / o.hours,
		materialPerHour: Object.fromEntries(Object.entries(o.materials ?? {}).map(([e, t]) => [A(e), -t / o.hours]))
	};
}
function Zi(e, t, n) {
	return vt(e.layout).filter((e) => e.type === "trading" || e.type === "manufacture").flatMap((r) => e.plans.flatMap((i, a) => {
		let o = ut(e, a, r.type, r.index).assignment, s = Yi(r.type, o);
		if (!s || !qi(s)) return [];
		let c = t.plans[a]?.facilities.find((e) => e.facility.id === r.id), l = c?.production ? Ji(c.production) : Xi(r.type, o, r.level, n);
		if (!l) return [];
		let u = t.plans[a]?.name ?? i.name;
		return [{
			...l,
			key: `${a}-${r.id}`,
			product: s,
			sourceLabel: `${u || `队列${a + 1}`} · ${O[r.type]}${r.index + 1}`
		}];
	}));
}
function Qi(e) {
	let t = e.reduce((e, t) => e + t.probability * t.time, 0);
	if (t <= 0) return;
	let n = e.reduce((e, t) => e + t.probability * t.quantity, 0), r = e.reduce((e, t) => e + (A(t.material ?? "") === "赤金" ? t.probability * (t.amount ?? 0) : 0), 0);
	return {
		amountPerHour: n / t,
		materialPerHour: { 赤金: -r / t }
	};
}
function $i(e, t) {
	let n = t.ruleset ?? F;
	if (e.operators.length === 0) return Qi((n.tradeOrdersByLevel[e.level] ?? n.tradeOrdersByLevel[1] ?? []).map((e) => ({
		probability: e.probability,
		quantity: e.gold,
		time: e.hours,
		material: "赤金",
		amount: e.amount
	})));
	let r = Bi({
		layout: [{
			type: "control",
			level: 5
		}, {
			type: "trading",
			level: e.level
		}],
		plans: [{
			duration: 1440,
			rooms: {
				control: [{}],
				trading: [{
					product: "龙门币",
					operators: e.operators,
					operatorStates: e.operatorStates
				}]
			}
		}],
		settings: { preferMaxJieEfficiency: !0 }
	}, { catalog: t }).plans[0]?.facilities.find((e) => e.facility.type === "trading")?.production;
	return r ? ea(r) : void 0;
}
function ea(e) {
	return Qi(e.orders ?? []);
}
function ta(e, t, n) {
	Object.entries(t).forEach(([t, r]) => {
		Wi(e, t, r * n);
	});
}
function na(e, t, n, r = {}) {
	let i = r.ruleset ? {
		...t,
		ruleset: r.ruleset
	} : t, a = Math.max(0, n.无人机 ?? 0), o = a * 3 / 60, s = e.settings?.lmdDroneStrategy?.trim(), c = Ui(e), l = r.lmdDroneStrategies ?? Hi, u = Ki(s || (c ? l[c] ?? "" : ""), i);
	!s && c !== void 0 && u.strategy && u.strategy.level !== c && (u = { error: `${c}级贸易站策略必须以“${c}”开头` });
	let d = Zi(e, r.efficiencyResult ?? Bi(e, { catalog: i }), i), f = d.some((e) => e.product === "龙门币") && u.strategy ? $i(u.strategy, i) : void 0, p = Vi.flatMap((e) => {
		if (e === "龙门币") {
			let t = u.strategy;
			return !f || !t ? [] : [ra("龙门币策略", e, f, a, o)];
		}
		let t = d.find((t) => t.product === e);
		return t ? [ra(t.key, t.product, t, a, o, t.sourceLabel)] : [];
	});
	return {
		dailyDrones: a,
		acceleratedHours: o,
		...u.error ? { strategyError: u.error } : {},
		scenarios: p
	};
}
function ra(e, t, n, r, i, a) {
	let o = { 无人机: -r };
	return Wi(o, t, n.amountPerHour * i), ta(o, n.materialPerHour, i), {
		key: e,
		product: t,
		...a ? { sourceLabel: a } : {},
		baseAmountPerHour: n.amountPerHour,
		baseMaterialPerHour: n.materialPerHour,
		droneAmount: r,
		acceleratedHours: i,
		extraFlow: o
	};
}
//#endregion
//#region src/utils/specialOperatorMappings.ts
var ia = [
	{
		room: "manufacture",
		product: "中级作战记录",
		percentage: "35%",
		operators: [
			"断罪者",
			"食铁兽",
			"弑君者",
			"酒神",
			"裂响"
		]
	},
	{
		room: "manufacture",
		product: "源石碎片",
		percentage: "35%",
		operators: [
			"艾雅法拉",
			"谬因",
			"炎熔",
			"地灵",
			"锡兰"
		]
	},
	{
		room: "power",
		percentage: "20%",
		operators: [
			"格雷伊",
			"雷蛇",
			"炎狱炎熔",
			"海霓",
			"天空盒",
			"时隙",
			"澄闪"
		]
	}
];
function aa(e, t, n) {
	return ia.find((r) => r.room === e && r.percentage === n && (r.product === void 0 || r.product === t));
}
function oa({ sourcePlanIndex: e, room: t, roomIndex: n, slotIndex: r }) {
	return `${e}:${t}:${n}:${r}`;
}
function sa(e, t) {
	let { sourcePlanIndex: n, room: r, roomIndex: i, slotIndex: a, name: o } = e;
	return {
		planIndex: n,
		room: r,
		roomIndex: i,
		slotIndex: a,
		name: o,
		errorMessage: t
	};
}
function ca(e, t, n, r, i) {
	for (let a = 0; a < e.length; a += 1) {
		let o = (t + a) % e.length, s = e[o];
		if (!r.has(s) && n.every((e) => !i[e].has(s))) return o;
	}
	return -1;
}
function la(e, t) {
	let n = st(e), r = [], i = /* @__PURE__ */ new Map(), a = [], o = /* @__PURE__ */ new Set();
	n.plans.forEach((r, s) => {
		for (let t of Te) {
			let n = r.rooms[t];
			if (!Array.isArray(n) || !n.length) continue;
			let i = $e(e.layout, t, n);
			i === 0 ? delete r.rooms[t] : i < n.length && (n.length = i);
		}
		for (let e of et(n, s, Te)) {
			if (!ge(e.name, t)) {
				o.add(e.name);
				continue;
			}
			let n = oa(e), r = i.get(n);
			r || (r = {
				...e,
				activePlans: []
			}, i.set(n, r)), r.activePlans.push(s), e.sourcePlanIndex === s && a.push(r);
		}
	});
	let s = e.plans.map(() => /* @__PURE__ */ new Set()), c = /* @__PURE__ */ new Map();
	for (let e of a) {
		let { sourcePlanIndex: i, room: a, roomIndex: l, slotIndex: u, name: d, activePlans: f } = e, p = n.plans[i].rooms[a][l], m = aa(a, p.product, d);
		if (!m && de(d)) {
			r.push(sa(e, `${O[a]} 中的百分比干员“${d}”没有配置映射`));
			continue;
		}
		let h = m?.operators ?? (t ? ye(d, t) : []), g = ca(h, m ? c.get(m) ?? 0 : 0, f, o, s);
		if (g < 0) {
			let t = m ? `${O[a]} 中的 ${d} 没有可用的百分比映射干员` : `${O[a]} 中的术语干员“${d}”没有可用的映射干员`, n = f.map((e) => `队列${e + 1}`).join("、");
			r.push(sa(e, `${t}（生效于${n}）`));
			continue;
		}
		let _ = h[g];
		m && c.set(m, (g + 1) % h.length);
		for (let e of f) s[e].add(_);
		p.operators[u] = _;
		let v = p.operatorStates;
		v?.[d] && (v[_] = v[d], !p.operators.includes(d) && !p.runOrderOperators?.includes(d) && delete v[d]);
	}
	return a.length && !r.length && n.plans.forEach((e, a) => {
		for (let e of tt(n, a, t)) for (let t of e) {
			let e = i.get(oa(t));
			if (e) {
				r.push(sa(e, `队列${a + 1} 中的映射干员“${t.name}”重复进驻`));
				break;
			}
		}
	}), {
		document: n,
		issues: r
	};
}
//#endregion
//#region src/utils/presentation.ts
function ua(e) {
	let t = Number(e.duration ?? 720);
	return Math.round(t / 60 * 100) / 100;
}
function G(e, t = 2) {
	return e.toLocaleString("zh-CN", {
		maximumFractionDigits: t,
		useGrouping: !1
	});
}
function da(e) {
	return e < 0 ? `-${G(Math.abs(e))}` : G(e);
}
function fa(e) {
	return `${e >= 0 ? "+" : ""}${G(e)}`;
}
function pa(e) {
	let t = e.calculation;
	if (!t) return [];
	if (t.type === "tradeGap") {
		let e = [`模式：${t.mode === "max" ? "最大效率" : "积分平均"}`, `差值基数：${G(t.gapBase)} × ${G(t.gapValue / Math.max(t.gapBase, 1))}% = ${G(t.gapValue)}%`];
		return t.mode === "integral" && e.push(`期望单耗时：${G(t.expectedOrderHours ?? 0)} 小时，首件进度：${G(t.firstItemProgress * 100)}%`, `完成订单：${G(t.completedOrders)}，每单净变化：${fa(-t.decrement)}%${t.orderIncrement > 0 ? `（订单效率补偿 ${fa(t.orderIncrement)}%）` : ""}`, `整站效率平均：${G(t.averageEfficiency)}%（初始 ${G(t.initialEfficiency)}%）`), t.fallbackReason && e.push(t.fallbackReason === "fixedOrder" ? "固定订单不参与逐单衰减，按最大效率计算" : "没有可用的订单分布，按最大效率计算"), e;
	}
	if (t.type === "stat") {
		let n = t.steps.map((e) => `${da(e.value)} × ${G(e.endHours - e.startHours)}`).join(" + ");
		return [`逐时段折算：${t.steps.map((e) => `${G(e.startHours)}-${G(e.endHours)} 小时：${da(e.value)}%`).join("；")}`, t.durationHours > 0 ? `加权平均：(${n}) ÷ ${G(t.durationHours)} = ${da(e.value)}%` : "加权平均：队列时长为 0，结果为 0%"];
	}
	if (t.type === "workHours") {
		let n = t.durationHours > 0 ? `效率：${G(t.baseValue)}% × ${G(t.activeHours)} ÷ ${G(t.durationHours)} = ${G(e.value)}%` : "效率：队列时长为 0，结果为 0%";
		return [
			`累计工作时长：${G(t.beforeHours)} + ${G(t.durationHours)} = ${G(t.beforeHours + t.durationHours)} 小时（阈值 ${G(t.threshold)} 小时）`,
			`生效时长：max(0, min(${G(t.durationHours)}, ${G(t.beforeHours)} + ${G(t.durationHours)} - ${G(t.threshold)})) = ${G(t.activeHours)} 小时`,
			n
		];
	}
	let n = t.steps.findIndex((e) => e.value >= t.cap), r = n >= 0 ? t.steps.slice(0, n) : t.steps, i = n >= 0 ? t.steps.slice(n).reduce((e, t) => e + t.weight, 0) : 0, a = [...r.map((e) => `${G(e.value)} × ${G(e.weight)}`), ...n >= 0 ? [`${G(t.cap)} × ${G(i)}`] : []].join(" + "), o = t.steps.reduce((e, t) => e + t.value * t.weight, 0), s = t.durationHours > 0 ? o / t.durationHours : 0, c = [
		`累计工作时长：${G(t.beforeHours)} + ${G(t.durationHours)} = ${G(t.beforeHours + t.durationHours)} 小时`,
		`档位公式：min(${G(t.startValue)} + (累计时长 + h - ${G(t.startHours)}) × ${G(t.step)}, ${G(t.cap)})`,
		t.durationHours > 0 ? `加权平均：(${a || "0"}) ÷ ${G(t.durationHours)} = ${G(e.value)}%` : "加权平均：队列时长为 0，结果为 0%"
	];
	if (t.workHours) {
		let n = t.durationHours > 0 ? `效率：${G(s)}% × ${G(t.workHours.activeHours)} ÷ ${G(t.durationHours)} = ${G(e.value)}%` : "效率：队列时长为 0，结果为 0%";
		c.push(`工作时长条件：生效 ${G(t.workHours.activeHours)} 小时 / ${G(t.durationHours)} 小时`, n);
	}
	return c;
}
function ma(e) {
	return pa(e).map((e) => {
		let t = e.indexOf("：");
		return t < 0 ? { value: e } : {
			label: e.slice(0, t + 1),
			value: e.slice(t + 1).trimStart()
		};
	});
}
function ha(e) {
	return G(e);
}
var ga = {
	...je,
	线索: "线索",
	无人机: "无人机",
	信用: "信用",
	公开招募标签刷新次数: "公开招募标签刷新次数",
	精英材料: "精英材料",
	固源岩: "固源岩",
	装置: "装置"
};
function K(e) {
	let t = A(e);
	return ga[t] ?? t;
}
function _a(e) {
	return K(e);
}
function va(e) {
	return e?.length ? `更容易获得${e.map((e) => typeof e == "number" ? `线索${e}` : e === "unowned" ? "尚未拥有的线索" : "已经拥有的线索").join("、")}` : "";
}
function ya(e, t) {
	return t * (e.conversion?.amountPerUnit ?? 1);
}
function ba(e) {
	return e.kind === "base" ? "基础消耗速度" : e.kind === "controlWorkers" ? `控制中枢干员减耗（${e.count ?? 0}人）` : e.kind === "facilityWorkers" ? `同设施干员减耗（${e.count ?? 0}人）` : `${[e.operator, e.skill].filter(Boolean).join(" · ") || "技能"}${e.stat === "moodRecover" ? "恢复" : "消耗"}`;
}
function xa(e) {
	let [t, ...n] = e.rateDetails;
	return t ? `${G(t.value)}${n.map((e) => ` ${e.value >= 0 ? "+" : "-"} ${G(Math.abs(e.value))}`).join("")} = ${G(e.costRate)}/小时` : `0 = ${G(e.costRate)}/小时`;
}
var Sa = {
	tradeSpd: "贸易效率",
	tradeGapEff: "订单差值效率",
	tradeNetEff: "贸易净效率",
	manuProd: "制造效率",
	recycleSpd: "回收效率",
	clueSpeed: "线索速度",
	clueChance: "线索概率",
	hireSpd: "公开招募效率",
	droneCharge: "无人机充能",
	orderLimit: "订单上限",
	storageCap: "仓库容量",
	facBase: "设施基础效率",
	abyssalBoost: "深海效果",
	moodRecover: "心情恢复",
	moodCost: "心情消耗",
	facilityCount: "设施数量",
	basePointGain: "基地点数产出",
	basePointConvert: "基地点数转化",
	tradeOrder: "订单规则",
	zeroOpMood: "干员心情清除",
	zeroOpBonus: "干员效率清除",
	moodSwap: "心情交换",
	skillTagConvert: "技能类别转换",
	operatorTraining: "干员练度效率"
}, Ca = /* @__PURE__ */ new Set([
	"tradeSpd",
	"tradeGapEff",
	"tradeNetEff",
	"manuProd",
	"recycleSpd",
	"clueSpeed",
	"clueChance",
	"hireSpd",
	"droneCharge",
	"facBase",
	"abyssalBoost",
	"operatorTraining"
]);
function wa(e) {
	return Sa[e] ?? "其他效果";
}
function Ta(e, t) {
	return `${fa(t)}${Ca.has(e) ? "%" : ""}`;
}
function Ea(e) {
	return Ca.has(e) ? "%" : "";
}
function Da(e, t = !1) {
	let n = e.baseMaterialPerHour ?? e.materialPerHour ?? {}, r = t ? e.effectiveMaterialPerHour ?? e.materialPerHour ?? {} : e.materialPerHour ?? {};
	return [.../* @__PURE__ */ new Set([...Object.keys(n), ...Object.keys(r)])].map((e) => ({
		material: e,
		amount: r[e] ?? 0,
		baseAmount: n[e] ?? 0
	})).filter(({ amount: e, baseAmount: t }) => Math.abs(e) > 1e-6 || Math.abs(t) > 1e-6);
}
function Oa(e) {
	return `${G(e)} 小时`;
}
function ka(e) {
	return e.overflowed === void 0 ? "未启用容量模拟" : e.overflowed ? "计划内会爆仓" : "计划内不爆仓";
}
//#endregion
//#region src/utils/resultPresentation.ts
function Aa(e, t) {
	return e.moods.filter((e) => e.working && (e.facilityId === t.facility.id || t.facility.type === "power" && e.facility === "power"));
}
function ja(e) {
	return e.plans.flatMap((e, t) => {
		let n = e.dormitoryRecoveries.length > 0 ? [{
			plan: e,
			planIndex: t,
			dormitory: {
				id: "dormitory-recovery",
				type: "dormitory",
				level: 0,
				index: 0
			},
			dormitoryRecoveries: e.dormitoryRecoveries,
			moods: []
		}] : [], r = e.facilities.filter((e) => e.facility.type !== "dormitory" && (e.production !== void 0 || e.capacity !== void 0 || e.details.length > 0)).map((n) => ({
			plan: e,
			planIndex: t,
			facility: n,
			moods: Aa(e, n),
			droneAccelerations: e.droneAccelerations.filter((e) => e.facilityId === n.facility.id)
		})), i = e.moods.filter((e) => e.facility === "control" && e.working), a = r.findIndex(({ facility: e }) => e?.facility.type === "recycle");
		return r.splice(a >= 0 ? a + 1 : r.length, 0, ...n), i.length > 0 ? [{
			plan: e,
			planIndex: t,
			moods: i
		}, ...r] : r;
	});
}
function Ma(e, t, n = {}) {
	let r = /* @__PURE__ */ new Map();
	return t.forEach((t) => {
		let i = t.dormitoryRecoveries ? "dormitory-recovery" : t.facility?.facility.id ?? t.dormitory?.id ?? "control", a = t.facility ? n.facilityLabel?.(t.facility) ?? `${O[t.facility.facility.type]} ${t.facility.facility.index + 1}` : t.dormitoryRecoveries ? O.dormitory : t.dormitory ? `${O.dormitory} ${t.dormitory.index + 1}` : O.control, o = r.get(i);
		o || (o = {
			key: i,
			label: a,
			activeColumnCount: 0,
			columns: e.plans.map((e, t) => ({
				plan: e,
				planIndex: t
			}))
		}, r.set(i, o));
		let s = o.columns[t.planIndex];
		s && (s.step || (o.activeColumnCount += 1), s.step = t);
	}), [...r.values()];
}
function Na(e) {
	return {
		name: e.name,
		probability: e.probability,
		quantity: e.quantity,
		time: e.time,
		...e.material === void 0 ? {} : { material: e.material },
		...e.amount === void 0 ? {} : { amount: e.amount }
	};
}
function Pa(e, t, n) {
	let r = e.baseMaterialPerHour ?? e.materialPerHour ?? {}, i = e.effectiveMaterialPerHour ?? e.materialPerHour ?? {};
	return [.../* @__PURE__ */ new Set([...Object.keys(r), ...Object.keys(i)])].map((e) => ({
		material: e,
		baseAmountPerHour: r[e] ?? 0,
		amount: i[e] ?? 0
	})).filter(({ baseAmountPerHour: e, amount: t }) => e < -1e-6 || t < -1e-6).map(({ material: e, baseAmountPerHour: r, amount: i }) => ({
		material: e,
		baseAmountPerHour: r,
		dailyAmount: i * t * 24 / n,
		queueTotal: i * t
	}));
}
function Fa(e, t) {
	t.forEach((t) => {
		let n = e.find((e) => e.material === t.material);
		n ? (n.baseAmountPerHour += t.baseAmountPerHour, n.dailyAmount += t.dailyAmount, n.queueTotal += t.queueTotal) : e.push({ ...t });
	});
}
function Ia(e, t, n = {}) {
	return e.dailyHours <= 0 ? [] : e.plans.map((r, i) => {
		let a = /* @__PURE__ */ new Map(), o = {};
		return r.facilities.forEach((t) => {
			let i = t.production;
			if (!i) return;
			On(o, i, r.durationHours);
			let s = i.baseAmountPerHour, c = i.amountPerHour, l = i.effectiveAmountPerHour ?? c, u = Pa(i, r.durationHours, e.dailyHours), d = a.get(i.product) ?? {
				product: i.product,
				baseEfficiency: 0,
				totalEfficiency: 0,
				baseOutputPerHour: 0,
				totalOutputPerHour: 0,
				selectedOutputPerHour: 0,
				dailyContribution: 0,
				queueTotal: 0,
				materials: [],
				facilities: []
			};
			Fa(d.materials, u), d.baseEfficiency += t.baseEfficiency, d.totalEfficiency += t.efficiency, d.baseOutputPerHour += s, d.totalOutputPerHour += c, d.selectedOutputPerHour += l, d.queueTotal += l * r.durationHours, d.facilities.push({
				label: n.facilityLabel?.(t) ?? `${O[t.facility.type]} ${t.facility.index + 1}`,
				baseEfficiency: t.baseEfficiency,
				totalEfficiency: t.efficiency,
				baseOutputPerHour: s,
				totalOutputPerHour: c,
				selectedOutputPerHour: l,
				materials: u,
				orders: (i.orders ?? []).map((e) => Na(e))
			}), a.set(i.product, d);
		}), {
			plan: r,
			planIndex: i,
			products: Array.from(a.values()).map((t) => ({
				...t,
				dailyContribution: t.selectedOutputPerHour * r.durationHours * 24 / e.dailyHours
			})),
			sanity: kn(Object.fromEntries(Object.entries(o).map(([t, n]) => [t, n * 24 / e.dailyHours])), t)
		};
	}).filter((e) => e.products.length > 0);
}
function La(e) {
	let t = {};
	e.dailyProductions.forEach((n) => {
		e.maaDroneAcceleration?.enabled && n.product === "无人机" || On(t, n, 24);
	});
	let n = e.dailyOutputs.find((e) => e.product === "信用");
	return n && (t.信用 = n.amountPerDay), t;
}
function Ra(e) {
	if (e === "赤金") return {
		factor: 500,
		label: "赤金点数"
	};
	if (e === "中级作战记录") return {
		factor: xn,
		label: "经验点数"
	};
}
function za(e, t) {
	return e[t] ?? 0;
}
function Ba(e, t, n, r, i) {
	let a = Ra(e), o = n?.items.find((t) => t.resource === e), s = t[e] ?? r ?? 0, c = a?.label ?? o?.amountUnit ?? K(e), l = s * (a?.factor ?? 1), u = Object.hasOwn(t, e) && Math.abs(s) <= 1e-6, d = o?.contribution ?? (n && (n.complete || u) ? 0 : void 0), f = r === void 0 || !a ? void 0 : r * a.factor;
	return {
		product: e,
		...i === void 0 ? {} : { sourceFacility: i },
		...r === void 0 ? {} : { grossAmount: r },
		...f === void 0 ? {} : { grossPoints: f },
		...a ? { grossPointsLabel: a.label } : {},
		netAmount: l,
		netResourceAmount: s,
		netUnit: c,
		...d === void 0 ? {} : { netContribution: d },
		showNet: r === void 0 || Math.abs(s - r) > 1e-6
	};
}
function Va(e, t, n, r = {}) {
	let i = e.dailyOutputs.filter((e) => e.kind === "production"), a = new Set(i.map((e) => e.product));
	return [...i.map((e) => Ba(e.product, t, n, e.amountPerDay, r.sourceFacilityForProduct?.(e.product))), ...e.dailyOutputs.filter((e) => e.kind === "net" && !a.has(e.product)).map((e) => Ba(e.product, t, n, void 0, r.sourceFacilityForProduct?.(e.product)))];
}
function Ha(e, t) {
	Object.entries(t).forEach(([t, n]) => {
		if (n !== void 0) {
			let r = e;
			r[t] = (r[t] ?? 0) + n;
		}
	});
}
function Ua(e, t) {
	let n = { ...t }, r = e.maaDroneAcceleration;
	return !r?.enabled || e.dailyHours <= 0 || r.details.forEach((t) => {
		Ha(n, {
			[t.product]: -t.extraAmount * 24 / e.dailyHours,
			...Object.fromEntries(Object.entries(t.extraMaterial).map(([t, n]) => [t, -n * 24 / e.dailyHours]))
		});
	}), n;
}
function Wa(e, ...t) {
	let n = /* @__PURE__ */ new Set([e]);
	return t.forEach((e) => {
		Object.entries(e).forEach(([e, t]) => {
			t !== void 0 && Math.abs(t) > 1e-6 && n.add(e);
		});
	}), [...n];
}
function Ga(e, t, n, r, i) {
	return r.filter((n) => n !== "无人机" && (n === e || Math.abs(za(t, n)) > 1e-6)).map((r) => Ba(r, t, void 0, r === e ? n : void 0, i?.(r)));
}
function Ka(e, t, n, r = {}) {
	return e.dailyHours <= 0 ? [] : t.scenarios.map((t) => {
		let i = e.dailyProductions.find((e) => e.product === t.product), a = i ? (i.effectiveAmountPerDay ?? i.amountPerDay) - (e.maaDroneAcceleration?.details.filter((e) => e.product === t.product).reduce((t, n) => t + n.extraAmount * 24 / e.dailyHours, 0) ?? 0) : 0, o = Ua(e, n);
		Ha(o, t.extraFlow);
		let s = Wa(t.product, t.extraFlow), c = za(t.extraFlow, t.product);
		return {
			scenario: t,
			views: [{
				key: "extra",
				label: "无人机额外产出与消耗",
				cards: Ga(t.product, t.extraFlow, c, s, r.sourceFacilityForProduct)
			}, {
				key: "accelerated",
				label: "全部无人机加速后",
				cards: Ga(t.product, o, a + c, s, r.sourceFacilityForProduct)
			}]
		};
	});
}
function qa(e, t) {
	function n(e) {
		return e.basePointDetails.filter((e) => !t || t.has(e.term));
	}
	return e.plans.some((e) => n(e).length > 0) ? e.plans.map((e, t) => ({
		plan: e,
		planIndex: t,
		points: n(e)
	})) : [];
}
function Ja(e) {
	let t = e.maaDroneAcceleration?.details ?? [], n = e.maaDroneAcceleration?.candidates ?? [];
	return e.plans.map((e, r) => ({
		plan: e,
		planIndex: r,
		details: t.filter((e) => e.planIndex === r),
		candidates: n.filter((e) => e.planIndex === r)
	}));
}
function Ya(e, t) {
	let { facility: n } = e;
	if (n.type === "power") return O[n.type];
	let r = t.filter((e) => e.type === n.type).length;
	return `${O[n.type]}${r > 1 ? ` ${n.index + 1}` : ""}`;
}
function Xa(e, t) {
	let n = [e.operator, e.skill].filter(Boolean).join(" · "), r = O[e.facility] ?? e.facility;
	return e.kind === "convert" && e.from ? `${n}（${r}，由${t[e.from]?.name ?? e.from} × ${G(e.rate ?? 0)}派生）` : `${n}（${r}）`;
}
function Za(e, t) {
	return t[e]?.name ?? e;
}
function Qa(e, t) {
	return !e.inherited || e.inheritedFromPlanIndex === void 0 ? "" : `继承自 ${t[e.inheritedFromPlanIndex]?.name || `队列${e.inheritedFromPlanIndex + 1}`}`;
}
function $a(e, t) {
	return e === "信用" ? "meeting" : t.dailyFacilities.find((t) => t.production?.product === e)?.facility.type;
}
function eo(e, t) {
	let n = t.dailyAmounts ?? La(e), r = kn(n, t.sanityValues), i = ja(e), a = {
		sourceFacilityForProduct: t.sourceFacilityForProduct,
		facilityLabel: t.facilityLabel
	};
	return {
		calculationSteps: i,
		calculationStepGroups: Ma(e, i, a),
		dailyOutputQueueDetails: Ia(e, t.sanityValues, a),
		dailySanityAmounts: n,
		dailySanityResult: r,
		dailyOutputCards: Va(e, n, r, a),
		droneScenarioDisplays: t.droneAcceleration ? Ka(e, t.droneAcceleration, n, a) : [],
		basePointQueueDetails: qa(e, t.visibleBasePointTerms),
		maaDroneQueueDetails: Ja(e)
	};
}
//#endregion
//#region src/utils/notices.ts
var to = [
	{
		code: "efficiency-data-error",
		label: "效率数据读取失败",
		level: "error"
	},
	{
		code: "schedule-period-error",
		label: "定时换班时间无效",
		level: "error"
	},
	{
		code: "missing-skill-data",
		label: "找不到干员技能数据",
		level: "error"
	},
	{
		code: "negative-power",
		label: "电力不足",
		level: "warning"
	},
	{
		code: "duplicate-operator",
		label: "同一队列存在重复干员",
		level: "warning"
	},
	{
		code: "special-operator-mapping",
		label: "特殊干员没有可用的映射干员",
		level: "warning"
	},
	{
		code: "maa-drone-target",
		label: "无人机加速目标无效",
		level: "warning"
	},
	{
		code: "mood-inheritance",
		label: "发现心情继承异常",
		level: "warning"
	},
	{
		code: "mood-work-zero",
		label: "有干员心情为 0",
		level: "warning"
	},
	{
		code: "fiammetta-mood",
		label: "菲亚梅塔心情恢复提示",
		level: "warning"
	},
	{
		code: "schedule-period-gap",
		label: "定时换班存在时间空档",
		level: "info"
	},
	{
		code: "layout-inferred",
		label: "本次计算使用了推测布局",
		level: "info"
	},
	{
		code: "maa-drone-overflow",
		label: "发现无人机爆仓风险",
		level: "info"
	},
	{
		code: "mood-auto-rest-no-space",
		label: "宿舍槽位不足，无法自动休整",
		level: "info"
	},
	{
		code: "mood-auto-rest-not-recovered",
		label: "自动休整后心情未达到预期",
		level: "info"
	},
	{
		code: "overflow-risk",
		label: "发现爆仓风险",
		level: "info"
	}
];
function no(e) {
	let t = [], n = e.document, r = n?.layout?.reduce((e, t) => {
		let n = at(t.type, t.level);
		return n >= 0 ? e.provided += n : e.used += -n, e.net = e.provided - e.used, e;
	}, {
		used: 0,
		provided: 0,
		net: 0
	}) ?? {
		used: 0,
		provided: 0,
		net: 0
	};
	if (r.net < 0 && t.push({
		code: "negative-power",
		level: "warning",
		message: "电力不足",
		details: [`当前布局提供 ${r.provided} 点电力，消耗 ${r.used} 点电力，净电力 ${r.net} 点`]
	}), e.efficiencyError) return t.push({
		code: "efficiency-data-error",
		level: "error",
		message: "效率数据读取失败",
		details: [e.efficiencyError]
	}), t;
	let i = n ? we(n) : void 0;
	if (i?.errors.length) return t.push({
		code: "schedule-period-error",
		level: "error",
		message: "定时换班时间无效",
		details: i.errors
	}), t;
	i?.warnings.length && t.push({
		code: "schedule-period-gap",
		level: "info",
		message: "定时换班存在时间空档",
		details: i.warnings
	});
	let a = e.result;
	if (!a) return t;
	if (a.layoutSource === "inferred" && t.push({
		code: "layout-inferred",
		level: "info",
		message: "本次计算使用了推测布局",
		details: ["排班表未包含布局，已按队列中的设施自动推测"]
	}), n) {
		let r = nt(n, e.catalog).map(({ planIndex: e, name: t, locations: r }) => `${n.plans[e]?.name?.trim() || `队列${e + 1}`}：${t}（${r.join("、")}）`);
		r.length > 0 && t.push({
			code: "duplicate-operator",
			level: "warning",
			message: "同一队列存在重复干员",
			details: r
		});
		let i = la(n, e.catalog).issues;
		i.length > 0 && t.push({
			code: "special-operator-mapping",
			level: "warning",
			message: "特殊干员没有可用的映射干员",
			details: i.map((e) => `${n.plans[e.planIndex]?.name?.trim() || `队列${e.planIndex + 1}`} · ${O[e.room]} ${e.roomIndex + 1} 槽位${e.slotIndex + 1} · ${e.name}：${e.errorMessage}`)
		});
	}
	let o = a.maaDroneAcceleration?.warnings ?? [], s = o.filter((e) => e.code === "overflow").map((e) => e.message);
	s.length > 0 && t.push({
		code: "maa-drone-overflow",
		level: "info",
		message: "发现无人机爆仓风险",
		details: s
	});
	let c = o.filter((e) => e.code !== "overflow").map((e) => e.message);
	c.length > 0 && t.push({
		code: "maa-drone-target",
		level: "warning",
		message: "无人机加速目标无效",
		details: c
	}), a.warnings.length > 0 && t.push({
		code: "missing-skill-data",
		level: "error",
		message: "找不到干员技能数据",
		details: a.warnings
	});
	let l = a.plans.flatMap((e, t) => e.moodWarnings.map((n) => `${e.name || `队列${t + 1}`} · ${O[n.facility]} ${n.facilityIndex + 1} · ${n.operator}：上一队列结束心情 ${G(n.previousEnd)}，当前手动设置为 ${G(n.configuredStart)}`));
	l.length > 0 && t.push({
		code: "mood-inheritance",
		level: "warning",
		message: "发现心情继承异常",
		details: l
	});
	let u = a.plans.flatMap((e, t) => e.moods.filter((e) => dt.includes(e.facility)).flatMap((n) => {
		let r = `${e.name || `队列${t + 1}`} · ${O[n.facility]} ${n.facilityIndex + 1} · ${n.operator}`;
		return n.start <= 1e-6 ? [`${r}：整轮心情为 0，未实际工作`] : n.end <= 1e-6 ? [`${r}：工作后心情从 ${G(n.start)} 降至 0`] : [];
	}));
	u.length > 0 && t.push({
		code: "mood-work-zero",
		level: "warning",
		message: "有干员心情为 0",
		details: u
	});
	let d = a.plans.flatMap((e, t) => e.autoRestWarnings.map((n) => {
		let r = n.facilityIndex === void 0 ? "" : ` · 宿舍 ${n.facilityIndex + 1}`, i = n.reason === "no-space" ? `休整前心情 ${G(n.startMood)}` : `休整后心情 ${G(n.endMood)}，低于下次工作预期 ${G(n.expectedMood)}（休整前 ${G(n.startMood)}）`;
		return {
			detail: `${e.name || `队列${t + 1}`} · ${n.operator}${r}：${i}`,
			reason: n.reason
		};
	})), f = d.filter((e) => e.reason === "no-space").map((e) => e.detail);
	f.length > 0 && t.push({
		code: "mood-auto-rest-no-space",
		level: "info",
		message: "宿舍槽位不足，无法自动休整",
		details: f
	});
	let p = d.filter((e) => e.reason === "not-recovered").map((e) => e.detail);
	if (p.length > 0 && t.push({
		code: "mood-auto-rest-not-recovered",
		level: "info",
		message: "自动休整后心情未达到预期",
		details: p
	}), a.fiammettaWarnings.length > 0) {
		let e = a.fiammetta?.mode === "direct";
		t.push({
			code: "fiammetta-mood",
			level: "warning",
			message: e ? "菲亚梅塔无法完全恢复这些干员心情" : "发现菲亚梅塔心情恢复异常",
			details: e ? [] : a.fiammettaWarnings
		});
	}
	let m = a.plans.flatMap((e, t) => e.facilities.flatMap((r) => {
		let i = r.production;
		if (!i?.overflowed || i.breachTime === void 0) return [];
		let a = r.facility.type === "power" ? e.moods.filter((e) => e.facility === "power").map((e) => e.operator) : e.moods.filter((e) => e.facilityId === r.facility.id).map((e) => e.operator), o = i.breachTime <= 0 ? "将立即爆仓" : `将在工作 ${Oa(i.breachTime)}后爆仓`;
		return [`${e.name || `队列${t + 1}`} · ${Ya(r, n?.layout ?? [])} · ${a.join("、") || "无干员"}：${o}`];
	}));
	return m.length > 0 && t.push({
		code: "overflow-risk",
		level: "info",
		message: "发现爆仓风险",
		details: m
	}), t;
}
function ro(e) {
	let t = e.plans.flatMap((t, n) => Ee.flatMap((r) => {
		let i = t.rooms[r];
		if (!Array.isArray(i)) return [];
		let a = $e(e.layout, r, i);
		return i.slice(a).map((e, i) => ({
			planName: t.name || `队列${n + 1}`,
			type: r,
			index: a + i,
			room: e
		}));
	}));
	if (t.length !== 0) return {
		code: "import-extra-rooms",
		level: "error",
		message: "导入排班表包含未登记设施实例",
		details: t.map((e) => {
			let t = e.room.operators?.filter((e) => !!e), n = t?.length ? `：${t.join("、")}` : "";
			return `${e.planName} · ${O[e.type]} ${e.index + 1}${n}`;
		}),
		closable: !0
	};
}
//#endregion
//#region src/utils/resultDisplay.ts
var io = "net", ao = "sanity", oo = "sanity-missing", so = "points";
function co(e) {
	let t = "", n = [];
	for (let r of e) {
		if (typeof r == "string") {
			t += r;
			continue;
		}
		t += `{${n.length}}`, n.push({
			value: r.value,
			...r.format === "signed" ? { signed: !0 } : {}
		});
	}
	return n.length === 0 ? { template: t } : {
		template: t,
		raws: n
	};
}
function lo(e) {
	return e.signed === !0 ? fa(e.value) : G(e.value);
}
function q(e, t = lo) {
	let n = e.raws;
	return n === void 0 || n.length === 0 ? e.template : e.template.replace(/\{(\d+)\}/g, (e, r) => {
		let i = n[Number(r)];
		return i === void 0 ? e : t(i, Number(r));
	});
}
function J(...e) {
	return co(e);
}
function Y(e) {
	return { template: e };
}
function uo(e, t = "number") {
	return co([{
		value: e,
		format: t
	}]);
}
function X(e, t, n) {
	return co([{
		value: e,
		format: t
	}, n]);
}
function Z(e, t = "number") {
	return {
		value: e,
		format: t
	};
}
function fo(e, t, n = so) {
	let r = Ra(t);
	if (r !== void 0) return n === "raw" ? [
		t,
		" × ",
		Z(e)
	] : n === "points" ? [
		r.label,
		" × ",
		Z(e * r.factor)
	] : [
		t,
		" × ",
		Z(e),
		"（",
		Z(e * r.factor),
		"）"
	];
}
function po(e, t, n, r, i = {}) {
	let a = Ra(t);
	if (a === void 0) return;
	let o = n ?? so, s = i.unitSuffix ?? "", c = i.prefix ?? "";
	return o === "raw" ? i.resourceFirst ? [
		c,
		t,
		" ",
		Z(e, r),
		s
	] : [
		c,
		Z(e, r),
		s
	] : o === "points" ? i.resourceFirst ? [
		c,
		a.label,
		" ",
		Z(e * a.factor, r),
		s
	] : [
		c,
		Z(e * a.factor, r),
		s
	] : i.resourceFirst ? [
		c,
		t,
		" ",
		Z(e, r),
		s,
		"（",
		Z(e * a.factor, r),
		"）"
	] : [
		c,
		Z(e, r),
		s,
		"（",
		Z(e * a.factor, r),
		"）"
	];
}
function Q(e, t, n, r, i, a = {}) {
	let o = po(e, t, n, r, a);
	return o === void 0 ? i : J(...o);
}
function $(e, t, n) {
	return {
		key: e,
		...t === void 0 ? {} : { label: t },
		value: n
	};
}
function mo(e, t, n, r) {
	return {
		key: e,
		...t === void 0 ? {} : { label: t },
		rows: n,
		...r === void 0 ? {} : { sections: r }
	};
}
function ho(e, t) {
	return e.name || `队列${t + 1}`;
}
function go(e) {
	return J(" · ", Z(e, "number"), " 小时");
}
function _o(e, t) {
	let n = e.facility;
	return n ? Qa(n, t.plans) : "";
}
function vo(e, t) {
	return J(" · ", Z(t.durationHours, "number"), " 小时", ...e.inheritedLabel ? ["· ", e.inheritedLabel] : []);
}
function yo(e, t, n, r = so) {
	let i = [], a = Ra(e.product);
	if (e.showNet) {
		let t = r;
		if (a === void 0) i.push({
			key: io,
			value: J("净收入 ", Z(e.netAmount, "signed"), ` ${e.netUnit}`)
		});
		else if (t === "both") i.push({
			key: io,
			value: J("净收入 ", Z(e.netResourceAmount, "signed"), "（", Z(e.netAmount, "signed"), "）")
		});
		else if (e.grossAmount !== void 0) {
			let n = t === "raw", r = n ? K(e.product) : a.label;
			i.push({
				key: io,
				value: J("净收入 ", Z(n ? e.netResourceAmount : e.netAmount, "signed"), ` ${r}`)
			});
		}
	}
	return i.push(...t), n && i.push(e.netContribution === void 0 ? {
		key: oo,
		value: Y("未计入")
	} : {
		key: ao,
		value: J(Z(e.netContribution, "signed"), " 理智")
	}), i;
}
function bo(e, t, n, r = [], i = so) {
	let a = t.grossAmount, o = a ?? t.netResourceAmount, s = Ra(t.product), c = a === void 0 ? "signed" : "number", l = i === "points" ? s?.label : i === "raw" && s !== void 0 ? t.product : void 0, u = i === "points" && s ? o * s.factor : o, d = i === "both" && s ? J(Z(o, c), "（", Z(o * s.factor, c), "）") : uo(u, c);
	return {
		key: e,
		product: t.product,
		...t.sourceFacility === void 0 ? {} : { sourceFacility: t.sourceFacility },
		main: d,
		...l === void 0 ? {} : { mainUnit: l },
		lines: yo(t, r, n, i)
	};
}
function xo(e, t) {
	let n = e.dailyHours > 0 ? t.dailyAmounts ?? La(e) : void 0, r = n ? kn(n, t.sanityValues) : void 0, i = n && r ? Va(e, n, r, { sourceFacilityForProduct: t.sourceFacilityForProduct }) : [];
	return {
		key: "daily-output",
		label: "每日产出",
		cycleHours: J(Z(e.dailyHours, "number"), " 小时"),
		tiles: i.map((e) => bo(`daily-${e.product}`, e, !0, [], t.resourceAmountDisplayMode)),
		...r ? { totalTile: {
			key: "daily-sanity-total",
			product: "理智",
			main: uo(r.total, "signed"),
			lines: []
		} } : {},
		empty: "当前排班没有可统计的产出",
		...r && !r.complete ? { warning: `总理智不完整：未设置${r.missing.join("、")}价值` } : {}
	};
}
function So(e) {
	return {
		label: "无人机使用策略",
		inputLabel: "本排班表专用策略（可选）",
		placeholder: "留空时按通用设置自动选择",
		hint: "输入一行：贸易站等级，后接干员；干员名末尾的 0、1、2 表示精 0、精 1、精 2。留空时按通用设置中的最低贸易站等级自动选择。",
		empty: "未设置有效的龙门币贸易站策略",
		...e.droneAcceleration?.strategyError === void 0 ? {} : { strategyError: e.droneAcceleration.strategyError }
	};
}
function Co(e, t) {
	let n = t.droneAcceleration;
	return n ? Ka(e, n, t.dailyAmounts ?? La(e), { sourceFacilityForProduct: t.sourceFacilityForProduct }).map((e) => {
		let n = e.scenario, r = t.resourceAmountDisplayMode ?? so, i = Ra(n.product), a = r === "both" && i !== void 0 ? J("基础 ", Z(n.baseAmountPerHour, "number"), "/小时（", Z(n.baseAmountPerHour * i.factor, "number"), "）") : Q(n.baseAmountPerHour, n.product, r, "number", J("基础 ", Z(n.baseAmountPerHour, "number"), "/小时"), {
			unitSuffix: "/小时",
			prefix: "基础 "
		});
		return {
			key: n.key,
			title: Y(K(n.product)),
			meta: J(Z(n.droneAmount, "number"), "架 · ", Z(n.acceleratedHours, "number"), "小时"),
			baseRate: a,
			views: e.views.map((e) => ({
				key: e.key,
				label: e.label,
				tiles: e.cards.map((n) => bo(`${e.key}-${n.product}`, n, !1, [], t.resourceAmountDisplayMode))
			}))
		};
	}) : [];
}
function wo(e, t, n) {
	return Object.entries(e.extraMaterial).map(([e, r]) => $(`${t}-material-${e}`, Y("无人机额外材料"), Q(r, e, n, "signed", J(K(e), " ", Z(r, "signed")), { resourceFirst: !0 })));
}
function To(e, t) {
	return e.overflowed ? [$(`${t}-overflow`, Y("无人机爆仓"), J("超出 ", Z(e.overflowAmount, "number"), "架"))] : [];
}
function Eo(e, t, n) {
	return [
		$(`${t}-base`, Y("基础速率"), Q(e.baseAmountPerHour, e.product, n, "number", X(e.baseAmountPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
		$(`${t}-amount`, Y("消耗无人机"), J(Z(e.droneAmount, "number"), "架")),
		$(`${t}-hours`, Y("加速时长"), J(Z(e.acceleratedHours, "number"), "小时")),
		$(`${t}-extra`, Y("无人机额外产出"), Q(e.extraAmount, e.product, n, "number", uo(e.extraAmount, "number"))),
		...wo(e, t, n),
		...To(e, t)
	];
}
function Do(e, t, n) {
	return t.flatMap((t) => {
		let r = `drone-${t.facilityId}-${t.order}`, i = e.plans[t.sourcePlanIndex];
		return [
			$(`${r}-room`, Y("设施"), Y(`${O[t.room]}${t.facilityIndex + 1}`)),
			$(`${r}-order`, Y("加速时机"), Y(t.order === "pre" ? "换班前" : "换班后")),
			$(`${r}-source`, Y("来源队列"), Y(i ? ho(i, t.sourcePlanIndex) : `队列${t.sourcePlanIndex + 1}`)),
			$(`${r}-product`, Y("产物"), Y(K(t.product))),
			...Eo(t, r, n)
		];
	});
}
function Oo(e, t) {
	return e.flatMap((e) => {
		let n = `facility-drone-${e.facilityId}-${e.order}`;
		return [
			$(`${n}-order`, Y("加速时机"), Y(e.order === "pre" ? "换班前" : "换班后")),
			$(`${n}-product`, Y("加速产物"), Y(K(e.product))),
			...Eo(e, n, t)
		];
	});
}
function ko(e, t) {
	let n = e.maaDroneAcceleration;
	if (!n?.enabled) return;
	let r = Ja(e).map((n) => {
		let r = n.candidates.filter((e) => !e.accelerated), i = [];
		return n.details.length && i.push(mo(`maa-${n.planIndex}-details`, void 0, Do(e, n.details, t))), r.length && i.push({
			key: `maa-${n.planIndex}-others`,
			label: "其他设施加速收益",
			rows: [],
			entries: r.map((e) => ({
				key: `candidate-${e.facilityId}`,
				rows: [],
				cells: [
					Y(`${O[e.room]}${e.facilityIndex + 1}`),
					Y(K(e.product)),
					Q(e.baseAmountPerHour, e.product, t, "number", J("基础 ", Z(e.baseAmountPerHour, "number"), "/小时"), {
						unitSuffix: "/小时",
						prefix: "基础 "
					}),
					J("额外 ", ...po(e.extraAmount, e.product, t, "number") ?? [Z(e.extraAmount, "number")], ...Object.entries(e.extraMaterial).flatMap(([e, n]) => [" · ", ...po(n, e, t, "signed", { resourceFirst: !0 }) ?? [
						K(e),
						" ",
						Z(n, "signed")
					]]))
				]
			}))
		}), {
			key: `maa-${n.planIndex}`,
			title: Y(ho(n.plan, n.planIndex)),
			subtitle: go(n.plan.durationHours),
			...n.candidates.length ? { badge: Y(`${n.candidates.length} 项`) } : {},
			sections: i,
			...n.details.length ? {} : { empty: "当前队列未设置无人机加速" }
		};
	});
	return {
		key: "maa-drone-acceleration",
		label: "MAA 换班式无人机加速",
		hint: J("消耗 ", Z(n.usedDrones, "number"), " 架"),
		cards: r
	};
}
function Ao(e, t, n, r = {}) {
	let i = r.includeBaseRate ?? !0, a = r.includeMaterialLabel === !1 ? "" : "材料消耗 · ";
	return t.flatMap((t) => {
		let r = K(t.material);
		return [
			...i ? [$(`${e}-${t.material}-base`, Y(`${a}基础速率`), Q(t.baseAmountPerHour, t.material, n, "signed", J(r, " ", Z(t.baseAmountPerHour, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			}))] : [],
			$(`${e}-${t.material}-daily`, Y(`${a}队列折算总消耗`), Q(t.dailyAmount, t.material, n, "signed", J(r, " ", Z(t.dailyAmount, "signed"), "/日"), {
				unitSuffix: "/日",
				resourceFirst: !0
			})),
			$(`${e}-${t.material}-total`, Y(`${a}队列时长总消耗`), Q(t.queueTotal, t.material, n, "signed", J(r, " ", Z(t.queueTotal, "signed")), { resourceFirst: !0 }))
		];
	});
}
function jo(e, t) {
	return e.orders.map((n) => $(`${e.label}-order-${n.name}-name`, J(`订单摘要 · ${n.name} · `, Z(n.probability * 100, "number"), "%"), J(Z(n.quantity), " / ", Z(n.time, "number"), " 小时", ...n.material ? [" · ", ...fo(n.amount ?? 0, n.material, t) ?? [
		K(n.material),
		" × ",
		Z(n.amount ?? 0)
	]] : [])));
}
function Mo(e, t) {
	let n = [
		$(`${e.product}-efficiency`, Y("总效率"), X(e.totalEfficiency, "number", "%")),
		$(`${e.product}-total-output`, Y("总产出速率"), Q(e.totalOutputPerHour, e.product, t, "number", X(e.totalOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
		$(`${e.product}-daily`, Y("队列折算总产出"), Q(e.dailyContribution, e.product, t, "number", J(Z(e.dailyContribution, "number"), "/日"), { unitSuffix: "/日" })),
		$(`${e.product}-queue-total`, Y("队列时长总产出"), Q(e.queueTotal, e.product, t, "number", uo(e.queueTotal, "number")))
	], r = [];
	return e.materials.length && r.push({
		key: `${e.product}-materials`,
		label: "材料消耗合计",
		rows: Ao(`${e.product}-material`, e.materials, t, {
			includeBaseRate: !1,
			includeMaterialLabel: !1
		})
	}), e.facilities.length && r.push({
		key: `${e.product}-facilities`,
		label: "设施明细",
		rows: [],
		entries: e.facilities.map((n) => ({
			key: `${e.product}-${n.label}`,
			title: Y(n.label),
			rows: [
				$(`${n.label}-eff`, Y("整体效率"), X(n.totalEfficiency, "number", "%")),
				$(`${n.label}-base`, Y("基础产出速率"), Q(n.baseOutputPerHour, e.product, t, "number", X(n.baseOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
				$(`${n.label}-total`, Y("实际产出速率"), Q(n.totalOutputPerHour, e.product, t, "number", X(n.totalOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
				...Ao(`${n.label}-material`, n.materials, t),
				...jo(n, t)
			]
		}))
	}), {
		key: `product-${e.product}`,
		label: K(e.product),
		rows: n,
		...r.length ? { sections: r } : {}
	};
}
function No(e, t) {
	let n = e.sanity.items.map((e) => ({
		key: `sanity-${e.resource}`,
		label: Q(e.amount / (Ra(e.resource)?.factor ?? 1), e.resource, t, "signed", J(e.label, " · ", Z(e.amount, "signed"), " ", e.amountUnit, "/日"), {
			unitSuffix: "/日",
			resourceFirst: !0
		}),
		...e.contribution === void 0 ? { value: Y("未计入") } : { value: J(Z(e.contribution, "signed"), " 理智") }
	}));
	return n.push({
		key: "sanity-total",
		label: Y(e.sanity.complete ? "队列等效理智合计" : "队列等效理智合计（部分）"),
		value: J(Z(e.sanity.total, "signed"), "理智/日")
	}), {
		key: "queue-sanity",
		label: "队列等效理智",
		rows: n
	};
}
function Po(e, t) {
	let n = Ia(e, t.sanityValues, t.facilityLabel ? { facilityLabel: t.facilityLabel } : {});
	if (n.length) return {
		key: "daily-output-breakdown",
		label: "队列计算明细",
		hint: Y("按队列时长折算到每日产出"),
		cards: n.map((e) => ({
			key: `daily-output-${e.planIndex}`,
			title: Y(ho(e.plan, e.planIndex)),
			subtitle: go(e.plan.durationHours),
			badge: Y(`${e.products.length} 种产物`),
			sections: [...e.products.map((e) => Mo(e, t.resourceAmountDisplayMode)), No(e, t.resourceAmountDisplayMode)]
		}))
	};
}
function Fo(e, t) {
	let n = qa(e, t.visibleBasePointTerms);
	if (n.length) return {
		key: "base-points",
		label: "基地点数",
		columns: n.map((e) => ({
			key: `base-points-${e.planIndex}`,
			title: Y(ho(e.plan, e.planIndex)),
			subtitle: go(e.plan.durationHours),
			points: e.points.map((e) => ({
				key: e.term,
				name: Y(t.basePointLabel?.(e.term) ?? Za(e.term, {})),
				value: uo(e.value),
				sources: e.sources.map((n, r) => ({
					key: `${e.term}-${n.operator}-${n.kind}-${r}`,
					label: Y(t.basePointSource?.(n) ?? Xa(n, {})),
					value: uo(n.value, "signed")
				}))
			})),
			empty: "当前队列无基地点数"
		}))
	};
}
function Io(e) {
	return {
		key: "skill-details",
		label: "生效技能明细",
		rows: [],
		entries: e.map((e, t) => {
			let n = Ea(e.stat);
			return {
				key: `skill-${e.operator}-${e.skill ?? "skill"}-${e.stat}-${t}`,
				title: J(e.operator, ...e.skill ? [" · ", e.skill] : []),
				value: J(`${wa(e.stat)} `, Z(e.value, "signed"), n),
				rows: ma(e).map((e, t) => ({
					key: `calculation-${t}`,
					...e.label ? { label: Y(e.label) } : {},
					value: Y(e.value)
				}))
			};
		})
	};
}
function Lo(e, t) {
	return {
		key: "moods",
		label: "干员心情消耗步骤",
		rows: [],
		entries: e.map((e) => {
			let n = e.rateDetails.map((e, t) => ({
				key: `mood-rate-${e.kind}-${t}`,
				label: Y(ba(e)),
				value: X(e.value, "signed", "/小时")
			}));
			return n.push($("mood-cost-rate", Y("消耗速度"), Y(xa(e))), $("mood-calculation", Y("计算过程"), J(`${G(e.start)} - ${G(e.costRate)} × ${G(t.durationHours)} = ${G(e.end)}`)), $("mood-end", Y("剩余心情"), uo(e.end))), {
				key: `mood-${e.facilityId}-${e.slotIndex}-${e.operator}`,
				title: Y(e.operator),
				rows: n
			};
		})
	};
}
function Ro(e, t = !1, n = !1) {
	return `${{
		shared: "群体恢复",
		self: n ? "固定恢复" : "自身恢复",
		single: "单体恢复",
		spread: t ? "特定恢复 · 均摊总量" : "特定恢复 · 均摊",
		specific: "特定恢复"
	}[e.distribution]}${e.skill ? ` · ${e.skill}` : ""}`;
}
function zo(e) {
	return e.maxGroup === "dormRec-overall" ? "shared" : e.subjects === "single" ? "single" : e.subjects === "spread" ? "spread" : e.scope === "self" ? "self" : e.scope === "op" || e.op !== void 0 || e.moodBelow !== void 0 || e.scopeGroup !== void 0 ? "specific" : "shared";
}
function Bo(e, t, n) {
	return {
		key: "dormitory-recovery",
		rows: [],
		sections: e.slice().sort((e, t) => e.facilityIndex - t.facilityIndex).map((e) => {
			let r = `宿舍 ${e.facilityIndex + 1}`, i = new Set(e.operators.filter((e) => e.automaticRest).map((e) => e.operator)), a = [$(`dormitory-${e.facilityId}-base-recovery-rate`, Y("基础恢复速度"), X(e.baseRate, "number", " 心情/小时"))];
			e.contributions.filter((e) => n || !i.has(e.operator)).forEach((t, n) => {
				let r = {
					operator: t.operator,
					...t.skill === void 0 ? {} : { skill: t.skill },
					value: t.value,
					distribution: zo(t)
				};
				a.push($(`dormitory-${e.facilityId}-room-source-${n}`, Y(`${t.operator} · ${Ro(r, !0, e.operators.some((e) => e.operator === t.operator && e.blocksOtherRecovery === !0))}`), X(t.value, "signed", " 心情/小时")));
			});
			let o = e.operators.filter((e) => n || !e.automaticRest).map((n) => {
				let r = [];
				return n.contributions.forEach((e, t) => {
					r.push($(`dormitory-operator-source-${t}`, Y(`${e.operator} · ${Ro(e, !1, n.blocksOtherRecovery === !0)}`), X(e.value, "signed", " 心情/小时")));
				}), r.push($("dormitory-operator-final-rate", Y("实际恢复速度"), X(n.rate, "number", " 心情/小时"))), n.startMood !== void 0 && n.expectedMood !== void 0 && n.recoveredMood !== void 0 && n.endMood !== void 0 && r.push($("dormitory-operator-start-mood", Y("队列开始时心情"), uo(n.startMood)), $("dormitory-operator-recovery-amount", Y("队列内恢复量"), X(n.recoveredMood, "number", " 心情")), $("dormitory-operator-end-mood", Y("队列结束时心情"), J(`${G(n.endMood)}（目标 ${G(n.expectedMood)}，${G(t.durationHours)} 小时）`))), {
					key: `dormitory-${e.facilityId}-operator-${n.slotIndex}-${n.operator}`,
					title: Y(n.operator),
					rows: r
				};
			});
			return {
				key: `dormitory-${e.facilityId}`,
				label: r,
				rows: a,
				entries: o
			};
		})
	};
}
function Vo(e, t) {
	let n = e.production, r = [];
	if (n) {
		r.push($("production-product", Y("产物"), Y(_a(n.product)))), n.cluePreferences?.length && r.push($("production-clue", Y("线索倾向"), Y(va(n.cluePreferences)))), r.push($("production-base-rate", Y("基础速率"), Q(n.baseAmountPerHour, n.product, t.resourceAmountDisplayMode, "number", X(n.baseAmountPerHour, "number", "/小时"), { unitSuffix: "/小时" })), $("production-rate", Y("实际速率"), Q(n.amountPerHour, n.product, t.resourceAmountDisplayMode, "number", X(n.amountPerHour, "number", "/小时"), { unitSuffix: "/小时" })), $("production-item-rate", Y("容量消耗速率"), n.itemRate === void 0 ? Y("") : Q(n.itemRate, n.product, t.resourceAmountDisplayMode, "number", J(Z(n.itemRate, "number"), "/小时"), { unitSuffix: "/小时" })));
		let i = Da(n, t.simulateOverflow ?? !1);
		if ((e.facility.type === "trading" || e.facility.type === "manufacture" || e.facility.type === "recycle") && i.length && i.forEach((e, n) => {
			r.push($(`facility-material-${e.material}-${n}-base`, Y("基础材料消耗速率"), Q(e.baseAmount, e.material, t.resourceAmountDisplayMode, "signed", J(K(e.material), " ", Z(e.baseAmount, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			})), $(`facility-material-${e.material}-${n}-rate`, Y("材料消耗速率"), Q(e.amount, e.material, t.resourceAmountDisplayMode, "signed", J(K(e.material), " ", Z(e.amount, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			})));
		}), n.conversion) {
			let e = n.conversion;
			r.push($("production-conversion", Y("单位折算"), Y(`${G(e.amountPerUnit)} ${e.label}/${e.sourceUnit}`)), $("production-conversion-cycle", Y("基础周期"), Y(`${G(e.baseCycleHours)} 小时/${e.sourceUnit}`)), $("production-conversion-rate", Y("折算实际速率"), Q(ya(n, n.amountPerHour), n.product, t.resourceAmountDisplayMode, "number", X(ya(n, n.amountPerHour), "number", "/小时"), { unitSuffix: "/小时" })));
		}
		n.orderRule && r.push($("production-order-rule", Y("订单规则"), Y(n.orderRule)));
	}
	let i = e.capacity;
	i && r.push($("capacity-total", Y(i.label), J(Z(i.total, "number"), " ", i.unit, " （基础 ", Z(i.base, "number"), "，技能 ", Z(i.skill, "signed"), "）"))), n?.breachTime !== void 0 && r.push($("production-breach", Y("爆仓"), J(`${ka(n)} · `, Z(n.breachTime, "number"), " 小时")));
	let a = [];
	return i && i.segments.length > 1 && a.push({
		key: "capacity-segments",
		label: "动态容量时间段",
		rows: i.segments.map((e) => ({
			key: `capacity-segment-${e.startHours}-${e.endHours}`,
			label: J(Z(e.startHours, "number"), " 小时 - ", Z(e.endHours, "number"), " 小时"),
			value: J(Z(e.total, "number"), " ", i.unit, " （基础 ", Z(e.base, "number"), "，技能 ", Z(e.skill, "signed"), "）")
		}))
	}), n?.orders?.length && a.push({
		key: "production-orders",
		label: "订单摘要",
		rows: n.orders.map((e, n) => ({
			key: `order-${e.name}-${e.time}-${e.quantity}-${n}`,
			label: J(`${e.name} · `, Z(e.probability * 100, "number"), "%"),
			value: J(Z(e.quantity), " / ", Z(e.time, "number"), " 小时", ...e.material ? [" · ", ...fo(e.amount ?? 0, e.material, t.resourceAmountDisplayMode) ?? [
				K(e.material),
				" × ",
				Z(e.amount ?? 0)
			]] : [])
		}))
	}), mo("production-capacity", "产出与容量", r, a);
}
function Ho(e, t) {
	let n = e.tradeOrdersByLevel[t] ?? e.tradeOrdersByLevel[1] ?? [], r = 0, i = 0, a = 0;
	for (let e of n) r += e.probability * e.gold, i += e.probability * e.amount, a += e.probability * e.hours;
	if (!(a <= 0 || i <= 0)) return {
		lmdPerHour: r / a,
		goldPerHour: i / a
	};
}
function Uo(e, t) {
	let n = e.production;
	if (e.facility.type !== "trading" || n?.product !== "龙门币" || n.orderRule === void 0 || n.orderRule === "龙门商法") return [];
	let r = Ho(t, e.facility.level), i = Ho(t, 3);
	if (!r || r.lmdPerHour <= 0) return [];
	let a = [$("equivalent-current-trade-efficiency", Y("等效当前站贸易效率"), X(n.amountPerHour / r.lmdPerHour * 100, "number", "%"))];
	e.facility.level !== 3 && i !== void 0 && i.lmdPerHour > 0 && a.push($("equivalent-level-three-trade-efficiency", Y("等效3级站贸易效率"), X(n.amountPerHour / i.lmdPerHour * 100, "number", "%")));
	let o = t.manufactureRules.赤金;
	if (!o || o.hours <= 0) return a;
	let s = r.lmdPerHour / r.goldPerHour, c = o.amount / o.hours, l = n.amountPerHour / s + (n.materialPerHour?.赤金 ?? 0);
	return c > 0 && l > 1e-6 && a.push($("equivalent-manufacture-efficiency", Y("等效制造效率"), X(l / c * 100, "number", "%"))), a;
}
function Wo(e, t, n) {
	let r = [], i = e.facility;
	return i ? (i.inherited && r.push(mo("inherited", "继承说明", [$("inherited-note", Y("说明"), J("本队列为跳过队列，已继承 ", Qa(i, t.plans).replace(/^继承自 /, ""), " 的干员与练度；心情按当前队列重新计算。"))])), r.push(mo("efficiency-summary", "效率汇总", [
		$("facility-base-efficiency", Y("设施效率"), X(i.baseEfficiency, "number", "%")),
		$("facility-mood-efficiency", Y("干员心情效率"), X(i.moodEfficiency, "signed", "%")),
		$("facility-skill-efficiency", Y("干员技能效率"), X(i.operatorSkillEfficiency, "signed", "%")),
		$("facility-efficiency", Y("整体效率"), X(i.efficiency, "number", "%")),
		...Uo(i, n.ruleset ?? F)
	])), (i.capacity || i.production) && r.push(Vo(i, n)), i.details.length && r.push(Io(i.details)), e.droneAccelerations?.length && r.push(mo("drone-acceleration", "无人机加速", Oo(e.droneAccelerations, n.resourceAmountDisplayMode))), e.moods.length && r.push(Lo(e.moods, e.plan)), r) : (e.dormitoryRecoveries && r.push(Bo(e.dormitoryRecoveries, e.plan, n.showAutomaticRestOperators ?? !1)), e.moods.length && r.push(Lo(e.moods, e.plan)), r);
}
function Go(e, t, n) {
	let r = e.facility, i = _o(e, t), a = r && !r.details.length && !e.moods.length && !e.droneAccelerations?.length ? "当前设施没有可展开的技能明细" : void 0;
	return {
		key: `step-${e.planIndex}-${r?.facility.id ?? e.dormitory?.id ?? "control"}`,
		planIndex: e.planIndex,
		...r ? { facilityId: r.facility.id } : {},
		facilityLabel: r ? n.facilityLabel?.(r) ?? Ya(r, t.document.layout) : e.dormitoryRecoveries ? O.dormitory : e.dormitory ? `${O.dormitory} ${e.dormitory.index + 1}` : O.control,
		...e.dormitory ? { facilityId: e.dormitory.id } : {},
		...i ? { inheritedLabel: i } : {},
		...r ? { efficiency: r.efficiency } : {},
		sections: Wo(e, t, n),
		...a === void 0 ? {} : { emptyNote: a }
	};
}
function Ko(e, t) {
	return {
		plans: e.plans.map((e, t) => ({
			planIndex: t,
			name: e.name,
			durationHours: e.durationHours
		})),
		steps: ja(e).map((n) => Go(n, e, t))
	};
}
function qo(e) {
	return e.steps.map((t) => {
		let n = e.plans[t.planIndex];
		return {
			key: t.key,
			title: Y(`${n?.name ?? ""} · ${t.facilityLabel}`),
			...t.inheritedLabel === void 0 ? {} : { subtitle: J(" · ", t.inheritedLabel) },
			...t.efficiency === void 0 ? {} : { badge: X(t.efficiency, "number", "%") },
			sections: t.sections,
			...t.emptyNote === void 0 ? {} : { emptyNote: t.emptyNote }
		};
	});
}
function Jo(e) {
	let t = /* @__PURE__ */ new Map();
	for (let n of e.steps) {
		let e = n.facilityId ?? "control", r = t.get(e);
		r ? r.push(n) : t.set(e, [n]);
	}
	return [...t.entries()].map(([t, n]) => {
		let r = new Map(n.map((e) => [e.planIndex, e]));
		return {
			key: `facility-${t}`,
			label: n[0]?.facilityLabel ?? O.control,
			badge: Y(`${n.length} / ${e.plans.length} 个队列`),
			cards: e.plans.map((e) => {
				let n = r.get(e.planIndex);
				return n === void 0 ? {
					key: `empty-${t}-${e.planIndex}`,
					title: Y(e.name),
					subtitle: go(e.durationHours),
					sections: [],
					empty: "当前队列无此设施计算数据"
				} : {
					key: n.key,
					title: Y(e.name),
					subtitle: vo(n, e),
					...n.efficiency === void 0 ? {} : { badge: X(n.efficiency, "number", "%") },
					sections: n.sections,
					...n.emptyNote === void 0 ? {} : { emptyNote: n.emptyNote }
				};
			})
		};
	});
}
function Yo(e, t) {
	let n = ko(e, t.resourceAmountDisplayMode), r = Po(e, t), i = Fo(e, t);
	return {
		dailyOutput: xo(e, t),
		droneStrategy: So(t),
		droneScenarios: Co(e, t),
		calculationSteps: {
			label: "计算步骤",
			hint: "展开分区查看详细计算过程",
			...n === void 0 ? {} : { maaDrone: n },
			...r === void 0 ? {} : { dailyOutput: r },
			...i === void 0 ? {} : { basePoints: i },
			facilitySteps: Ko(e, t)
		}
	};
}
function Xo(e, t = lo) {
	let n = [];
	function r(e, r, i, a) {
		i !== void 0 && n.push({
			level: e,
			key: r,
			...a === void 0 ? {} : { label: a },
			text: q(i, t)
		});
	}
	function i(e, a) {
		for (let o of e) {
			n.push({
				level: a,
				key: o.key,
				...o.label === void 0 ? {} : { label: o.label },
				text: o.label ?? ""
			});
			for (let e of o.rows) r(a + 1, e.key, e.value, e.label === void 0 ? void 0 : q(e.label, t));
			for (let e of o.entries ?? []) {
				r(a + 1, e.key, e.title, e.value === void 0 ? void 0 : q(e.value, t));
				for (let t of e.cells ?? []) r(a + 2, `${e.key}-cell`, t);
				for (let n of e.rows) r(a + 2, n.key, n.value, n.label === void 0 ? void 0 : q(n.label, t));
			}
			i(o.sections ?? [], a + 1);
		}
	}
	function a(e, r) {
		for (let a of e) n.push({
			level: r,
			key: a.key,
			label: q(a.title, t),
			text: [
				q(a.title, t),
				a.subtitle === void 0 ? "" : q(a.subtitle, t),
				a.badge === void 0 ? "" : q(a.badge, t)
			].filter(Boolean).join(" ")
		}), i(a.sections, r + 1);
	}
	n.push({
		level: 0,
		key: e.dailyOutput.key,
		text: e.dailyOutput.label
	}), r(1, "cycle", e.dailyOutput.cycleHours);
	for (let t of e.dailyOutput.tiles) {
		r(1, t.key, t.main, t.product);
		for (let e of t.lines) r(2, `${t.key}-${e.key}`, e.value);
	}
	e.dailyOutput.totalTile && r(1, e.dailyOutput.totalTile.key, e.dailyOutput.totalTile.main, e.dailyOutput.totalTile.product), n.push({
		level: 0,
		key: "drone-strategy",
		text: e.droneStrategy.label
	});
	for (let i of e.droneScenarios) {
		n.push({
			level: 1,
			key: i.key,
			label: q(i.title, t),
			text: [
				q(i.title, t),
				q(i.meta, t),
				q(i.baseRate, t)
			].join(" ")
		});
		for (let e of i.views) {
			n.push({
				level: 2,
				key: `${i.key}-${e.key}`,
				text: e.label
			});
			for (let t of e.tiles) {
				r(3, t.key, t.main, t.product);
				for (let e of t.lines) r(4, `${t.key}-${e.key}`, e.value);
			}
		}
	}
	let o = e.calculationSteps;
	if (n.push({
		level: 0,
		key: "calculation-steps",
		text: o.label
	}), o.maaDrone && (n.push({
		level: 1,
		key: o.maaDrone.key,
		text: [o.maaDrone.label, o.maaDrone.hint === void 0 ? "" : q(o.maaDrone.hint, t)].filter(Boolean).join(" ")
	}), a(o.maaDrone.cards, 2)), o.dailyOutput && (n.push({
		level: 1,
		key: o.dailyOutput.key,
		text: o.dailyOutput.label
	}), a(o.dailyOutput.cards, 2)), o.basePoints) {
		n.push({
			level: 1,
			key: o.basePoints.key,
			text: o.basePoints.label
		});
		for (let e of o.basePoints.columns) {
			r(2, e.key, e.title), r(3, `${e.key}-duration`, e.subtitle);
			for (let n of e.points) {
				r(3, n.key, n.value, q(n.name, t));
				for (let e of n.sources) r(4, e.key, e.value, q(e.label, t));
			}
		}
	}
	for (let e of o.facilitySteps.plans) n.push({
		level: 1,
		key: `plan-${e.planIndex}`,
		text: `${e.name} ${e.durationHours} 小时`
	});
	for (let e of o.facilitySteps.steps) n.push({
		level: 1,
		key: e.key,
		text: [
			e.facilityLabel,
			e.inheritedLabel === void 0 ? "" : e.inheritedLabel,
			e.efficiency === void 0 ? "" : String(e.efficiency)
		].filter(Boolean).join(" ")
	}), i(e.sections, 2);
	return n;
}
//#endregion
export { Lt as BASE_POINT_TERM_KEYS, xn as BATTLE_RECORD_EXPERIENCE, Oe as BUILD_CHAIN_REQUIRED, Hi as DEFAULT_LMD_DRONE_STRATEGIES, Ne as DEFAULT_ROOM_PRODUCTS, F as DEFAULT_RULESET, Cn as DEFAULT_SANITY_SETTINGS, Vi as DRONE_ACCELERATABLE_PRODUCTS, bn as DRONE_ACCELERATION_MINUTES, to as EFFICIENCY_NOTICE_DISPLAY_OPTIONS, L as EPSILON, C as LAYOUT_INPUT_FIELDS, w as LAYOUT_INPUT_ROWS, gt as ORUNDUM_TRADE_ORDER, je as PRODUCT_LABELS, Sn as PURE_GOLD_POINTS, mn as RECYCLE_OUTPUT_PRODUCT, T as ROOM_KEYS, O as ROOM_LABELS, De as ROOM_LEVEL_LIMITS, k as ROOM_LIMITS, Te as ROOM_ORDER, Ae as ROOM_POWER_VALUES, j as ScheduleError, be as SchedulePeriodError, ht as TRADE_ORDER_LIMIT, On as addProductionFlow, un as aggregateDaily, pn as aggregateDailyOutputs, dn as aggregateDailyProductions, we as analyzeSchedulePeriods, Ua as baseAmountsWithoutMaaDrones, Bt as basePointTermOptions, qa as buildBasePointQueueDetails, Ma as buildCalculationStepGroups, ja as buildCalculationSteps, Va as buildDailyOutputCards, xo as buildDailyOutputDisplay, Ia as buildDailyOutputQueueDetails, La as buildDailySanityAmounts, Ka as buildDroneScenarioDisplays, Co as buildDroneScenarioViews, So as buildDroneStrategyDisplay, no as buildEfficiencyNotices, vt as buildFacilities, qo as buildFacilityStepCards, Jo as buildFacilityStepPanes, ro as buildImportedExtraRoomsNotice, Ja as buildMaaDroneQueueDetails, Yo as buildResultDisplay, eo as buildResultPresentation, na as calculateDroneAcceleration, Bi as calculateEfficiency, kn as calculateSanityResult, En as calculateSanityValues, it as canAddLayoutEntry, A as canonicalResourceKey, oe as catalogOperator, R as clampMood, u as cloneProgressionEntries, st as cloneSchedule, va as cluePreferenceText, Vt as compareBasePointDetails, Ht as compareBasePointSources, zt as compareBasePointTermOptions, Mt as completeInferredRooms, ya as convertedProductionAmount, Pe as createDefaultRoomAssignment, ie as createEfficiencyCatalog, ve as createSpecialOperatorAvatarLabelResolver, xt as dormitoryAtmosphere, At as dormitoryLevels, wa as efficiencyStatLabel, Ea as efficiencyStatUnit, Ta as efficiencyStatValue, wt as eliteEfficiency, S as entryHasNode, ee as entryUnlocksFacility, _n as expectedRecycleOutputPerDraw, bt as facilityBaseEfficiency, _t as facilityId, ka as facilityOverflowLabel, at as facilityPower, nt as findDuplicateOperators, nn as firstItemProgress, b as fixedProgressionNodes, Xo as flattenResultDisplay, Za as formatBasePointLabel, Xa as formatBasePointSource, lo as formatDisplayNumber, q as formatDisplayValue, rt as formatDuplicateOperatorWarnings, Oa as formatDurationHours, da as formatEfficiencyNumber, Ya as formatFacilityResultLabel, Qa as formatInheritedSourceLabel, G as formatNumber, ha as formatProduction, E as groupIncludesOperator, se as groupMembers, en as hasFlowGoldDisplayOperator, ce as hasGroupMember, _ as highestEliteLevel, It as importPowerSummary, jt as inferScheduleLayout, Re as isFixedLevelRoom, ge as isKnownSpecialOperator, ge as isSpecialOperator, de as isPercentageOperator, he as isTermOperator, I as manufactureRule, la as mapSpecialOperators, g as maximumProgressionForFacility, St as meetingAtmosphereBonus, yt as meetingBaseEfficiency, h as minimumProgressionForNodes, ba as moodRateDetailLabel, xa as moodRateFormula, Aa as moodSnapshotsForFacility, y as nodesForOperator, Pt as normalizeRoomCapacity, pa as operatorCalculationLines, ma as operatorCalculationRows, ze as parseLayoutText, Ki as parseLmdDroneStrategy, l as parseOperatorProgressionImport, aa as percentageMappingFor, ue as percentageOperatorValue, ua as planDurationHoursValue, _a as productionLabel, Da as productionMaterialsForDisplay, c as progressionEntryFromUnknown, d as progressionNodes, x as progressionNodesForFacility, Ct as rarityEfficiency, yn as recycleOutputItemSanity, vn as recycleOutputRates, Ft as resizeImportedRooms, v as resolveOperatorProgression, ut as resolveRoomAssignment, K as resourceLabel, $a as resultPresentationSourceFacility, z as roomAssignments, Le as roomLevelRange, Be as roomSlotCount, An as sanityItemDefinitions, xe as schedulePeriodForRange, D as schedulePeriodMinute, fa as signedNumber, _e as specialOperatorAvatarLabel, ye as specialOperatorTermMembers, Nt as splitRoomOperators, tn as stateOf, me as termKeysForSpecialOperator, Ve as validateLayout, Qe as validatePlans, ot as validateSchedule };
