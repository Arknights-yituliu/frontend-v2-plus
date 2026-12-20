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
	return e === "elite" ? `精英${t}` : `${t}级`;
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
	let i = typeof e.id == "string" ? e.id : r, a = typeof e.name == "string" ? e.name : "", o = Number(e.elite), s = Number(e.level), c = Number(e.rarity);
	if (!(!i || !a || !Number.isInteger(o) || o < 0 || o > 2 || !Number.isInteger(s) || s < 0 || s > 90 || typeof e.own != "boolean" || !Number.isInteger(c) || c < 1 || c > 6)) return {
		id: i,
		name: a,
		elite: n(o),
		level: Math.max(1, s),
		owned: e.own
	};
}
function l(e, t = {}) {
	if (!Array.isArray(e) || e.length === 0) throw Error("练度 JSON 必须是非空数组");
	let n = e.map((e) => c(e));
	if (n.some((e) => !e)) throw Error("练度 JSON 包含无效干员记录");
	let r = n;
	if (new Set(r.map((e) => e.id)).size !== r.length) throw Error("练度 JSON 包含重复干员 ID");
	let i = e, a = /* @__PURE__ */ new Map();
	return r.forEach((e, n) => {
		let r = i[n];
		if (!r) throw Error("练度 JSON 包含无效干员记录");
		let o = Number(r.rarity), s = Object.hasOwn(t, e.id) ? t[e.id] : void 0, c = typeof s == "string" ? s : e.id, l = {
			...e,
			id: c
		}, u = a.get(c);
		if (u) {
			if (u.entry.name !== l.name || u.entry.elite !== l.elite || u.entry.level !== l.level || u.entry.owned !== l.owned || u.rarity !== o) throw Error(`练度 JSON 中 ${l.name} 的多个形态数据冲突`);
			return;
		}
		a.set(c, {
			entry: l,
			rarity: o
		});
	}), [...a.values()].map(({ entry: e }) => e);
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
		label: `精英${t}`,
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
var C = [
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
];
//#endregion
//#region src/utils/efficiency/catalog.ts
function w(e) {
	return e ? e.split(/\r?\n/).slice(1).join("").split(/[、,，]/).map((e) => e.trim()).filter(Boolean) : [];
}
function T(e) {
	return Object.fromEntries(Object.entries(e).map(([e, t]) => [e, {
		...t,
		members: t.members?.length ? [...t.members] : w(t.definition)
	}]));
}
function te(e) {
	return e ? e.chains.flatMap((e) => e.stages.map((e) => e.name)) : [];
}
function ne(e, t) {
	let n = {};
	return e.forEach((e) => {
		n[e.name] = {
			id: e.id,
			name: e.name,
			maxEliteLevel: re(e.rarity ?? 0),
			rarity: e.rarity ?? 0,
			skillFile: e,
			skillNames: te(e)
		};
	}), {
		operators: n,
		terms: T(t)
	};
}
function re(e) {
	return e >= 4 ? 2 : +(e === 3);
}
function ie(e, t) {
	return e.operators[t];
}
function ae(e, t) {
	return t ? e.terms[t]?.members ?? [] : [];
}
function oe(e, t, n) {
	return ae(e, t).includes(n);
}
//#endregion
//#region src/utils/specialOperators.ts
var se = /^\d+(?:\.\d+)?%$/;
function ce(e) {
	if (se.test(e.trim())) return Number(e.trim().slice(0, -1));
}
function le(e) {
	return ce(e) !== void 0;
}
function ue(e, t) {
	return de(e, t.terms);
}
function de(e, t) {
	let n = e.trim();
	return Object.entries(t).filter(([e, t]) => e === n || t.name === n).map(([e]) => e);
}
function fe(e, t) {
	return ue(e, t).length > 0;
}
function pe(e, t) {
	return le(e) || fe(e, t);
}
function me(e, t = {}) {
	return le(e) || de(e, t).length > 0;
}
function he(e, t) {
	let n = e.trim();
	if (le(n)) return n;
	let r = de(n, t)[0], i = r ? t[r]?.name : void 0;
	if (i) return Array.from(i).slice(0, 2).join("");
}
function ge(e) {
	let t = /* @__PURE__ */ new Map();
	return function(n) {
		return t.has(n) || t.set(n, he(n, e)), t.get(n);
	};
}
function E(e, t, n) {
	return ae(e, t).includes(n) || t !== void 0 && ue(n, e).includes(t);
}
function _e(e, t) {
	let n = ue(e, t);
	return Array.from(new Set(n.flatMap((e) => ae(t, e))));
}
//#endregion
//#region src/utils/schedule.ts
var ve = class extends Error {
	constructor(e) {
		super(e.join("；")), this.name = "SchedulePeriodError";
	}
};
function D(e) {
	if (typeof e != "string" || !/^\d{2}:\d{2}$/.test(e)) return;
	let [t, n] = e.split(":"), r = Number(t), i = Number(n);
	return r <= 23 && i <= 59 ? r * 60 + i : void 0;
}
function ye(e, t) {
	let n = D(e), r = D(t);
	if (n !== void 0 && r !== void 0) return n <= r ? [[e, t]] : [[e, "23:59"], ["00:00", t]];
}
function be(e) {
	let t = Math.max(0, Math.min(1439, e));
	return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}
function xe(e, t, n) {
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
		let l = a === e.length - 1 && c === n && i !== c, u = (e, n, i = !1) => {
			let a = n + +!i;
			e < a && r.push({
				end: a,
				planIndex: t,
				start: e
			});
		};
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
function Se(e) {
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
		let o = e.plans[(r + 1) % e.plans.length], s = e.plans.length > 1 ? D(o?.period?.[0]?.[0]) : void 0, c = xe(n.period, r, s);
		if (c.error || c.start === void 0) {
			t.push(c.error ?? `队列 ${r + 1} 的 period 无效`);
			return;
		}
		e.plans.length === 1 && c.intervals.length === 1 && c.intervals[0]?.start === 0 && c.intervals[0]?.end === 1440 && t.push("单队列不能使用 00:00 到 23:59 表示全天"), a.push(c.start), i.push(...c.intervals);
	});
	let o = [...i].sort((e, t) => e.start - t.start || e.end - t.end), s = 0;
	o.forEach((e, r) => {
		if (e.start < s) {
			t.push(`队列 ${e.planIndex + 1} 的 period 与其他队列时间重叠`), s = Math.max(s, e.end);
			return;
		}
		r > 0 && e.start > s && n.push(`定时换班存在 ${be(s)} 到 ${be(e.start - 1)} 的时间空档`), s = e.end;
	});
	let c = o[0];
	return c && c.start > 0 && n.unshift(`定时换班存在 00:00 到 ${be(c.start - 1)} 的时间空档`), s < 1440 && n.push(`定时换班存在 ${be(s)} 到 23:59 的时间空档`), t.length === 0 && a.length === e.plans.length && r.forEach((t, n) => {
		let i = a[n], o = a[(n + 1) % a.length];
		i !== void 0 && o !== void 0 && (r[n] = a.length === 1 ? i === D(e.plans[0]?.period?.[0]?.[1]) ? 1 : 1440 : (o - i + 1440) % 1440);
	}), {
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
}, Ce = [...C], we = {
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
}, Te = {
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
}, Ee = {
	龙门币: "龙门币",
	合成玉: "合成玉",
	赤金: "赤金",
	中级作战记录: "中级作战记录",
	源石碎片: "源石碎片"
}, De = {
	LMD: "龙门币",
	Orundum: "合成玉",
	"Pure Gold": "赤金",
	"Battle Record": "中级作战记录",
	"Originium Shard": "源石碎片"
};
function k(e) {
	let t = e.trim();
	return De[t] ?? t;
}
var Oe = {
	trading: "龙门币",
	manufacture: "赤金"
};
function ke(e) {
	let t = Oe[e];
	return t ? { product: t } : {};
}
Object.entries(Ee).map(([e, t]) => ({
	value: e,
	label: t
})), new Set(C);
function Ae(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function je(e, t) {
	return e === "control" || e === "trading" || e === "manufacture" ? t : e === "power" || e === "hire" || e === "processing" ? 1 : e === "meeting" || e === "training" ? 2 : e === "recycle" ? t >= 2 ? 2 : 1 : 5;
}
function Me(e, t = {}) {
	return e.plans.flatMap((e, n) => {
		let r = /* @__PURE__ */ new Map();
		return C.forEach((n) => {
			let i = e.rooms[n];
			Array.isArray(i) && i.forEach((e, i) => {
				Ae(e) && Array.isArray(e.operators) && e.operators.forEach((e, a) => {
					if (typeof e != "string" || !e || me(e, t)) return;
					let o = r.get(e) ?? [];
					o.push(`${O[n]} ${i + 1} 槽位${a + 1}`), r.set(e, o);
				});
			});
		}), [...r.entries()].filter(([, e]) => e.length > 1).map(([e, t]) => ({
			planIndex: n,
			name: e,
			locations: t
		}));
	});
}
function Ne(e, t) {
	return Te[e][t - 1] ?? 0;
}
function Pe(e) {
	return JSON.parse(JSON.stringify(e));
}
function Fe(e, t, n) {
	let r = e.rooms[t];
	if (!Array.isArray(r)) return {};
	let i = r[n];
	if (!Ae(i)) return {};
	let a = i;
	if (typeof a.product != "string") return a;
	let o = k(a.product);
	return o === a.product ? a : {
		...a,
		product: o
	};
}
function Ie(e) {
	if (!e) return;
	let t = Object.fromEntries(Object.entries(e).map(([e, t]) => {
		let n = { ...t };
		return delete n.mood, [e, n];
	}));
	return Object.keys(t).length > 0 ? t : void 0;
}
function Le(e, t, n, r) {
	let i = e.plans[t], a = i ? Fe(i, n, r) : {};
	if (!a.skip || e.plans.length === 0) return {
		assignment: a,
		inherited: !1
	};
	for (let i = 1; i <= e.plans.length; i += 1) {
		let o = (t - i + e.plans.length) % e.plans.length, s = e.plans[o];
		if (!s) continue;
		let c = Fe(s, n, r);
		if (c.skip || !c.operators?.some(Boolean)) continue;
		let l = Ie(c.operatorStates);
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
var Re = [
	"control",
	"trading",
	"manufacture",
	"power",
	"meeting",
	"hire",
	"recycle"
], ze = {
	trading: 100,
	manufacture: 100,
	power: 100,
	meeting: 107,
	hire: 100
}, Be = {
	1: 107,
	2: 109,
	3: 111
}, Ve = {
	1: 24,
	2: 36,
	3: 54
}, He = {
	1: 6,
	2: 8,
	3: 10
}, Ue = {
	productAmount: 20,
	materialAmount: 2,
	hours: 2
}, A = {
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
	baseEfficiency: ze,
	meetingEfficiencyByLevel: Be,
	manufactureStorageByLevel: Ve,
	tradeOrderLimitByLevel: He,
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
	orundumTradeOrder: Ue,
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
function We(e, t) {
	return `${e}-${t + 1}`;
}
function Ge(e) {
	let t = /* @__PURE__ */ new Map();
	return e.map((e) => {
		let n = t.get(e.type) ?? 0;
		return t.set(e.type, n + 1), {
			id: We(e.type, n),
			type: e.type,
			level: e.level,
			index: n
		};
	});
}
function Ke(e) {
	return Be[e] ?? Be[1] ?? 107;
}
function qe(e, t, n = A) {
	return e === "meeting" ? n.meetingEfficiencyByLevel[t] ?? 107 : e === "recycle" ? (n.recycle?.phases[t - 1]?.recycleSpeed ?? 0) * 100 : n.baseEfficiency[e] ?? 0;
}
function j(e, t, n = A) {
	if (!e) return;
	let r = k(e);
	return r === "源石碎片" ? n.manufactureRules[`源石碎片:${t || "固源岩"}`] : n.manufactureRules[r];
}
function Je(e) {
	return e.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
}
function Ye(e) {
	return e >= 4e3 ? 15 : e >= 3e3 ? 10 : e >= 2e3 ? 5 : 0;
}
function Xe(e) {
	return e >= 6 ? 5 : e === 5 ? 4 : e === 4 ? 2 : 0;
}
function Ze(e) {
	return e >= 2 ? 16 : e >= 1 ? 8 : 0;
}
//#endregion
//#region src/utils/importLayout.ts
function Qe(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function $e(e, t, n) {
	return e.reduce((e, r) => {
		let i = r.rooms[t];
		if (!Array.isArray(i)) return e;
		let a = i[n];
		return Qe(a) && Array.isArray(a.operators) ? Math.max(e, a.operators.length) : e;
	}, 0);
}
function et(e, t) {
	return e.reduce((e, n) => {
		let r = n.rooms[t];
		return Array.isArray(r) ? Math.max(e, r.length) : e;
	}, 0);
}
function tt(e) {
	return e.reduce((e, t) => {
		let n = Te[t.type][t.level - 1] ?? 0;
		return n >= 0 ? e.provided += n : e.used += -n, e.net = e.provided - e.used, e;
	}, {
		provided: 0,
		used: 0,
		net: 0
	});
}
function nt(e, t, n) {
	t.slice(0, we[e]).forEach((t) => {
		n.push({
			type: e,
			level: t
		});
	});
}
function rt(e, t) {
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
function it(e) {
	let t = [], n = Object.fromEntries(C.map((t) => [t, et(e, t)]));
	n.control > 0 && nt("control", [5], t), ["trading", "manufacture"].forEach((r) => {
		nt(r, Array.from({ length: n[r] }, (t, n) => Math.max(1, Math.min(3, $e(e, r, n) || 3))), t);
	});
	let r = Math.min(we.power, Math.max(n.power, e.reduce((e, t) => {
		let n = t.rooms.power;
		return Array.isArray(n) ? Math.max(e, n.reduce((e, t) => e + (Qe(t) && Array.isArray(t.operators) ? t.operators.filter(Boolean).length : 0), 0)) : e;
	}, 0)));
	nt("power", Array.from({ length: r }, () => 3), t);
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
	], o = tt(t).net >= ((e) => i.reduce((t, n, r) => t - (Te[n][e[r] - 1] ?? 0), 0))(a) ? a : [
		1,
		3,
		1,
		3
	];
	i.forEach((e, n) => {
		nt(e, Array.from({ length: we[e] }, () => o[n]), t);
	}), nt("recycle", [3], t);
	let s = tt(t);
	return nt("dormitory", rt(we.dormitory, s.net), t), t;
}
function at(e, t) {
	return e.map((e) => {
		let n = { ...e.rooms };
		return C.forEach((e) => {
			let r = t.filter((t) => t.type === e).length;
			if (r === 0) return;
			let i = Array.isArray(n[e]) ? [...n[e]] : [];
			if (e === "power" && i.length === 1) {
				let t = i[0];
				if (Qe(t) && Array.isArray(t.operators) && t.operators.length > 1) {
					let r = t, i = r.operatorStates, a = { ...r };
					delete a.operators, delete a.operatorStates;
					let o = r.operators ?? [];
					n[e] = o.filter(Boolean).map((e) => ({
						...a,
						operators: [e],
						...i?.[e] ? { operatorStates: { [e]: i[e] } } : {}
					}));
					return;
				}
			}
			for (; i.length < r;) i.push(ke(e));
			n[e] = i;
		}), {
			...e,
			rooms: n
		};
	});
}
function ot(e, t) {
	return e.map((e) => {
		let n = { ...e.rooms };
		return Ce.forEach((e) => {
			let r = t.filter((t) => t.type === e);
			if (r.length === 0) {
				delete n[e];
				return;
			}
			let i = Array.isArray(n[e]) ? n[e] : [];
			n[e] = r.map((t, n) => {
				let r = Qe(i[n]) ? { ...i[n] } : ke(e), a = je(e, t.level);
				if (Array.isArray(r.operators) && (r.operators = r.operators.slice(0, a), r.operators.length === 0 && delete r.operators), r.operatorStates) {
					let e = new Set(r.operators ?? []);
					r.operatorStates = Object.fromEntries(Object.entries(r.operatorStates).filter(([t]) => e.has(t))), Object.keys(r.operatorStates).length === 0 && delete r.operatorStates;
				}
				return r;
			});
		}), {
			...e,
			rooms: n
		};
	});
}
function st(e) {
	return tt(e);
}
//#endregion
//#region src/utils/efficiency/basePoints.ts
var ct = [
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
function lt(e, t) {
	return e.localeCompare(t, "zh-CN") || e.localeCompare(t);
}
function ut(e, t) {
	return lt(e.name, t.name) || e.key.localeCompare(t.key);
}
function dt(e) {
	return ct.map((t) => ({
		key: t,
		name: e[t]?.name ?? t
	})).sort(ut);
}
function ft(e, t, n) {
	return t.value - e.value || ut({
		key: e.term,
		name: n[e.term]?.name ?? e.term
	}, {
		key: t.term,
		name: n[t.term]?.name ?? t.term
	});
}
function pt(e, t) {
	return t.value - e.value || (e.kind === t.kind ? 0 : e.kind === "gain" ? -1 : 1) || Ce.indexOf(e.facility) - Ce.indexOf(t.facility) || e.facilityIndex - t.facilityIndex || e.slotIndex - t.slotIndex;
}
//#endregion
//#region src/utils/efficiency/model.ts
var M = 1e-6, mt = "菲亚梅塔", ht = 630 + 300 / 7, gt = [
	"龙门币",
	"合成玉",
	"赤金",
	"中级作战记录",
	"源石碎片",
	"无人机",
	"信用",
	"公开招募标签刷新次数",
	"精英材料"
], N = /* @__PURE__ */ new Set([
	"tradeSpd",
	"manuProd",
	"recycleSpd",
	"clueSpeed",
	"hireSpd",
	"droneCharge",
	"abyssalBoost"
]), _t = /* @__PURE__ */ new Set([
	"tradeSpd",
	"manuProd",
	"recycleSpd",
	"droneCharge",
	"clueSpeed",
	"hireSpd"
]), vt = {
	trading: "tradeSpd",
	manufacture: "manuProd",
	recycle: "recycleSpd",
	power: "droneCharge",
	meeting: "clueSpeed",
	hire: "hireSpd"
}, yt = /* @__PURE__ */ new Set(["orderLimit", "storageCap"]), bt = /* @__PURE__ */ new Set(["basePointGain", "basePointConvert"]), xt = [
	"绮良",
	"鸿雪",
	"图耶"
], St = {
	operators: /* @__PURE__ */ new Set(),
	exceptSources: /* @__PURE__ */ new Set()
};
function P(e) {
	return Math.max(0, Math.min(24, Number.isFinite(e) ? e : 24));
}
function Ct(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function F(e, t, n) {
	return Le(e, t, n.type, n.index).assignment;
}
function wt(e) {
	return e.facilities.filter((e) => e.type === "trading").some((t) => (F(e.document, e.index, t).operators ?? []).some((e) => xt.includes(e)));
}
function Tt(e, t) {
	return e.operatorStates?.[t] ?? {};
}
function Et(e, t) {
	let n = e.firstItemProgress;
	if (typeof n == "number") return Math.max(0, Math.min(1, n));
	if (Ct(n)) {
		let e = n[t] ?? n[t.replace(/-\d+$/, "")];
		return typeof e == "number" ? Math.max(0, Math.min(1, e)) : 0;
	}
	return 0;
}
//#endregion
//#region src/utils/efficiency/aggregate.ts
function Dt(e) {
	return typeof e == "number" ? e : e === "unowned" ? 8 : 9;
}
function Ot(e) {
	return [...new Set(e)].sort((e, t) => Dt(e) - Dt(t));
}
function kt(e, t) {
	return (e[0]?.facilities ?? []).map((n) => {
		let r = e.map((e) => e.facilities.find((e) => e.facility.id === n.facility.id)?.production).filter((e) => !!e), i = Ot(e.flatMap((e) => e.facilities.find((e) => e.facility.id === n.facility.id)?.cluePreferences ?? []));
		if (r.length === 0 || t <= 1e-6) return n;
		let a = e.reduce((e, t) => {
			let r = t.facilities.find((e) => e.facility.id === n.facility.id)?.production;
			return r ? (e.base += r.baseAmountPerHour * t.durationHours, e.actual += r.amountPerHour * t.durationHours, e.effective += (r.effectiveAmountPerHour ?? r.amountPerHour) * t.durationHours, Object.entries(r.baseMaterialPerHour ?? r.materialPerHour ?? {}).forEach(([n, r]) => {
				e.baseMaterials[k(n)] = (e.baseMaterials[k(n)] ?? 0) + r * t.durationHours;
			}), Object.entries(r.materialPerHour ?? {}).forEach(([n, r]) => {
				e.materials[k(n)] = (e.materials[k(n)] ?? 0) + r * t.durationHours;
			}), Object.entries(r.effectiveMaterialPerHour ?? r.materialPerHour ?? {}).forEach(([n, r]) => {
				e.effectiveMaterials[k(n)] = (e.effectiveMaterials[k(n)] ?? 0) + r * t.durationHours;
			}), e) : e;
		}, {
			base: 0,
			actual: 0,
			effective: 0,
			baseMaterials: {},
			materials: {},
			effectiveMaterials: {}
		}), o = a.actual / t, s = a.effective / t, c = Object.fromEntries(Object.entries(a.baseMaterials).map(([e, n]) => [e, n / t])), l = Object.fromEntries(Object.entries(a.materials).map(([e, n]) => [e, n / t])), u = Object.fromEntries(Object.entries(a.effectiveMaterials).map(([e, n]) => [e, n / t]));
		return {
			...n,
			...i.length > 0 ? { cluePreferences: i } : {},
			production: {
				...n.production,
				product: k(r[0]?.product ?? n.production?.product ?? ""),
				...i.length > 0 ? { cluePreferences: i } : {},
				baseAmountPerHour: a.base / t,
				baseAmountPerDay: a.base / t * 24,
				...Object.keys(c).length > 0 ? { baseMaterialPerHour: c } : {},
				amountPerHour: o,
				amountPerDay: o * 24,
				...Object.keys(l).length > 0 ? { materialPerHour: l } : {},
				...Math.abs(s - o) > 1e-6 ? {
					effectiveAmountPerHour: s,
					effectiveAmountPerDay: s * 24,
					...Object.keys(u).length > 0 ? { effectiveMaterialPerHour: u } : {}
				} : {}
			}
		};
	});
}
function At(e, t) {
	if (t <= 1e-6) return [];
	let n = /* @__PURE__ */ new Map();
	return e.forEach((e) => {
		e.facilities.forEach((t) => {
			let r = t.production;
			if (!r) return;
			let i = k(r.product), a = r.effectiveAmountPerHour ?? r.amountPerHour, o = n.get(i) ?? {
				basePerCycle: 0,
				actualPerCycle: 0,
				effectivePerCycle: 0,
				conversion: r.conversion,
				cluePreferences: [],
				baseMaterialsPerCycle: {},
				materialsPerCycle: {},
				effectiveMaterialsPerCycle: {}
			};
			!o.conversion && r.conversion && (o.conversion = r.conversion), o.cluePreferences = Ot([...o.cluePreferences, ...r.cluePreferences ?? []]), o.basePerCycle += r.baseAmountPerHour * e.durationHours, o.actualPerCycle += r.amountPerHour * e.durationHours, o.effectivePerCycle += a * e.durationHours, Object.entries(r.baseMaterialPerHour ?? r.materialPerHour ?? {}).forEach(([t, n]) => {
				let r = k(t);
				o.baseMaterialsPerCycle[r] = (o.baseMaterialsPerCycle[r] ?? 0) + n * e.durationHours;
			}), Object.entries(r.materialPerHour ?? {}).forEach(([t, n]) => {
				let r = k(t);
				o.materialsPerCycle[r] = (o.materialsPerCycle[r] ?? 0) + n * e.durationHours;
			}), Object.entries(r.effectiveMaterialPerHour ?? r.materialPerHour ?? {}).forEach(([t, n]) => {
				let r = k(t);
				o.effectiveMaterialsPerCycle[r] = (o.effectiveMaterialsPerCycle[r] ?? 0) + n * e.durationHours;
			}), n.set(i, o);
		});
	}), Array.from(n, ([e, n]) => {
		let r = n.basePerCycle / t, i = n.actualPerCycle / t, a = n.effectivePerCycle / t, o = Object.fromEntries(Object.entries(n.materialsPerCycle).map(([e, n]) => [e, n / t])), s = Object.fromEntries(Object.entries(n.baseMaterialsPerCycle).map(([e, n]) => [e, n / t])), c = Object.fromEntries(Object.entries(n.effectiveMaterialsPerCycle).map(([e, n]) => [e, n / t]));
		return {
			product: e,
			...n.cluePreferences.length > 0 ? { cluePreferences: n.cluePreferences } : {},
			...n.conversion ? { conversion: n.conversion } : {},
			baseAmountPerHour: r,
			baseAmountPerDay: r * 24,
			...Object.keys(s).length > 0 ? { baseMaterialPerHour: s } : {},
			amountPerHour: i,
			amountPerDay: i * 24,
			...Math.abs(a - i) > 1e-6 ? {
				effectiveAmountPerHour: a,
				effectiveAmountPerDay: a * 24
			} : {},
			...Object.keys(o).length > 0 ? { materialPerHour: o } : {},
			...Math.abs(a - i) > 1e-6 && Object.keys(c).length > 0 ? { effectiveMaterialPerHour: c } : {}
		};
	});
}
function jt(e) {
	return e.effectiveAmountPerDay ?? e.amountPerDay;
}
function Mt(e, t, n = A) {
	let r = /* @__PURE__ */ new Map(), i = /* @__PURE__ */ new Map();
	t.forEach((e) => {
		let t = k(e.product);
		t !== "线索" && r.set(t, jt(e));
		let n = e.effectiveMaterialPerHour ?? e.materialPerHour ?? {};
		Object.entries(n).forEach(([e, t]) => {
			let n = k(e);
			i.set(n, (i.get(n) ?? 0) + t * 24);
		});
	});
	let a = e.layout.filter((e) => e.type === "dormitory").reduce((e, t) => e + Math.floor(10 + t.level * 1e3 / 125), 0), o = t.find((e) => k(e.product) === "线索");
	r.set("信用", ht + a + (o ? jt(o) * n.creditPerClue : 0));
	let s = gt.flatMap((e) => {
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
	})).filter((e) => e.consumed < -1e-6 && Math.abs(e.amountPerDay) > 1e-6).sort((e, t) => (gt.indexOf(e.product) < 0 ? gt.length : gt.indexOf(e.product)) - (gt.indexOf(t.product) < 0 ? gt.length : gt.indexOf(t.product)) || e.product.localeCompare(t.product)).map(({ product: e, kind: t, amountPerDay: n }) => ({
		product: e,
		kind: t,
		amountPerDay: n
	}));
	return [...s, ...c];
}
//#endregion
//#region src/utils/efficiency/recycling.ts
var Nt = "精英材料";
function Pt(e, t) {
	for (; t > 0;) {
		let n = e % t;
		e = t, t = n;
	}
	return e;
}
function Ft(e, t) {
	let n = /* @__PURE__ */ new Map(), r = 0;
	for (let { extraPoolValueChange: t, weight: i } of e.normalItems) t <= 0 || i <= 0 || (n.set(t, (n.get(t) ?? 0) + i), r += i);
	if (r === 0 || e.extraPoolRequirement <= 0) return 0;
	let i = [...n.keys()].reduce(Pt), a = Math.ceil(e.extraPoolRequirement / i), o = Array.from(n, ([e, t]) => ({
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
function It(e) {
	let t = e?.outputPool;
	if (!t) return [];
	let n = t.normalItems.reduce((e, t) => e + t.weight, 0), r = t.extraItems.reduce((e, t) => e + t.weight, 0);
	if (n <= 0 || r <= 0) return [];
	let i = Ft(t, n), a = 1 - i, o = /* @__PURE__ */ new Map();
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
function Lt(e, t) {
	return It(e).map((e) => ({
		itemId: e.itemId,
		name: e.name,
		amountPerHour: e.amount * t
	}));
}
function Rt(e, t) {
	let n = It(e), r = n.reduce((e, t) => e + t.amount, 0);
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
var zt = 3, Bt = 1e3, Vt = 500, Ht = {
	lmd: .0036,
	goldExperienceRatio: 1.2,
	orundum: .75,
	credit: 5.3271 / 129,
	recruitRefresh: 19.0787820209763
}, Ut = [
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
		amountFactor: Bt,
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
function Wt(e) {
	return e * 60 / 3;
}
function Gt(e) {
	let t = e.goldExperienceRatio > 0 ? e.lmd / e.goldExperienceRatio : 0, n = t * Bt, r = j("中级作战记录", void 0)?.hours ?? 0, i = j("赤金", void 0)?.hours ?? 0, a = Wt(r), o = a > 0 ? n / a : 0, s = o * Wt(i), c = (Ue.productAmount * e.orundum - Wt(Ue.hours) * o) / Ue.materialAmount;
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
function Kt(e, t, n) {
	if (n === 0) return;
	let r = k(t);
	e[r] = (e[r] ?? 0) + n;
}
function qt(e, t, n) {
	let r = t.effectiveAmountPerHour ?? t.amountPerHour;
	t.product === "线索" ? Kt(e, "信用", r * n * (t.conversion?.amountPerUnit ?? 0)) : Kt(e, t.product, r * n);
	let i = t.effectiveMaterialPerHour ?? t.materialPerHour ?? {};
	Object.entries(i).forEach(([t, r]) => {
		Kt(e, t, r * n);
	});
}
function Jt(e, t) {
	let n = [], r = 0, i = t.materials ?? {};
	return {
		items: [...Ut.filter((e) => !Object.hasOwn(i, e.resource)), ...Object.entries(i).map(([e, t]) => ({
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
			let c = o * s;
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
function Yt() {
	return Ut;
}
//#endregion
//#region src/utils/efficiency/calculate.ts
function Xt(e) {
	return e.ruleset ?? A;
}
function Zt(e) {
	return e.effect.stat === "facBase" || Cr(e);
}
function Qt(e, t, n, r, i, a, o) {
	let s = ie(n, t);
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
function $t(e, t) {
	let n = Number(e.unlock?.value ?? 0);
	return e.unlock?.type === "level" ? (t.level ?? 30) >= n : (t.elite ?? 0) >= n;
}
function en(e, t, n, r) {
	let i = t ? t.chains.filter((e) => e.room === n).flatMap((e) => {
		let t = e.stages.filter((e) => $t(e, r)).at(-1);
		return t ? t.effects.map((e) => ({
			skill: t.name,
			effect: e
		})) : [];
	}) : [], a = ce(e), o = vt[n];
	return a !== void 0 && o !== void 0 ? [...i, {
		skill: `${e}效率`,
		effect: {
			target: n,
			stat: o,
			value: a
		}
	}] : i;
}
function tn(e, t, n, r = !1, i = !1) {
	let a = Ge(e.layout), o = t.ruleset ?? A, s = Se(e);
	return e.plans.map((c, l) => {
		let u = Math.max(0, Number(s.durations[l] ?? c.duration ?? o.defaultDurationMinutes) / 60), d = [], f = [], p = [];
		return a.forEach((a) => {
			let o = F(e, l, a), s = (e, s, c) => {
				if (!e) return;
				let u = ie(t, e);
				!u && !pe(e, t) && p.push(`队列 ${l + 1}：找不到干员“${e}”的技能数据`);
				let m = Tt(o, e), h = pe(e, t), g = Qt(n, e, t, a, m, r, i), _ = {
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
					selected: en(e, u?.skillFile, a.type, _).filter(({ effect: e }) => !c || e.stat === "tradeOrder" && e.order?.type !== "tailor"),
					explicitMood: !c && !h && Object.prototype.hasOwnProperty.call(m, "mood"),
					moodStart: c || h ? 24 : P(m.mood ?? 24),
					moodEnd: c || h ? 24 : P(m.mood ?? 24),
					costRate: 0,
					moodRateDetails: [],
					working: !0,
					workHoursBefore: 0,
					fiammettaForced: !1
				};
				(c ? f : d).push(v);
			};
			(o.operators ?? []).forEach((e, t) => s(e, t, !1));
			let c = e.settings?.runOrderEnabled === !0, u = k(o.product ?? "龙门币") === "龙门币";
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
function I(e) {
	return Re.includes(e.facility.type);
}
function nn(e, t) {
	return e.facility.type !== "dormitory" && !pe(e.name, t);
}
function rn(e) {
	return e.placements.find((e) => e.name === "菲亚梅塔" && e.facility.type === "dormitory");
}
function an(e, t, n) {
	let r = {}, i = Tt(r, mt), a = Qt(e.settings.progressionProfile, mt, e.catalog, t, i, e.settings.treatSkillsAsUnlocked ?? !1, e.settings.dormitoryDefaultIncludesMoodRecovery ?? !1), o = {
		...i,
		elite: a.elite,
		level: a.level
	}, s = ie(e.catalog, mt);
	return {
		name: mt,
		facility: t,
		assignment: r,
		index: n,
		state: o,
		profile: s,
		skillFile: s?.skillFile,
		selected: en(mt, s?.skillFile, "dormitory", o),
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
function on(e, t, n) {
	let r = (t, n) => !e.placements.some((e) => e.facility.id === t.id && e.index === n), i = e.facilities.find((e) => e.id === n?.facilityId);
	if (t === "queue" && i?.type === "dormitory" && n && r(i, n.slotIndex)) return {
		facility: i,
		slotIndex: n.slotIndex
	};
	let a = e.facilities.filter((e) => e.type === "dormitory").sort((e, n) => t === "direct" ? e.level - n.level || e.index - n.index : n.level - e.level || e.index - n.index);
	for (let e of a) {
		let t = Array.from({ length: je("dormitory", e.level) }, (e, t) => t).find((t) => r(e, t));
		if (t !== void 0) return {
			facility: e,
			slotIndex: t
		};
	}
}
function sn(e) {
	let t = $n(e[0]?.settings ?? {}), n = e.findIndex((e, t) => er(e, t));
	if (n < 0) return;
	let r, i = t === "queue" ? n : 0;
	e.forEach((n, a) => {
		let o = e[(i + a) % e.length];
		if (!o) return;
		let s = rn(o);
		if (s) {
			r = {
				facilityId: s.facility.id,
				slotIndex: s.index
			};
			return;
		}
		let c = on(o, t, t === "queue" ? r : void 0);
		c && (o.placements.push(an(o, c.facility, c.slotIndex)), r = {
			facilityId: c.facility.id,
			slotIndex: c.slotIndex
		});
	});
}
function L(e) {
	return e.working && (!I(e) || e.moodStart > 1e-6);
}
function R(e, t) {
	return e.placements.filter((e) => e.facility.id === t.id);
}
function cn(e, t) {
	return e.placements.filter((e) => e.facility.type === t);
}
function z(e, t = !1) {
	return !t || e.moodStart > 1e-6;
}
function ln(e, t, n) {
	if (bt.has(e.stat) || e.stat === "facilityCount" || e.stat === "skillTagConvert") return [void 0];
	if (e.target === "training" || e.target === "processing") return [];
	if (e.target === "any") return e.facilities?.length ? n.filter((t) => e.facilities?.includes(t.type)) : n.filter((e) => Re.includes(e.type) || e.type === "dormitory");
	let r = e.target, i = n.filter((e) => e.type === r);
	return i.length === 0 ? [] : t.facility.type === r ? [t.facility] : i;
}
function un(e, t, n = "ge") {
	return n === "gt" ? e > t : n === "le" ? e <= t : n === "lt" ? e < t : e >= t;
}
function dn(e, t) {
	return typeof t == "number" ? t : t ? e.basePoints[t] ?? 0 : 0;
}
function fn(e, t, n, r, i) {
	return i.terms[n]?.members?.includes(t) ? !0 : r.active.some((r) => r.effect.stat === "skillTagConvert" && r.effect.tagTo === n && r.owner.facility.id === e.facility.id && r.effect.tagFrom?.some((e) => i.terms[e]?.members?.includes(t)) === !0);
}
function pn(e, t, n) {
	return t === "same" ? R(e, n.facility) : t ? cn(e, t) : [];
}
function mn(e, t, n, r, i) {
	if (!e) return !0;
	let a;
	switch (e.type) {
		case "opAtFacility":
			a = pn(r, e.facility, t).some((t) => t.name === String(e.op ?? "") && z(t, e.moodCheck));
			break;
		case "opInBase":
			a = r.placements.some((t) => t.name === String(e.op ?? "") && (!e.facilities?.length || e.facilities.includes(t.facility.type)) && z(t, e.moodCheck));
			break;
		case "opInFacilityAndTarget":
			a = r.placements.some((t) => t.name === String(e.op ?? "") && t.facility.type === e.facility && t.facility.id === n?.id && z(t, e.moodCheck));
			break;
		case "opGroupInFacility":
		case "opGroupNotInFacility": {
			let n = pn(r, e.facility, t).filter((t) => z(t, e.moodCheck)).filter((n) => !e.other || n.name !== t.name).some((t) => E(i, e.group, t.name));
			a = e.type === "opGroupNotInFacility" ? !n : n;
			break;
		}
		case "opGroupCountInFacility":
			a = pn(r, e.facility, t).filter((t) => z(t, e.moodCheck)).filter((t) => E(i, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length >= Number(e.min ?? 1);
			break;
		case "opGroupCountInBase":
			a = r.placements.filter((t) => !e.exclude?.includes(t.facility.type)).filter((t) => z(t, e.moodCheck)).filter((t) => E(i, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length >= Number(e.min ?? 1);
			break;
		case "onlySelf": {
			let e = r.placements.filter((e) => e.facility.id === t.facility.id && L(e));
			a = e.length === 1 && e[0]?.name === t.name;
			break;
		}
		case "clueExchanging":
			a = r.plan.rooms.meeting !== void 0 && r.settings.clueExchanging !== !1;
			break;
		case "moodCmp":
			a = un(t.moodStart, Number(e.value ?? 0), e.op);
			break;
		case "moodDrop":
			a = un(Sn(t, r.durationHours), Number(e.value ?? 0), e.op ?? "gt");
			break;
		case "termCmp":
			a = un(dn(r, e.a), dn(r, e.b), e.op);
			break;
		case "statCmp": {
			let i = `${n?.id ?? t.facility.id}:${e.stat ?? ""}`, o = n?.type === "hire" ? qe(n.type, n.level, r.ruleset) : 0;
			a = un(r.statValues.get(i) ?? 0, Number(e.value ?? 0) + o, e.op);
			break;
		}
		case "workHours":
			a = t.workHoursBefore + r.durationHours >= Number(e.value ?? 0);
			break;
		default: a = !1;
	}
	return e.negate ? !a : a;
}
function hn(e, t) {
	return e.facilities.filter((e) => e.type === t).length + e.active.filter((e) => e.effect.stat === "facilityCount" && e.effect.target === t).reduce((e, t) => e + Number(t.effect.value ?? 0), 0);
}
function gn(e, t) {
	return Math.max(0, e.settings.tradeOrderCount?.[t.id] ?? 0);
}
function _n(e, t) {
	return t ? e.basePoints[t] ?? 0 : 0;
}
function vn(e, t) {
	return e.selected.some((e) => e.skill === t && (e.effect.per?.source === "moodDrop" || e.effect.condition?.type === "moodDrop"));
}
function B(e) {
	return vn(e.owner, e.skill);
}
function yn(e, t) {
	return e.moodStart <= 1e-6 ? 0 : e.costRate > 1e-6 ? Math.min(t, e.moodStart / e.costRate) : t;
}
function bn(e, t) {
	return P(e.moodStart - e.costRate * t);
}
function xn(e, t) {
	return 24 - bn(e, t);
}
function Sn(e, t) {
	if (t <= 1e-6) return 0;
	let n = yn(e, t);
	return n <= 1e-6 ? 0 : (xn(e, 0) + xn(e, n)) / 2 * (n / t);
}
function V(e) {
	return Number(e.value ?? 0) + Number(e.baseValue ?? 0);
}
function Cn(e, t, n, r, i, a, o) {
	let s = r === "any" || !n ? t.facility : n, c = (e) => e === "same" || !e ? R(i, s) : cn(i, e), l = 0;
	switch (e.source) {
		case "basePoint":
			l = _n(i, e.term);
			break;
		case "facilityCount":
			l = hn(i, e.facility ?? "power");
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
			l = i.settings.dormFullTreat === !1 ? R(i, e).length : je("dormitory", e.level);
			break;
		}
		case "dormOccupants":
			l = i.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + (i.settings.dormFullTreat === !1 ? R(i, t).length : je("dormitory", t.level)), 0);
			break;
		case "dormOccupantsOwn":
			l = t.facility.type === "dormitory" ? R(i, t.facility).filter((e) => e.name !== t.name).length : 0;
			break;
		case "dormNotFull":
			l = t.facility.type === "dormitory" ? R(i, t.facility).filter((e) => e.moodStart < 24 - M).length : 0;
			break;
		case "recruitSlots":
			l = i.facilities.filter((e) => e.type === "hire").reduce((e, t) => e + Math.max(0, t.level - 1), 0);
			break;
		case "opCount":
			l = c(e.facility).filter((t) => z(t, e.moodCheck)).filter((n) => !e.other || n.name !== t.name).length;
			break;
		case "opGroupInBase":
			l = i.placements.filter((t) => !e.exclude?.includes(t.facility.type)).filter((t) => z(t, e.moodCheck)).filter((t) => E(a, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).length;
			break;
		case "opGroupInFacility":
			l = c(e.facility).filter((t) => z(t, e.moodCheck)).filter((t) => E(a, e.group, t.name)).filter((n) => !e.other || n.name !== t.name).filter((t) => !e.fullMood || t.moodStart >= 24 - 1e-6).length;
			break;
		case "baseFacilityWithGroup":
			l = i.facilities.filter((t) => R(i, t).some((t) => E(a, e.group, t.name) && z(t, e.moodCheck))).length;
			break;
		case "skillOwners": {
			let t = a.terms[e.term ?? ""]?.members ?? [];
			l = cn(i, "control").filter((t) => z(t, e.moodCheck)).filter((e) => e.selected.some((e) => t.includes(e.skill))).length;
			break;
		}
		case "skillTagCount":
			l = c(e.facility).filter((t) => z(t, e.moodCheck)).reduce((t, n) => t + n.selected.filter(({ skill: t }) => fn(n, t, e.tag ?? "", i, a)).length, 0);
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
			l = Sn(t, i.durationHours);
			break;
		case "orderCount":
			l = n ? gn(i, n) : 0;
			break;
		case "orderLimitNet":
			l = o.capBoosts.orderLimit ? Object.values(o.capBoosts.orderLimit).reduce((e, t) => e + t, 0) : 0;
			break;
		case "droneLimit":
			l = Xt(a).droneLimit;
			break;
		case "manuRecipes":
			l = new Set(i.facilities.filter((e) => e.type === "manufacture").map((e) => {
				let t = F(i.document, i.index, e);
				return j(t.product, t.sourceMaterial, Xt(a))?.recipe;
			}).filter((e) => !!e)).size;
			break;
		case "abyssalBoost": {
			let t = c("same").filter((t) => E(a, e.group, t.name) && z(t, e.moodCheck)).length, n = i.placements.filter((e) => e.facility.type === "manufacture").filter((t) => E(a, e.group, t.name) && z(t, e.moodCheck)).length, r = t * n * Number(e.value ?? 0);
			return {
				value: e.capUnit === "value" ? Math.min(r, Number(e.cap ?? Infinity)) : r,
				count: t,
				times: t * n
			};
		}
		default: l = 0;
	}
	let u = Math.max(M, Number(e.per) || 1), d = e.floor ?? e.source !== "facCap" ? e.source === "stat" && e.statScope === "targetFacility" ? Math.floor(l / u) : Math.max(0, Math.floor(l / u)) : l / u, f = d * (Number(e.value) || 0);
	return {
		value: e.capUnit === "value" ? Math.min(f, Number(e.cap ?? Infinity)) : e.cap === void 0 ? f : Math.min(d, e.cap) * (Number(e.value) || 0),
		count: l,
		times: d
	};
}
function wn(e, t, n) {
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
function Tn(e, t) {
	let n = Math.max(M, Number(e.per) || 1), r = e.floor ?? !0 ? Math.max(0, Math.floor(t / n)) : Math.max(0, t / n), i = r * (Number(e.value) || 0);
	return e.capUnit === "value" ? Math.min(i, Number(e.cap ?? Infinity)) : e.cap === void 0 ? i : Math.min(r, e.cap) * (Number(e.value) || 0);
}
function En(e, t) {
	let n = un(t, Number(e.value ?? 0), e.op ?? "gt");
	return e.negate ? !n : n;
}
function Dn(e, t, n, r, i, a) {
	let { effect: o, owner: s } = e, c = An(i, a), l = yn(s, n.durationHours);
	if (a > l + 1e-6 || a >= l - 1e-6 && bn(s, a) <= 1e-6) return 0;
	let u;
	if (u = o.per?.source === "moodDrop" ? V(o) + Tn(o.per, xn(s, a)) : o.curve ? Math.min(o.curve.startValue + (s.workHoursBefore + a - o.curve.startHours) * o.curve.step, o.curve.cap) : o.per ? V(o) + Cn(o.per, s, t, o.target, n, r, c).value : V(o), o.condition?.type === "moodDrop" && !En(o.condition, xn(s, a))) return 0;
	if (o.condition?.type === "workHours") {
		let e = Number(o.condition.value ?? 0);
		if (s.workHoursBefore + a < e) return 0;
	}
	return u;
}
function On(e, t) {
	let { effect: n, owner: r } = e, i = yn(r, t), a = [0, i], o = r.costRate;
	if (Math.abs(o) > 1e-6) {
		let e = xn(r, 0), t = (t) => {
			let n = (t - e) / o;
			n > 1e-6 && n < i - 1e-6 && a.push(n);
		};
		if (n.per?.source === "moodDrop") {
			let e = Math.max(M, Number(n.per.per) || 1);
			for (let n = 0; n <= 24 + M; n += e) t(n);
		}
		n.condition?.type === "moodDrop" && t(Number(n.condition.value ?? 0));
	}
	if (n.condition?.type === "workHours") {
		let e = Number(n.condition.value ?? 0) - r.workHoursBefore;
		e > 1e-6 && e < i - 1e-6 && a.push(e);
	}
	return Array.from(new Set(a.map((e) => Math.max(0, e)))).sort((e, t) => e - t);
}
function kn(e, t, n, r, i) {
	let a = n.durationHours;
	if (a <= 1e-6) return 0;
	let o = Array.from(/* @__PURE__ */ new Set([...On(e, a), ...(i.capacitySegments ?? []).flatMap(({ startHours: e, endHours: t }) => [e, t])])).sort((e, t) => e - t), s = 0;
	for (let a = 1; a < o.length; a += 1) {
		let c = o[a - 1] ?? 0, l = o[a] ?? c;
		l <= c + 1e-6 || (s += Dn(e, t, n, r, i, (c + l) / 2) * (l - c));
	}
	return s / a;
}
function An(e, t) {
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
function jn(e, t, n, r, i) {
	let a = e.effect.per, o = i.bonusSegments;
	if (a?.source !== "stat") return {
		value: 0,
		steps: []
	};
	if (!o) return {
		value: V(e.effect) + Cn(a, e.owner, t, e.effect.target, n, r, i).value,
		steps: []
	};
	let s = o.flatMap((o) => {
		if (o.endHours <= o.startHours + 1e-6) return [];
		let s = (o.startHours + o.endHours) / 2, c = An(i, s), l = B(e) ? Dn(e, t, n, r, c, s) : e.effect.condition?.type === "workHours" && e.owner.workHoursBefore + s < Number(e.effect.condition.value ?? 0) ? 0 : V(e.effect) + Cn(a, e.owner, t, e.effect.target, n, r, c).value;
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
function Mn(e, t, n, r, i) {
	if (e.effect.per?.source !== "stat" || !i.bonusSegments) return;
	let { steps: a } = jn(e, t, n, r, i), o = [];
	if (a.forEach((e) => {
		let t = o[o.length - 1];
		t && Math.abs(t.value - e.value) <= 1e-6 ? t.endHours = e.endHours : o.push({ ...e });
	}), !(o.length < 2)) return {
		type: "stat",
		durationHours: n.durationHours,
		steps: o
	};
}
function Nn(e, t, n, r, i) {
	let a = n.durationHours, o = i.capacitySegments;
	return a <= 1e-6 || !o || o.length === 0 ? 0 : o.reduce((a, o) => {
		let s = Math.max(0, o.endHours - o.startHours);
		if (s <= 1e-6) return a;
		let c = An(i, (o.startHours + o.endHours) / 2), l = Cn(e.effect.per, e.owner, t, e.effect.target, n, r, c);
		return a + (V(e.effect) + l.value) * s;
	}, 0) / a;
}
function Pn(e, t) {
	if (e.effect.condition?.type !== "workHours") return;
	let n = Number(e.effect.condition.value ?? 0);
	return {
		threshold: n,
		activeHours: Math.max(0, Math.min(t.durationHours, e.owner.workHoursBefore + t.durationHours - n))
	};
}
function H(e, t, n, r, i) {
	if (e.effect.per?.source === "stat" && i.bonusSegments) return jn(e, t, n, r, i).value;
	if (B(e)) return kn(e, t, n, r, i);
	if ((e.effect.per?.source === "facCap" || e.effect.per?.source === "capTier") && (i.capacitySegments?.length ?? 0) > 1) return Nn(e, t, n, r, i);
	let { effect: a, owner: o } = e, s;
	s = a.curve ? wn(a.curve, n.durationHours, o.workHoursBefore).value : a.per ? V(a) + Cn(a.per, o, t, a.target, n, r, i).value : V(a);
	let c = Pn(e, n);
	return c && (s *= n.durationHours > 1e-6 ? c.activeHours / n.durationHours : 0), s;
}
function Fn(e, t, n, r, i, a) {
	if (B(e)) return Dn(e, t, n, r, i, a);
	if (e.effect.condition?.type === "workHours" && e.owner.workHoursBefore + a < Number(e.effect.condition.value ?? 0)) return 0;
	let o = An(i, a);
	if (e.effect.curve) {
		let t = Math.max(1, Math.ceil(a));
		return Math.min(e.effect.curve.startValue + (e.owner.workHoursBefore + t - e.effect.curve.startHours) * e.effect.curve.step, e.effect.curve.cap);
	}
	return e.effect.per ? V(e.effect) + Cn(e.effect.per, e.owner, t, e.effect.target, n, r, o).value : V(e.effect);
}
function In(e, t) {
	let { effect: n, owner: r } = e, i = Pn(e, t);
	if (n.curve) {
		let e = wn(n.curve, t.durationHours, r.workHoursBefore);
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
function Ln(e, t, n, r) {
	let { effect: i, owner: a } = e;
	return !(e.target?.id !== n.id || i.other && t.name === a.name || i.scope === "op" && t.name !== i.op || i.scope === "room" && t.facility.id !== a.facility.id || i.moodBelow !== void 0 && !(t.moodStart < Number(i.moodBelow)) || i.scopeGroup && !E(r, i.scopeGroup, t.name) || !i.scope && i.target !== "any" && t.name !== a.name);
}
function Rn(e, t, n, r) {
	return Ln(e, t, n, r) && (!e.effect.group || E(r, e.effect.group, t.name));
}
function zn(e, t) {
	return e.owner.name === t.name ? e.effect.scope === "self" ? !0 : e.effect.scope === "op" ? e.effect.op === t.name : e.effect.scope === void 0 && e.effect.target !== "any" : !1;
}
function Bn(e, t, n = !1) {
	let r = [], i = (i, a) => {
		L(i) && i.selected.forEach(({ skill: o, effect: s }) => {
			n && s.condition?.type === "statCmp" || ln(s, i, e.facilities).forEach((e) => {
				(s.condition?.type === "moodDrop" && (N.has(s.stat) || yt.has(s.stat)) || mn(s.condition, i, e, a, t)) && r.push({
					owner: i,
					effect: s,
					skill: o,
					target: e
				});
			});
		});
	};
	e.placements.forEach((t) => i(t, e));
	let a = e.runOrderPlacements.length > 0 ? {
		...e,
		placements: [...e.placements, ...e.runOrderPlacements]
	} : e;
	return e.runOrderPlacements.forEach((e) => i(e, a)), r;
}
function Vn(e, t) {
	if (typeof e.cluePreference == "number" || e.cluePreference === "unowned" || e.cluePreference === "owned") return e.cluePreference;
	let n = e.text ?? "";
	return n.includes("尚未拥有") ? "unowned" : n.includes("已经拥有") ? "owned" : Object.entries(Xt(t).cluePreferenceByFaction).find(([e]) => n.includes(e))?.[1];
}
function Hn(e) {
	return typeof e == "number" ? e : e === "unowned" ? 8 : 9;
}
function Un(e) {
	return [...new Set(e)].sort((e, t) => Hn(e) - Hn(t));
}
function Wn(e, t) {
	let n = /* @__PURE__ */ new Map();
	e.active.forEach((r) => {
		if (r.target?.id !== t.id || r.effect.stat !== "clueChance") return;
		let i = Vn(r.effect, e.catalog);
		if (i === void 0) return;
		let a = n.get(r.owner.name) ?? [];
		a.push(i), n.set(r.owner.name, a);
	});
	let r = Object.fromEntries([...n.entries()].map(([e, t]) => [e, Un(t)]));
	return {
		preferences: Un(Object.values(r).flat()),
		byOperator: r
	};
}
function Gn(e, t) {
	let n = e.active.flatMap((n) => {
		let r = n.target;
		if (!r || r.type !== "dormitory" || n.effect.stat !== "moodRecover") return [];
		let { effect: i } = n;
		return [{
			contribution: {
				operator: n.owner.name,
				skill: n.skill,
				facilityId: r.id,
				value: H(n, r, e, t, vr()),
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
function Kn(e, t, n) {
	let r = e[t] ?? (e[t] = []), i = r.find((e) => e.kind === n.kind && e.operator === n.operator && e.skill === n.skill && e.facility === n.facility && e.facilityIndex === n.facilityIndex && e.slotIndex === n.slotIndex && e.from === n.from && e.rate === n.rate);
	i ? i.value += n.value : r.push(n);
}
function qn(e) {
	let t = e.filter((e) => e.effect.stat === "basePointConvert" && !!e.effect.from && !!e.effect.to), n = [];
	for (; t.length > 0;) {
		let e = t.findIndex((e) => !t.some((t) => t !== e && t.effect.to === e.effect.from)), [r] = t.splice(e >= 0 ? e : 0, 1);
		r && n.push(r);
	}
	return n;
}
function Jn(e) {
	return e.effect.stat === "basePointGain" && e.effect.per?.source === "basePoint" && e.effect.per.term === e.effect.term;
}
function Yn(e, t, n, r) {
	let i = {}, a = {};
	return e.basePoints = i, e.facilities.filter((e) => e.type === "manufacture").filter((t) => {
		let n = F(e.document, e.index, t);
		return j(n.product, n.sourceMaterial, e.ruleset)?.recipe === "贵金属";
	}).forEach((e) => {
		i["cc.t.flow_gold"] = (i["cc.t.flow_gold"] ?? 0) + 1, Kn(a, "cc.t.flow_gold", {
			kind: "gain",
			operator: "生产赤金",
			facility: "manufacture",
			facilityIndex: e.index,
			slotIndex: 0,
			value: 1
		});
	}), e.basePoints = { ...i }, t.filter(Jn).forEach((t) => {
		let o = t.effect.term;
		if (!o) return;
		let s = H(t, t.target, e, n, r);
		i[o] = (i[o] ?? 0) + s, s > 1e-6 && Kn(a, o, {
			kind: "gain",
			operator: t.owner.name,
			skill: t.skill,
			facility: t.owner.facility.type,
			facilityIndex: t.owner.facility.index,
			slotIndex: t.owner.index,
			value: s
		});
	}), e.basePoints = i, t.filter((e) => e.effect.stat === "basePointGain").filter((e) => !Jn(e)).forEach((t) => {
		let o = t.effect.term;
		if (!o) return;
		let s = H(t, t.target, e, n, r);
		i[o] = (i[o] ?? 0) + s, s > 1e-6 && Kn(a, o, {
			kind: "gain",
			operator: t.owner.name,
			skill: t.skill,
			facility: t.owner.facility.type,
			facilityIndex: t.owner.facility.index,
			slotIndex: t.owner.index,
			value: s
		});
	}), qn(t).forEach((e) => {
		let t = e.effect.from, n = e.effect.to;
		if (!t || !n) return;
		let r = Math.max(0, (i[t] ?? 0) * Number(e.effect.rate ?? 0));
		i[n] = (i[n] ?? 0) + r, r > 1e-6 && Kn(a, n, {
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
		details: Object.entries(i).filter(([t, n]) => n > 1e-6 && (t !== "cc.t.flow_gold" || wt(e))).map(([e, t]) => ({
			term: e,
			value: t,
			sources: [...a[e] ?? []].sort(pt)
		})).sort((e, t) => ft(e, t, n.terms))
	};
}
function Xn(e, t, n) {
	let r = /* @__PURE__ */ new Map();
	return e.facilities.forEach((i) => {
		let a = {
			capBoosts: {},
			bonusByFacility: {}
		}, o = xr(e, i), s = U(e, i, n, t, a, St, /* @__PURE__ */ new Set([...N, "facBase"]), "base"), c = U(e, i, n, t, a, o, N, "combination"), l = U(e, i, n, t, a, o, N, "combination", "stat"), u = R(e, i).reduce((t, n) => t + Mr(i, n, e.ruleset), 0), d = qe(i.type, i.level, e.ruleset);
		if (i.type === "meeting") {
			let t = e.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
			d += Ye(t);
		}
		r.set(`${i.id}:${i.type === "hire" ? "hireSpd" : i.type === "trading" ? "tradeSpd" : i.type === "manufacture" ? "manuProd" : i.type === "recycle" ? "recycleSpd" : "clueSpeed"}`, d + s.total + u + c.total + l.total);
	}), r;
}
function Zn(e, t, n, r) {
	if (pe(t.name, n) || !L(t) || !I(t)) return {
		rate: 0,
		details: []
	};
	let i = [{
		kind: "base",
		value: 1
	}], a = cn(e, "control").filter((e) => L(e)).length, o = 1 - a * .05;
	if (a > 0 && i.push({
		kind: "controlWorkers",
		value: -a * .05,
		count: a
	}), t.facility.type === "trading" || t.facility.type === "manufacture") {
		let n = R(e, t.facility).filter((e) => L(e)).length;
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
	return Qn(e, t, n, r).flatMap(({ item: e, value: r }) => {
		let i = e.effect.stat === "moodRecover" ? -r : r;
		return s.some((r) => Rn(r, t, t.facility, n) && (zn(e, t) || r.effect.target === "control" && r.target?.id === e.target?.id)) ? [] : [{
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
function Qn(e, t, n, r) {
	let i = [], a = /* @__PURE__ */ new Map();
	e.active.filter((e) => e.effect.stat === "moodCost" || e.effect.stat === "moodRecover").filter((e) => Ln(e, t, t.facility, n)).forEach((o) => {
		let s = H(o, t.facility, e, n, r);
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
function $n(e) {
	return e.fiammettaMode === "queue" ? "queue" : "direct";
}
function er(e, t) {
	return ($n(e.settings) === "queue" ? e.document.fiammetta?.queue?.[t] : t === 0 ? e.document.fiammetta?.direct : void 0)?.operators?.find(Boolean);
}
function tr(e) {
	return e.fiammetta?.direct?.operators?.filter(Boolean) ?? [];
}
function nr(e, t, n) {
	return $n(e.settings) === "queue" ? er(e, t) === n : tr(e.document).includes(n);
}
function rr(e, t) {
	return t.name === "菲亚梅塔" ? !1 : $n(e.settings) === "queue" ? er(e, e.index) === t.name : tr(e.document).includes(t.name);
}
function ir(e, t) {
	let n = e.placements.find((e) => e.name === "菲亚梅塔" && e.facility.type === "dormitory");
	return n ? n.selected.filter(({ effect: e }) => e.stat === "moodRecover").reduce((r, { effect: i, skill: a }) => r + H({
		owner: n,
		effect: i,
		skill: a,
		target: n.facility
	}, n.facility, e, t, vr()), 0) : 0;
}
function ar(e, t) {
	e.forEach((e) => {
		e.fiammettaWarnings = [];
	});
	let n = $n(e[0]?.settings ?? {}), r = [];
	if (n === "queue") {
		let i = 24;
		return e.forEach((n, a) => {
			let o = er(n, a), s = (a - 1 + e.length) % e.length, c = o ? e[s]?.placements.find((e) => e.name === o) : void 0, l = o ? c?.moodEnd ?? 24 : i;
			o && i < 24 - 1e-6 && e.length > 1 && n.fiammettaWarnings.push(`菲亚梅塔在${a + 1}队列使用时心情未满`), o && (i = l);
			let u = i, d = ir(n, t), f = d * n.durationHours > 1e-6 ? d * n.durationHours : 0, p = P(i + (d > 1e-6 ? f : 0));
			n.fiammetta = {
				...o ? { target: o } : {},
				targetMood: l,
				start: u,
				end: p,
				recoverRate: d,
				recoverHours: f,
				resting: d > M
			}, r.push(n.fiammetta), i = p;
		}), {
			mode: n,
			plans: r,
			directTargets: [],
			totalConsumption: 0,
			totalRecovery: r.reduce((e, t) => e + (t?.recoverHours ?? 0), 0)
		};
	}
	let i = tr(e[0].document), a = 0, o = 0;
	return e.forEach((e) => {
		let n = ir(e, t), s = n * e.durationHours;
		o += s, e.placements.forEach((t) => {
			i.includes(t.name) && I(t) && (a += t.costRate * e.durationHours);
		}), e.fiammetta = {
			target: i[e.index],
			targetMood: (i[e.index], 24),
			start: 24,
			end: 24,
			recoverRate: n,
			recoverHours: s,
			resting: n > M
		}, r.push(e.fiammetta);
	}), a > o + 1e-6 && i.length > 0 && e[0]?.fiammettaWarnings.push("菲亚梅塔无法完全恢复这些干员心情"), {
		mode: n,
		plans: r,
		directTargets: i,
		totalConsumption: a,
		totalRecovery: o
	};
}
function or(e, t, n) {
	for (let r = 1; r <= e.length; r += 1) {
		let i = e[(t + r) % e.length]?.placements.find((e) => e.name === n && I(e));
		if (i) return i.fiammettaForced ? 24 : i.explicitMood ? P(i.state.mood ?? 24) : 24;
	}
	return 24;
}
function sr(e, t, n, r) {
	let { effect: i, owner: a } = e;
	return !(e.target?.id !== n.id || i.other && t.name === a.name || i.scope === "self" && t.name !== a.name || i.scope === "op" && t.name !== i.op || i.scope === "room" && a.facility.type === "dormitory" && a.facility.id !== n.id || i.op && t.name !== i.op || i.moodBelow !== void 0 && !(t.moodStart < Number(i.moodBelow)) || i.scopeGroup && !E(r, i.scopeGroup, t.name) || !i.scope && i.target !== "any" && t.name !== a.name);
}
function cr(e, t, n, r, i) {
	return H(e, t, r, i, vr()) + (e.effect.targetBonuses ?? []).reduce((e, t) => e + (t.targets.some((e) => e.op === n.name || e.scopeGroup !== void 0 && E(i, e.scopeGroup, n.name)) ? t.value : 0), 0);
}
function lr(e, t, n, r, i, a) {
	let o = [];
	function s(e) {
		return a === "shared" && e.effect.maxGroup !== "dormRec-overall" && (e.effect.scope === "op" || e.effect.op !== void 0 || e.effect.moodBelow !== void 0 || e.effect.scopeGroup !== void 0) ? "specific" : a;
	}
	let c = /* @__PURE__ */ new Map();
	return e.forEach((e) => {
		if (e.effect.stack !== "max") {
			o.push({
				operator: e.owner.name,
				skill: e.skill,
				distribution: s(e),
				value: cr(e, t, n, r, i)
			});
			return;
		}
		let a = e.effect.maxGroup ?? `${e.effect.target}|${e.effect.stat}|${e.effect.recipe ?? ""}`, l = c.get(a) ?? [];
		l.push(e), c.set(a, l);
	}), c.forEach((e) => {
		let a, c = -Infinity;
		e.forEach((e) => {
			let o = cr(e, t, n, r, i);
			o > c && (c = o, a = e);
		}), a && o.push({
			operator: a.owner.name,
			skill: a.skill,
			distribution: s(a),
			value: c
		});
	}), o;
}
function ur(e, t, n, r, i) {
	let a = 0, o = /* @__PURE__ */ new Map();
	return e.forEach((e) => {
		let s = cr(e, t, n, r, i);
		if (e.effect.stack !== "max") {
			a += s;
			return;
		}
		let c = e.effect.maxGroup ?? `${e.effect.target}|${e.effect.stat}|${e.effect.recipe ?? ""}`;
		o.set(c, Math.max(o.get(c) ?? -Infinity, s));
	}), o.forEach((e) => {
		a += e;
	}), a;
}
function dr(e, t, n, r, i, a) {
	let o = e.active.filter((e) => e.target?.id === t.id && e.effect.stat === "moodRecover"), s = o.filter((e) => e.owner.name === n.name);
	if (s.some((e) => e.effect.blockOtherRecovery === !0)) return lr(s.filter((e) => e.effect.scope === "self"), t, n, e, a, "self");
	let c = (e) => sr(e, n, t, a), l = o.filter((e) => e.effect.subjects === void 0 && (e.effect.scope === "room" || e.owner.facility.type !== "dormitory") && c(e)), u = s.filter((e) => e.effect.scope === "self" && c(e)), d = r.filter((e) => e.moodStart < (i.get(e.name) ?? 24) - M), f = o.filter((e) => e.effect.subjects === "single" && d.filter((n) => sr(e, n, t, a)).slice().sort((e, t) => e.moodStart - t.moodStart || e.index - t.index)[0]?.name === n.name && c(e)), p = d.length, m = p > 0 ? o.filter((e) => e.effect.subjects === "spread").filter(c).map((n) => ({
		...n,
		effect: {
			...n.effect,
			value: H(n, t, e, a, vr()) / p,
			baseValue: void 0,
			per: void 0,
			curve: void 0
		}
	})) : [];
	return [
		...lr(l, t, n, e, a, "shared"),
		...lr(u, t, n, e, a, "self"),
		...lr(f, t, n, e, a, "single"),
		...lr(m, t, n, e, a, "spread")
	];
}
function fr(e, t, n, r, i, a) {
	let o = e.active.filter((e) => e.target?.id === t.id && e.effect.stat === "moodRecover"), s = o.filter((e) => e.owner.name === n.name);
	if (s.some((e) => e.effect.blockOtherRecovery === !0)) return ur(s.filter((e) => e.effect.scope === "self"), t, n, e, a);
	let c = (e) => sr(e, n, t, a), l = o.filter((e) => e.effect.subjects === void 0 && (e.effect.scope === "room" || e.owner.facility.type !== "dormitory") && c(e)), u = s.filter((e) => e.effect.scope === "self" && c(e)), d = r.filter((e) => e.moodStart < (i.get(e.name) ?? 24) - M), f = o.filter((e) => e.effect.subjects === "single" && d.filter((n) => sr(e, n, t, a)).slice().sort((e, t) => e.moodStart - t.moodStart || e.index - t.index)[0]?.name === n.name && c(e)), p = d.length, m = p > 0 ? o.filter((e) => e.effect.subjects === "spread").filter(c).map((n) => ({
		...n,
		effect: {
			...n.effect,
			value: H(n, t, e, a, vr()) / p,
			baseValue: void 0,
			per: void 0,
			curve: void 0
		}
	})) : [];
	return 1.5 + .5 * t.level + ur(l, t, n, e, a) + ur(u, t, n, e, a) + ur(f, t, n, e, a) + ur(m, t, n, e, a);
}
function pr(e, t, n, r = /* @__PURE__ */ new Map(), i = t.placements, a = /* @__PURE__ */ new Set()) {
	let o = i.filter((e) => e.facility.type === "dormitory"), s = /* @__PURE__ */ new Map();
	t.placements.filter((e) => e.facility.type === "dormitory").forEach((n) => s.set(n.name, or(e, t.index, n.name)));
	let c = Gn(t, n);
	return t.facilities.filter((e) => e.type === "dormitory").map((e) => {
		let i = t.placements.filter((t) => t.facility.id === e.id), l = o.filter((t) => t.facility.id === e.id).flatMap((o) => {
			let c = i.find((e) => e.name === o.name);
			if (!c) return [];
			let l = dr(t, e, c, i, s, n), u = t.active.some((t) => t.target?.id === e.id && t.owner.name === c.name && t.effect.stat === "moodRecover" && t.effect.blockOtherRecovery === !0), d = fr(t, e, c, i, s, n), f = r.get(`${e.id}|${c.name}`);
			return [{
				operator: c.name,
				slotIndex: c.index,
				...a.has(c.name) ? { automaticRest: !0 } : {},
				rate: d,
				contributions: l,
				...u ? { blocksOtherRecovery: !0 } : {},
				...f ? {
					startMood: f.startMood,
					expectedMood: f.expectedMood,
					recoveredMood: f.endMood - f.startMood,
					endMood: f.endMood
				} : {}
			}];
		});
		return {
			facilityId: e.id,
			facilityIndex: e.index,
			baseRate: 1.5 + .5 * e.level,
			contributions: c.filter((t) => t.facilityId === e.id),
			operators: l
		};
	});
}
function mr(e, t, n, r, i, a) {
	let o = Tt(t.assignment, t.name), s = Qt(e.settings.progressionProfile, t.name, a, n, o, e.settings.treatSkillsAsUnlocked ?? !1, e.settings.dormitoryDefaultIncludesMoodRecovery ?? !1), c = {
		...o,
		elite: s.elite,
		level: s.level
	}, l = ie(a, t.name);
	return {
		...t,
		facility: n,
		assignment: F(e.document, e.index, n),
		index: r,
		state: c,
		profile: l,
		skillFile: l?.skillFile,
		selected: en(t.name, l?.skillFile, "dormitory", c),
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
function hr(e, t) {
	e.forEach((n, r) => {
		if (n.dormitoryRecoveries = [], e.length <= 1) {
			n.dormitoryRecoveries = pr(e, n, t, /* @__PURE__ */ new Map(), n.placements);
			return;
		}
		let i = e[(r - 1 + e.length) % e.length];
		if (!i) return;
		n.autoRestWarnings = [], n.dormitoryRecoveries = [];
		let a = [];
		i.placements.forEach((i, o) => {
			if (!nn(i, t) || nr(n, r, i.name)) return;
			let s = or(e, r, i.name);
			if (i.moodEnd >= s - 1e-6) return;
			let c = n.placements.find((e) => e.name === i.name);
			n.placements.some((e) => e.name === i.name && e.facility.type !== "dormitory" && L(e)) || a.some((e) => e.source.name === i.name) || a.push({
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
				let n = je("dormitory", t.level), r = s.get(t.id) ?? /* @__PURE__ */ new Set(), i = Array.from({ length: n }, (e, t) => t).find((e) => !r.has(e));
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
			e.current && u.add(e.current), p.add(e.source.name), f.push(mr(n, e.current ?? e.source, e.dormitory, e.slotIndex, e.startMood, t));
		});
		try {
			n.placements = [...c.filter((e) => !u.has(e)), ...f], n.active = Bn(n, t);
			let i = /* @__PURE__ */ new Map();
			n.placements.filter((e) => e.facility.type === "dormitory").forEach((t) => i.set(t.name, or(e, r, t.name)));
			let o = /* @__PURE__ */ new Map();
			a.forEach((e) => {
				if (!e.dormitory || e.slotIndex === void 0) return;
				let r = e.restPlacement ?? f.find((t) => t.name === e.source.name);
				if (!r) return;
				let a = n.placements.filter((t) => t.facility.id === e.dormitory?.id), s = fr(n, e.dormitory, r, a, i, t), c = Math.min(e.expectedMood, P(e.startMood + s * n.durationHours));
				o.set(`${e.dormitory.id}|${e.source.name}`, {
					startMood: e.startMood,
					expectedMood: e.expectedMood,
					endMood: c
				}), c < e.expectedMood - 1e-6 && n.autoRestWarnings.push({
					operator: e.source.name,
					reason: "not-recovered",
					startMood: e.startMood,
					endMood: c,
					expectedMood: e.expectedMood,
					facilityId: e.dormitory.id,
					facilityIndex: e.dormitory.index
				});
			}), n.dormitoryRecoveries = pr(e, n, t, o, [...c, ...f], p);
		} finally {
			d.forEach((e, t) => {
				t.moodStart = e.start, t.moodEnd = e.end;
			}), n.placements = c, n.active = l;
		}
	});
}
function gr(e, t) {
	sn(e);
	let n = (t, n) => {
		if (e.length <= 1) return {};
		let r = e[(t - 1 + e.length) % e.length];
		return {
			placement: r?.placements.find(n),
			context: r
		};
	}, r = (t, n) => {
		if (e.length <= 1) return {};
		let r = e[(t - 1 + e.length) % e.length];
		return {
			placement: r?.placements.find((e) => e.name === n.name && e.facility.id === n.facility.id && e.index === n.index),
			context: r
		};
	}, i = (e, t) => n(e, (e) => e.name === t.name);
	e.forEach((e) => {
		e.placements.forEach((t) => {
			t.fiammettaForced = rr(e, t);
		});
	});
	let a = new Set(e.flatMap((e) => e.placements.filter((e) => e.fiammettaForced).map((e) => e.name))), o = new Set(e.length > 1 ? e[0]?.placements.map((e) => e.name).filter((n) => !a.has(n) && e.every((e) => {
		let r = e.placements.find((e) => e.name === n);
		return !!r && nn(r, t) && !r.explicitMood;
	})).filter((t) => e.some((e) => {
		let n = e.placements.find((e) => e.name === t);
		return !!n && I(n);
	})) : []), s = /* @__PURE__ */ new Map(), c = (e, n) => !!e && nn(e, t) && nn(n, t), l = (e, t) => !!e && L(e) && e.moodEnd > 1e-6 && I(e) && I(t) && (!t.explicitMood || P(t.state.mood ?? 24) > 1e-6);
	e.forEach((e, t) => {
		e.placements.forEach((e) => {
			let n = i(t, e).placement, a = c(n, e), o = r(t, e), u = o.placement, d = l(u, e), f = s.get(e.name);
			e.moodStart = e.fiammettaForced ? 24 : e.explicitMood ? P(e.state.mood ?? 24) : f === void 0 ? a ? n.moodEnd : 24 : f, e.working = !0, e.workHoursBefore = d ? u.workHoursBefore + (o.context?.durationHours ?? 0) : 0, e.moodEnd = e.moodStart;
		});
	});
	for (let n = 0; n < 16; n += 1) {
		let a = 0, u = 0;
		if (e.forEach((e, n) => {
			e.placements.forEach((e) => {
				let t = i(n, e).placement, o = c(t, e), u = r(n, e), d = u.placement, f = l(d, e), p = s.get(e.name), m = e.fiammettaForced ? 24 : e.explicitMood ? P(e.state.mood ?? 24) : p === void 0 ? o ? t.moodEnd : 24 : p;
				a = Math.max(a, Math.abs(m - e.moodStart)), e.moodStart = m, e.working = !0, e.workHoursBefore = f ? d.workHoursBefore + (u.context?.durationHours ?? 0) : 0;
			});
			let o = {
				capBoosts: {},
				bonusByFacility: {}
			};
			e.active = Bn(e, t, !0);
			let d = Yn(e, e.active, t, o);
			e.basePoints = d.points, e.basePointDetails = d.details, e.statValues = Xn(e, e.active, t), e.active = Bn(e, t, !1);
			let f = Yn(e, e.active, t, o);
			e.basePoints = f.points, e.basePointDetails = f.details, e.placements.forEach((n) => {
				let r = Zn(e, n, t, o);
				n.costRate = r.rate, n.moodRateDetails = r.details;
				let i = I(n) ? P(n.moodStart - n.costRate * e.durationHours) : n.moodStart;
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
			let r = i(n, e).placement, a = P(e.state.mood ?? 24);
			return !r || !nn(r, t) || !nn(e, t) || r.moodEnd >= a ? [] : [{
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
	let u = ar(e, t);
	return hr(e, t), e.some((e, t) => er(e, t) !== void 0) && e.forEach((e) => {
		if (rn(e)) return;
		let t = e.fiammetta?.end ?? 24;
		e.autoRestWarnings.push({
			operator: mt,
			reason: "no-space",
			startMood: t,
			endMood: t,
			expectedMood: 24
		});
	}), u;
}
function _r(e, t, n = A) {
	return !e.recipe || !t.product ? !e.recipe : j(t.product, t.sourceMaterial, n)?.recipe === e.recipe;
}
function vr() {
	return {
		capBoosts: {},
		bonusByFacility: {}
	};
}
function yr(e, t, n, r, i) {
	return B(e) ? Dn(e, t, n, r, i, n.durationHours) : H(e, t, n, r, i);
}
function br(e, t, n, r) {
	let i = vr(), a = F(e.document, e.index, t), o = t.type === "trading" ? e.ruleset.tradeOrderLimitByLevel[t.level] ?? 0 : 0, s = t.type === "manufacture" ? e.ruleset.manufactureStorageByLevel[t.level] ?? 0 : 0, c = {
		orderLimit: 0,
		storageCap: 0
	}, l = {
		orderLimit: {},
		storageCap: {}
	}, u = Sr(e, t);
	r.filter((e) => e.target?.id === t.id && yt.has(e.effect.stat)).filter((e) => !u.has(e.skill)).filter((e) => e.effect.per?.source !== "stat" && e.effect.per?.source !== "facCap" && e.effect.per?.source !== "capTier").filter((t) => _r(t.effect, a, e.ruleset)).forEach((r) => {
		let a = yr(r, t, e, n, i);
		c[r.effect.stat] = (c[r.effect.stat] ?? 0) + a;
		let o = l[r.effect.stat] ?? (l[r.effect.stat] = {});
		o[r.owner.name] = (o[r.owner.name] ?? 0) + a;
	});
	let d = {
		capBoosts: l,
		bonusByFacility: {}
	};
	r.filter((e) => e.target?.id === t.id && yt.has(e.effect.stat)).filter((e) => !u.has(e.skill)).filter((e) => ["facCap", "capTier"].includes(e.effect.per?.source ?? "")).filter((t) => _r(t.effect, a, e.ruleset)).forEach((r) => {
		let i = yr(r, t, e, n, d);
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
function xr(e, t) {
	let n = e.active.filter((e) => e.target?.id === t.id && e.effect.stat === "zeroOpBonus"), r = new Set(n.map((e) => e.owner.name));
	return r.size === 0 ? St : {
		operators: new Set(e.active.filter((e) => e.target?.id === t.id && !r.has(e.owner.name)).map((e) => e.owner.name)),
		exceptSources: new Set(n.flatMap((e) => e.effect.except ?? []))
	};
}
function Sr(e, t) {
	return new Set(e.active.filter((e) => e.target?.id === t.id).flatMap((e) => e.effect.suppresses ?? []));
}
function Cr(e) {
	return e.effect.stack === "max" && _t.has(e.effect.stat);
}
function wr(e, t) {
	let n = e.effect.per?.source;
	return Zt(e) || typeof n == "string" && t.has(n);
}
function Tr(e, t) {
	return !t.operators.has(e.owner.name) || wr(e, t.exceptSources);
}
function U(e, t, n, r, i, a, o, s = "all", c = "regular", l) {
	let u = Sr(e, t), d = (r) => {
		let a = l === void 0 ? H(r, t, e, n, i) : Fn(r, t, e, n, i, l), o = l === void 0 ? Mn(r, t, e, n, i) : void 0;
		return {
			item: r,
			value: a,
			...o ? { calculation: o } : {}
		};
	}, f = (e) => {
		let t = Zt(e);
		return s === "all" || (s === "base" ? t : !t);
	}, p = (e) => c === "stat" ? e.effect.per?.source === "stat" : e.effect.per?.source !== "stat" && e.effect.per?.source !== "orderCount", m = [];
	r.filter((e) => e.target?.id === t.id && o.has(e.effect.stat)).filter(f).filter((n) => _r(n.effect, F(e.document, e.index, t), e.ruleset)).filter((e) => e.effect.stat !== "tradeNetEff").filter(p).filter((e) => !["moodCost", "moodRecover"].includes(e.effect.stat)).filter((e) => e.effect.stack !== "max").filter((e) => !u.has(e.skill)).filter((e) => Tr(e, a)).forEach((e) => m.push(d(e)));
	let h = /* @__PURE__ */ new Map();
	r.filter((e) => e.target?.id === t.id && o.has(e.effect.stat)).filter(f).filter((n) => _r(n.effect, F(e.document, e.index, t), e.ruleset)).filter(p).filter((e) => e.effect.stack === "max").filter((e) => e.effect.stat !== "tradeNetEff").filter((e) => !u.has(e.skill)).filter((e) => Tr(e, a)).forEach((e) => {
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
function Er(e, t, n, r, i, a) {
	let o = {};
	return e.facilities.forEach((s) => {
		let c = r.get(s.id), l = {
			capBoosts: n.get(s.id)?.capBoosts ?? {},
			bonusByFacility: o,
			...c ? { capacitySegments: c.segments } : {}
		}, u = xr(e, s), d = /* @__PURE__ */ new Set([
			"tradeSpd",
			"manuProd",
			"recycleSpd",
			"clueSpeed",
			"hireSpd",
			"droneCharge",
			"abyssalBoost"
		]), f = U(e, s, t, e.active.filter((e) => e.target?.id === s.id && (i === "targetFacility" || e.owner.facility.id === s.id) && !["facilityCount", "powerCount"].includes(e.effect.per?.source ?? "")), l, u, d, "combination", "regular", a), p = {};
		function m(e, t) {
			if (e.effect.excludeFromStat) return;
			let n = e.effect.stat === "tradeNetEff" || e.effect.stat === "tradeGapEff" ? "tradeSpd" : e.effect.stat, r = p[e.owner.name] ?? (p[e.owner.name] = {});
			r[n] = (r[n] ?? 0) + t;
		}
		if (f.details.forEach(({ item: e, value: t }) => m(e, t)), i === "targetFacility" && s.type === "trading") {
			let r = n.get(s.id);
			r && Ar(e, s, t, r, e.active, l, u, f.total, 0).details.forEach(({ item: e, value: t }) => m(e, t));
		}
		o[s.id] = p;
	}), o;
}
function Dr(e, t) {
	let n = e.durationHours, r = [0, n];
	return e.active.filter((e) => N.has(e.effect.stat)).forEach((e) => {
		if (e.effect.curve) for (let e = 1; e < n - M; e += 1) r.push(e);
		e.effect.condition?.type === "workHours" && r.push(Number(e.effect.condition.value ?? 0) - e.owner.workHoursBefore), B(e) && r.push(...On(e, n));
	}), t.forEach(({ segments: e }) => {
		e.forEach(({ startHours: e, endHours: t }) => {
			r.push(e, t);
		});
	}), Array.from(new Set(r.map((e) => Math.max(0, Math.min(n, e))).sort((e, t) => e - t)));
}
function Or(e, t, n, r) {
	if (!e.active.some((e) => e.effect.per?.source === "stat")) return;
	let i = Dr(e, r), a = [];
	for (let o = 1; o < i.length; o += 1) {
		let s = i[o - 1] ?? 0, c = i[o] ?? s;
		if (c <= s + 1e-6) continue;
		let l = (s + c) / 2;
		a.push({
			startHours: s,
			endHours: c,
			bonusByFacility: Er(e, t, n, r, "targetFacility", l),
			sameFacilityBonusByFacility: Er(e, t, n, r, "sameFacility", l)
		});
	}
	return a;
}
function kr(e, t) {
	let n = /* @__PURE__ */ new Map();
	return e.facilities.forEach((r) => {
		n.set(r.id, br(e, r, t, e.active));
	}), n;
}
function Ar(e, t, n, r, i, a, o, s, c) {
	if (t.type !== "trading") return {
		value: 0,
		orderLimitNet: r.rawOrderLimit,
		details: []
	};
	let l = Sr(e, t), u = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "orderLimit" && e.effect.per?.source === "stat"), d = i.filter((e) => e.target?.id === t.id && e.effect.stat === "tradeNetEff").filter((e) => !l.has(e.skill)).filter((e) => Tr(e, o)), f = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "tradeSpd" && e.effect.per?.source === "orderCount").filter((e) => Tr(e, o)), p = i.filter((e) => e.target?.id === t.id && !l.has(e.skill) && e.effect.stat === "tradeGapEff").filter((e) => Tr(e, o)), m = e.ruleset.tradeOrderLimitByLevel[t.level] ?? 0;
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
		let i = H(r, t, e, n, {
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
		let a = f.length > 0 ? g : Math.max(1, m + r.rawOrderLimit), o = p.map((e) => a * Number(e.effect.value ?? 0)), s = o.reduce((e, t) => e + t, 0), l = c + v + s, u = e.settings.preferMaxJieEfficiency !== !1, d = (u ? void 0 : Lr(e, t, 100, n, i))?.orders ?? [], h = d.reduce((e, t) => e + t.probability * t.time, 0), y = d.length === 1 && d[0]?.ignoreEfficiency ? "fixedOrder" : d.length === 0 || h <= 1e-6 ? "missingOrders" : void 0, b = !u && !y && e.durationHours > 1e-6, x = l, S = 0, ee = Et(e.settings, t.id), C = p.reduce((e, t) => e + Number(t.effect.value ?? 0), 0), w = f.reduce((e, t) => e + Number(t.effect.per?.value ?? t.effect.value ?? 0), 0), T = C - w;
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
function jr(e, t, n, r) {
	return e.details.map(({ item: e, value: t, calculation: n }) => ({
		item: e,
		value: t,
		calculation: n ?? In(e, r)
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
function Mr(e, t, n) {
	if (e.type === "meeting") return L(t) ? 5 : 0;
	if (e.type === "power" || e.type === "hire" || e.type === "trading" || e.type === "manufacture") {
		let n = e.type === "trading" || e.type === "manufacture" ? 1 : 5;
		return L(t) ? n : 0;
	}
	return e.type === "recycle" && L(t) ? (n.recycle?.basicSpeedBuff ?? 0) * 100 : 0;
}
function Nr(e, t) {
	let n = e.ruleset.recycle, r = e.settings.recycleBoostItemId;
	if (!(t.type !== "recycle" || !n || !n.outputPool || t.level < n.speedUpUnlockLevel || !r)) return n.inputItems.find((e) => e.itemId === r);
}
function Pr(e) {
	return Xe(e.profile?.rarity ?? 0) + Ze(e.state.elite ?? 0);
}
function Fr(e, t, n, r, i, a, o, s) {
	let c = Le(e.document, e.index, t.type, t.index), l = {
		capBoosts: r.capBoosts,
		bonusByFacility: i,
		sameFacilityBonusByFacility: a,
		...o ? { bonusSegments: o } : {},
		...s ? { capacitySegments: s.segments } : {}
	}, u = xr(e, t), d = U(e, t, n, e.active, l, St, /* @__PURE__ */ new Set([...N, "facBase"]), "base"), f = U(e, t, n, e.active, l, u, N, "combination"), p = U(e, t, n, e.active, l, u, N, "combination", "stat"), m = R(e, t), h = m.reduce((n, r) => n + Mr(t, r, e.ruleset), 0), g = qe(t.type, t.level, e.ruleset);
	if (t.type === "recycle" && Nr(e, t) && (g += (e.ruleset.recycle?.boostSpeed ?? 0) * 100), t.type === "meeting") {
		let t = e.facilities.filter((e) => e.type === "dormitory").reduce((e, t) => e + t.level * 1e3, 0);
		g += Ye(t);
	}
	g += d.total;
	let _ = t.type === "meeting" ? m.map((e) => ({
		operator: e.name,
		stat: "operatorTraining",
		value: Pr(e),
		facility: t.type,
		ownerFacility: e.facility.type,
		category: "combination"
	})).filter((e) => Math.abs(e.value) > M) : [], v = _.reduce((e, t) => e + t.value, 0), y = Ar(e, t, n, r, e.active, l, u, f.total, g + h + f.total + p.total + v);
	if (t.type === "trading" && r.attributes.orderLimit) {
		let e = r.rawOrderLimit, t = r.linked ? y.orderLimitNet : e;
		r.attributes.orderLimit = {
			base: r.attributes.orderLimit.base,
			skill: t,
			total: Math.max(1, r.attributes.orderLimit.base + t)
		};
	}
	let b = f.total + p.total + y.value + v, x = jr(d, t.type, "base", e), S = [
		...jr(f, t.type, "combination", e),
		...jr(p, t.type, "combination", e),
		...jr(y, t.type, "combination", e),
		..._
	], ee = b, C = [...x, ...S], w = t.type === "meeting" ? Wn(e, t) : void 0, T = {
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
	}, te = Rr(e, t, T.efficiency, n, e.active);
	if (T.capacity = Wr(e, t, r, n, e.active)?.capacity, T.production = Gr(e, t, te, T.capacity), T.production && w?.preferences.length && (T.production.cluePreferences = w.preferences), t.type === "recycle" && te && T.production) {
		let t = e.ruleset.recycle?.timeRequirement ?? 0, n = t > 0 ? 3600 / t : 0, r = T.production.effectiveAmountPerHour ?? T.production.amountPerHour, i = te.amountPerHour > 1e-6 ? r / te.amountPerHour : 0;
		T.recycleOutputs = Lt(e.ruleset.recycle, n * (T.efficiency / 100) * i);
	}
	return T;
}
function Ir(e, t) {
	return e.filter((e) => e.target?.id === t.id && e.effect.stat === "tradeOrder").map((e) => e.effect);
}
function Lr(e, t, n, r, i) {
	let a = Xt(r), o = k(F(e.document, e.index, t).product ?? "龙门币");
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
	let s = Ir(i, t), c = s.filter((e) => e.order?.type === "fixed").sort((e, t) => Number(e.order?.priority ?? 99) - Number(t.order?.priority ?? 99))[0], l = n / 100;
	if (c?.order) {
		let e = Number(c.order.qty ?? 0) / Number(c.order.time ?? 1), t = e * (c.order.ignoreEff ? 1 : l), n = c.order.material ? k(c.order.material) : null, r = {}, i = {};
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
function Rr(e, t, n, r, i) {
	let a = F(e.document, e.index, t);
	if (t.type === "trading") return Lr(e, t, n, r, i);
	if (t.type === "manufacture") {
		let t = j(a.product, a.sourceMaterial, e.ruleset);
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
		let a = It(r).reduce((e, t) => e + t.amount, 0) / i, o = n / 100 * a, s = Nr(e, t), c = s ? { [s.name]: -3600 / s.addedTime } : void 0;
		return {
			product: Nt,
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
function zr(e, t) {
	return [.../* @__PURE__ */ new Set([...Object.keys(e), ...Object.keys(t)])].every((n) => {
		let r = e[n] ?? {}, i = t[n] ?? {};
		return [.../* @__PURE__ */ new Set([...Object.keys(r), ...Object.keys(i)])].every((e) => Math.abs((r[e] ?? 0) - (i[e] ?? 0)) <= M);
	});
}
function Br(e) {
	return Object.fromEntries(Object.entries(e).map(([e, t]) => [e, { ...t }]));
}
function Vr(e) {
	return e.map((e) => ({
		startHours: e.startHours,
		endHours: e.endHours,
		base: e.base,
		skill: e.skill,
		total: e.total
	}));
}
function Hr(e, t, n, r, i, a) {
	let o = F(e.document, e.index, t), s = {
		capBoosts: n.capBoosts,
		bonusByFacility: {}
	}, c = Sr(e, t), l = {};
	return {
		skill: r.filter((e) => e.target?.id === t.id && yt.has(e.effect.stat)).filter((e) => !c.has(e.skill)).filter((e) => e.effect.per?.source !== "stat").filter((t) => _r(t.effect, o, e.ruleset)).reduce((n, r) => {
			let o = B(r) ? Dn(r, t, e, i, s, a) : H(r, t, e, i, s), c = l[r.effect.stat] ?? (l[r.effect.stat] = {});
			return c[r.owner.name] = (c[r.owner.name] ?? 0) + o, n + o;
		}, 0),
		capBoosts: l
	};
}
function Ur(e, t, n, r, i, a, o, s = 0) {
	let c = e.durationHours, l = r.filter((n) => n.target?.id === t.id && yt.has(n.effect.stat) && B(n) && n.effect.per?.source !== "stat" && !Sr(e, t).has(n.skill) && _r(n.effect, F(e.document, e.index, t), e.ruleset));
	if (l.length === 0) return [{
		startHours: 0,
		endHours: c,
		base: a,
		skill: o,
		total: Math.max(s, a + o),
		capBoosts: Br(n.capBoosts)
	}];
	let u = [0, c];
	l.forEach((e) => {
		u.push(...On(e, c));
	});
	let d = Array.from(new Set(u.map((e) => Math.max(0, Math.min(c, e))).sort((e, t) => e - t))), f = [];
	for (let o = 1; o < d.length; o += 1) {
		let c = d[o - 1] ?? 0, l = d[o] ?? c;
		if (l <= c + 1e-6) continue;
		let u = Hr(e, t, n, r, i, (c + l) / 2), p = Math.max(s, a + u.skill), m = f[f.length - 1];
		if (m && Math.abs(m.total - p) <= 1e-6 && zr(m.capBoosts, u.capBoosts)) {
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
		capBoosts: Br(n.capBoosts)
	}];
}
function Wr(e, t, n, r, i) {
	let a = n.attributes;
	if (t.type === "trading") {
		let o = a.orderLimit;
		if (!o) return;
		let s = Ur(e, t, n, i, r, o.base, o.skill, 1);
		return {
			capacity: {
				label: "订单上限",
				unit: "单",
				base: o.base,
				skill: o.skill,
				total: o.total,
				segments: Vr(s)
			},
			segments: s
		};
	}
	if (t.type === "manufacture") {
		let o = a.storageCap;
		if (!o) return;
		let s = F(e.document, e.index, t), c = j(s.product, s.sourceMaterial, e.ruleset), l = Ur(e, t, n, i, r, o.base, o.skill), u = i.some((n) => n.target?.id === t.id && yt.has(n.effect.stat) && B(n) && n.effect.per?.source !== "stat" && !Sr(e, t).has(n.skill) && _r(n.effect, s, e.ruleset)) ? Hr(e, t, n, i, r, e.durationHours).skill : o.skill;
		return {
			capacity: {
				label: "仓库容量",
				unit: "格",
				base: o.base,
				skill: u,
				total: o.base + u,
				segments: Vr(l),
				itemVolume: c?.volume
			},
			segments: l
		};
	}
	if (t.type === "recycle") {
		let a = e.ruleset.recycle, o = a?.phases[t.level - 1];
		if (!a || !o) return;
		let s = n.attributes.storageCap?.skill ?? 0, c = a.baseCapacity + o.recycleCapacity, l = Ur(e, t, n, i, r, c, s);
		return {
			capacity: {
				label: "储藏容量",
				unit: "件",
				base: c,
				skill: s,
				total: c + s,
				segments: Vr(l)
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
				segments: Vr(t)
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
				segments: Vr(t)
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
				segments: Vr(t)
			},
			segments: t
		};
	}
}
function Gr(e, t, n, r) {
	if (!n) return;
	if (!r || !n.itemRate || n.itemRate <= 1e-6) return n;
	let i = n.itemRate, a = Et(e.settings, t.id), o = Infinity;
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
	let s = o <= e.durationHours + M;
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
function Kr(e) {
	return [
		e.owner.facility.id,
		e.owner.index,
		e.owner.name,
		e.skill,
		e.effect.stat,
		JSON.stringify(e.effect.per ?? e.effect.value ?? null)
	].join("|");
}
function qr(e, t, n, r, i, a) {
	let o = e.facilities.filter((e) => e.type === "power"), s = o[0];
	if (!s || !cn(e, "power").length) return;
	let c = cn(e, "power").filter((e) => L(e)).length * 5, l = /* @__PURE__ */ new Set(), u = /* @__PURE__ */ new Set(), d = 0, f = 0, p = [], m = [];
	o.forEach((o) => {
		let s = {
			capBoosts: n.get(o.id)?.capBoosts ?? {},
			bonusByFacility: r,
			sameFacilityBonusByFacility: i,
			...a ? { bonusSegments: a } : {}
		}, c = U(e, o, t, e.active, s, St, /* @__PURE__ */ new Set(["droneCharge", "abyssalBoost"]), "combination"), h = U(e, o, t, e.active, s, St, /* @__PURE__ */ new Set([
			"droneCharge",
			"abyssalBoost",
			"facBase"
		]), "base");
		c.details.forEach(({ item: t, value: n }) => {
			let r = Kr(t);
			l.has(r) || (l.add(r), d += n, p.push(...jr({ details: [{
				item: t,
				value: n
			}] }, o.type, "combination", e)));
		}), h.details.forEach(({ item: t, value: n }) => {
			let r = Kr(t);
			u.has(r) || (u.add(r), f += n, m.push(...jr({ details: [{
				item: t,
				value: n
			}] }, o.type, "base", e)));
		});
	});
	let h = 100 + f, g = d, _ = h + c + d, v = {
		product: "无人机",
		baseAmountPerHour: e.ruleset.powerOutputPerHour,
		baseAmountPerDay: e.ruleset.powerOutputPerHour * 24,
		amountPerHour: e.ruleset.powerOutputPerHour * _ / 100,
		amountPerDay: e.ruleset.powerOutputPerHour * _ / 100 * 24,
		itemRate: e.ruleset.powerOutputPerHour * _ / 100
	}, y = {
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
	}, b = Gr(e, s, v, y);
	return {
		facility: s,
		baseEfficiency: h,
		moodEfficiency: c,
		operatorEfficiency: c,
		skillEfficiency: d,
		operatorSkillEfficiency: g,
		efficiency: _,
		attributes: {},
		production: b,
		capacity: y,
		details: [...p, ...m],
		baseDetails: m,
		combinationDetails: p
	};
}
function Jr(e, t) {
	let n = kr(e, t), r = /* @__PURE__ */ new Map();
	e.facilities.forEach((i) => {
		let a = Wr(e, i, n.get(i.id) ?? {
			attributes: {},
			rawOrderLimit: 0,
			capBoosts: {},
			linked: !1,
			orderLimitNet: 0
		}, t, e.active);
		a && r.set(i.id, a);
	});
	let i = Er(e, t, n, r, "targetFacility"), a = Er(e, t, n, r, "sameFacility"), o = Or(e, t, n, r), s = [], c = qr(e, t, n, i, a, o);
	return e.facilities.forEach((l) => {
		if (l.type === "control" || l.type === "processing" || l.type === "training" || l.type === "dormitory") return;
		if (l.type === "power") {
			l.index === 0 && c && s.push(c);
			return;
		}
		if (!R(e, l).length && l.type !== "recycle") return;
		let u = n.get(l.id) ?? {
			attributes: {},
			rawOrderLimit: 0,
			capBoosts: {},
			linked: !1,
			orderLimitNet: 0
		};
		s.push(Fr(e, l, t, u, i, a, o, r.get(l.id)));
	}), {
		name: e.plan.name ?? `队列${e.index + 1}`,
		durationHours: e.durationHours,
		facilities: s,
		dormitoryRecoveries: e.dormitoryRecoveries,
		moodRecoveryContributions: Gn(e, t),
		moods: e.placements.filter((e) => nn(e, t)).map((e) => ({
			operator: e.name,
			facility: e.facility.type,
			facilityId: e.facility.id,
			facilityIndex: e.facility.index,
			slotIndex: e.index,
			start: e.moodStart,
			end: e.moodEnd,
			costRate: e.costRate,
			working: L(e),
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
function Yr(e, t, n) {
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
function Xr(e, t) {
	return e.map((e) => {
		let n = e.facilities.find((e) => e.facility.id === t?.id && e.production)?.production;
		return Math.max(0, (n?.effectiveAmountPerHour ?? n?.amountPerHour ?? 0) * e.durationHours);
	});
}
function Zr(e) {
	return e.type === "trading" || e.type === "manufacture";
}
function Qr(e, t) {
	let n = t.baseMaterialPerHour ?? t.materialPerHour ?? {}, r = Object.keys(n).sort().map((e) => `${e}:${n[e]}`).join(",");
	return `${e.type}:${t.product}:${t.baseAmountPerHour}:${r}`;
}
function $r(e, t, n, r, i) {
	let a = [], o = /* @__PURE__ */ new Map();
	return n.forEach((n) => {
		let s = e[n.sourcePlanIndex];
		if (!s) return;
		let c = r.get(n.planIndex) ?? 0, l = c * 3 / 60, u = i.get(n.planIndex) ?? 0, d = t.filter(Zr).flatMap((e) => {
			let t = s.facilities.find((t) => t.facility.id === e.id)?.production;
			if (!t) return [];
			let r = Qr(e, t), i = o.get(r);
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
function ei(e, t, n, r) {
	let { targets: i, warnings: a } = Yr(e, t, n);
	if (i.length === 0) return a.length > 0 ? {
		enabled: !1,
		details: [],
		candidates: [],
		warnings: a,
		generatedDrones: 0,
		usedDrones: 0
	} : void 0;
	let o = Xr(t, n.find((e) => e.type === "power")), s = [...i].sort((e, t) => e.planIndex - t.planIndex), c = /* @__PURE__ */ new Map(), l = /* @__PURE__ */ new Map();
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
		candidates: $r(t, n, i, c, l),
		warnings: a,
		generatedDrones: o.reduce((e, t) => e + t, 0),
		usedDrones: u.reduce((e, t) => e + t.droneAmount, 0)
	};
}
function ti(e, t, n) {
	n <= 1e-6 || t.forEach((t) => {
		let r = e.find((e) => e.product === t.product);
		if (!r) return;
		let i = t.extraAmount / n;
		r.amountPerHour += i, r.amountPerDay = r.amountPerHour * 24, r.effectiveAmountPerHour !== void 0 && (r.effectiveAmountPerHour += i, r.effectiveAmountPerDay = r.effectiveAmountPerHour * 24);
		let a = (e, t) => {
			let r = { ...e ?? {} };
			return Object.entries(t).forEach(([e, t]) => {
				r[e] = (r[e] ?? 0) + t / n;
			}), r;
		};
		r.materialPerHour = a(r.materialPerHour, t.extraMaterial), r.effectiveMaterialPerHour &&= a(r.effectiveMaterialPerHour, t.extraMaterial);
	});
}
function ni(e, t, n = {}) {
	let r = tn(e, t, n.progressionProfile, n.treatSkillsAsUnlocked, n.dormitoryDefaultIncludesMoodRecovery), i = gr(r, t), a = r.map((e) => Jr(e, t)), o = ei(e, a, Ge(e.layout), t.ruleset ?? A), s = a.reduce((e, t) => e + t.durationHours, 0), c = /* @__PURE__ */ new Map();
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
	})).filter((e) => Math.abs(e.amountPerDay) > M), u = At(a, s);
	o?.enabled && ti(u, o.details, s);
	let d = Mt(e, u, t.ruleset ?? A);
	if (o) {
		let t = d.filter((e) => e.product !== "无人机");
		return {
			document: e,
			plans: a,
			dailyHours: s,
			dailyFacilities: kt(a, s),
			dailyProductions: u,
			dailyOutputs: t,
			recycleOutputs: l,
			...i ? { fiammetta: i } : {},
			fiammettaWarnings: a.flatMap((e) => e.fiammettaWarnings),
			warnings: a.flatMap((e) => e.warnings),
			maaDroneAcceleration: o
		};
	}
	return {
		document: e,
		plans: a,
		dailyHours: s,
		dailyFacilities: kt(a, s),
		dailyProductions: u,
		dailyOutputs: d,
		recycleOutputs: l,
		...i ? { fiammetta: i } : {},
		fiammettaWarnings: a.flatMap((e) => e.fiammettaWarnings),
		warnings: a.flatMap((e) => e.warnings),
		...o ? { maaDroneAcceleration: o } : {}
	};
}
function ri(e) {
	return Array.isArray(e.layout) && e.layout.length > 0 ? {
		document: e,
		layoutSource: "document"
	} : {
		document: {
			...e,
			layout: it(e.plans)
		},
		layoutSource: "inferred"
	};
}
function ii(e, t) {
	let n = ri(e), r = n.document.settings ?? {}, i = {
		...t.catalog,
		ruleset: t.ruleset ?? t.catalog.ruleset ?? A
	}, a = Se(n.document);
	if (a.errors.length > 0) throw new ve(a.errors);
	return {
		...ni(n.document, i, {
			progressionProfile: r.progressionProfile,
			treatSkillsAsUnlocked: r.treatSkillsAsUnlocked,
			dormitoryDefaultIncludesMoodRecovery: r.dormitoryDefaultIncludesMoodRecovery
		}),
		layoutSource: n.layoutSource
	};
}
//#endregion
//#region src/utils/efficiency/drone.ts
var ai = [
	"龙门币",
	"合成玉",
	"赤金",
	"中级作战记录",
	"源石碎片"
], oi = {
	1: "1 但书",
	2: "2 但书",
	3: "3 但书 龙舌兰"
};
function si(e) {
	let t = Math.min(...e.layout.filter((e) => e.type === "trading").map((e) => e.level));
	return Number.isInteger(t) && t >= 1 && t <= 3 ? t : void 0;
}
function ci(e, t, n) {
	let r = k(t);
	e[r] = (e[r] ?? 0) + n;
}
function li(e, t) {
	if (t.operators[e]) return { name: e };
	let n = e.match(/^(.+)([012])$/), r = n?.[1];
	if (r && t.operators[r]) return {
		name: r,
		state: { elite: Number(n[2]) }
	};
}
function ui(e, t) {
	let n = e.trim();
	if (!n) return {};
	let r = n.split(/\s+/), i = Number(r[0]);
	if (!Number.isInteger(i) || i < 1 || i > 3) return { error: "龙门币策略格式应为“贸易站等级 干员名…”，等级必须是 1 到 3" };
	let a = [], o = {};
	for (let e of r.slice(1)) {
		let n = li(e, t);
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
function di(e) {
	return ai.includes(e);
}
function fi(e) {
	let t = e.baseAmountPerHour;
	if (t <= 0) return;
	let n = e.baseMaterialPerHour ?? {};
	return {
		amountPerHour: t,
		materialPerHour: Object.fromEntries(Object.entries(n).map(([e, t]) => [k(e), t]))
	};
}
function pi(e, t) {
	return e === "trading" ? k(t.product ?? "龙门币") : t.product ? k(t.product) : void 0;
}
function mi(e, t, n, r) {
	let i = r.ruleset ?? A, a = pi(e, t);
	if (e === "trading" && a === "龙门币") return gi((i.tradeOrdersByLevel[n] ?? i.tradeOrdersByLevel[1] ?? []).map((e) => ({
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
	let o = j(a, t.sourceMaterial, i);
	if (o) return {
		amountPerHour: o.amount / o.hours,
		materialPerHour: Object.fromEntries(Object.entries(o.materials ?? {}).map(([e, t]) => [k(e), -t / o.hours]))
	};
}
function hi(e, t, n) {
	return Ge(e.layout).filter((e) => e.type === "trading" || e.type === "manufacture").flatMap((r) => e.plans.flatMap((i, a) => {
		let o = Le(e, a, r.type, r.index).assignment, s = pi(r.type, o);
		if (!s || !di(s)) return [];
		let c = t.plans[a]?.facilities.find((e) => e.facility.id === r.id), l = c?.production ? fi(c.production) : mi(r.type, o, r.level, n);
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
function gi(e) {
	let t = e.reduce((e, t) => e + t.probability * t.time, 0);
	if (t <= 0) return;
	let n = e.reduce((e, t) => e + t.probability * t.quantity, 0), r = e.reduce((e, t) => e + (k(t.material ?? "") === "赤金" ? t.probability * (t.amount ?? 0) : 0), 0);
	return {
		amountPerHour: n / t,
		materialPerHour: { 赤金: -r / t }
	};
}
function _i(e, t) {
	let n = t.ruleset ?? A;
	if (e.operators.length === 0) return gi((n.tradeOrdersByLevel[e.level] ?? n.tradeOrdersByLevel[1] ?? []).map((e) => ({
		probability: e.probability,
		quantity: e.gold,
		time: e.hours,
		material: "赤金",
		amount: e.amount
	})));
	let r = ii({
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
	return r ? vi(r) : void 0;
}
function vi(e) {
	return gi(e.orders ?? []);
}
function yi(e, t, n) {
	Object.entries(t).forEach(([t, r]) => {
		ci(e, t, r * n);
	});
}
function bi(e, t, n, r = {}) {
	let i = r.ruleset ? {
		...t,
		ruleset: r.ruleset
	} : t, a = Math.max(0, n.无人机 ?? 0), o = a * 3 / 60, s = e.settings?.lmdDroneStrategy?.trim(), c = si(e), l = r.lmdDroneStrategies ?? oi, u = ui(s || (c ? l[c] ?? "" : ""), i);
	!s && c !== void 0 && u.strategy && u.strategy.level !== c && (u = { error: `${c}级贸易站策略必须以“${c}”开头` });
	let d = hi(e, r.efficiencyResult ?? ii(e, { catalog: i }), i), f = d.some((e) => e.product === "龙门币") && u.strategy ? _i(u.strategy, i) : void 0, p = ai.flatMap((e) => {
		if (e === "龙门币") {
			let t = u.strategy;
			return !f || !t ? [] : [xi("龙门币策略", e, f, a, o)];
		}
		let t = d.find((t) => t.product === e);
		return t ? [xi(t.key, t.product, t, a, o, t.sourceLabel)] : [];
	});
	return {
		dailyDrones: a,
		acceleratedHours: o,
		...u.error ? { strategyError: u.error } : {},
		scenarios: p
	};
}
function xi(e, t, n, r, i, a) {
	let o = { 无人机: -r };
	return ci(o, t, n.amountPerHour * i), yi(o, n.materialPerHour, i), {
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
var Si = [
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
function Ci(e) {
	return typeof e == "object" && !!e && !Array.isArray(e);
}
function wi(e, t, n) {
	return Si.find((r) => r.room === e && r.percentage === n && (r.product === void 0 || r.product === t));
}
function Ti(e, t) {
	let n = Pe(e), r = /* @__PURE__ */ new Map(), i = [];
	return n.plans.forEach((e, n) => {
		let a = /* @__PURE__ */ new Set();
		Object.values(e.rooms).forEach((e) => {
			Array.isArray(e) && e.forEach((e) => {
				Ci(e) && Array.isArray(e.operators) && e.operators.forEach((e) => {
					typeof e == "string" && !le(e) && !(t && fe(e, t)) && a.add(e);
				});
			});
		}), Object.entries(e.rooms).forEach(([e, o]) => {
			Array.isArray(o) && o.forEach((o, s) => {
				if (!Ci(o) || !Array.isArray(o.operators)) return;
				let c = o, l = e, u = c.operators ?? [], d = c.operatorStates, f = {};
				c.operators = u.map((e, o) => {
					let u = wi(l, c.product, e);
					if (u) {
						let t = `${l}|${u.product ?? "*"}|${u.percentage}`, c = r.get(t) ?? 0, p = -1;
						for (let e = 0; e < u.operators.length; e += 1) {
							let t = (c + e) % u.operators.length;
							if (!a.has(u.operators[t])) {
								p = t;
								break;
							}
						}
						if (p < 0) return i.push({
							planIndex: n,
							room: l,
							roomIndex: s,
							slotIndex: o,
							name: e,
							errorMessage: `${O[l]} 中的 ${e} 没有可用的百分比映射干员`
						}), d?.[e] && (f[e] = d[e]), e;
						let m = u.operators[p];
						return r.set(t, (p + 1) % u.operators.length), a.add(m), d?.[e] && (f[m] = d[e]), m;
					}
					if (le(e)) return i.push({
						planIndex: n,
						room: l,
						roomIndex: s,
						slotIndex: o,
						name: e,
						errorMessage: `${O[l]} 中的百分比干员“${e}”没有配置映射`
					}), d?.[e] && (f[e] = d[e]), e;
					if (t && fe(e, t)) {
						let r = _e(e, t).find((e) => !a.has(e));
						return r ? (a.add(r), d?.[e] && (f[r] = d[e]), r) : (i.push({
							planIndex: n,
							room: l,
							roomIndex: s,
							slotIndex: o,
							name: e,
							errorMessage: `${O[l]} 中的术语干员“${e}”没有可用的映射干员`
						}), d?.[e] && (f[e] = d[e]), e);
					}
					return d?.[e] && (f[e] = d[e]), e;
				}), Object.keys(f).length > 0 ? c.operatorStates = f : delete c.operatorStates;
			});
		});
	}), {
		document: n,
		issues: i
	};
}
//#endregion
//#region src/utils/presentation.ts
function Ei(e) {
	let t = Number(e.duration ?? 720);
	return Math.round(t / 60 * 100) / 100;
}
function W(e, t = 2) {
	return e.toLocaleString("zh-CN", {
		maximumFractionDigits: t,
		useGrouping: !1
	});
}
function Di(e) {
	return e < 0 ? `-${W(Math.abs(e))}` : W(e);
}
function Oi(e) {
	return `${e >= 0 ? "+" : ""}${W(e)}`;
}
function ki(e) {
	let t = e.calculation;
	if (!t) return [];
	if (t.type === "tradeGap") {
		let e = [`模式：${t.mode === "max" ? "最大效率" : "积分平均"}`, `差值基数：${W(t.gapBase)} × ${W(t.gapValue / Math.max(t.gapBase, 1))}% = ${W(t.gapValue)}%`];
		return t.mode === "integral" && e.push(`期望单耗时：${W(t.expectedOrderHours ?? 0)} 小时，首件进度：${W(t.firstItemProgress * 100)}%`, `完成订单：${W(t.completedOrders)}，每单净变化：${Oi(-t.decrement)}%${t.orderIncrement > 0 ? `（订单效率补偿 ${Oi(t.orderIncrement)}%）` : ""}`, `整站效率平均：${W(t.averageEfficiency)}%（初始 ${W(t.initialEfficiency)}%）`), t.fallbackReason && e.push(t.fallbackReason === "fixedOrder" ? "固定订单不参与逐单衰减，按最大效率计算" : "没有可用的订单分布，按最大效率计算"), e;
	}
	if (t.type === "stat") {
		let n = t.steps.map((e) => `${Di(e.value)} × ${W(e.endHours - e.startHours)}`).join(" + ");
		return [`逐时段折算：${t.steps.map((e) => `${W(e.startHours)}-${W(e.endHours)} 小时：${Di(e.value)}%`).join("；")}`, t.durationHours > 0 ? `加权平均：(${n}) ÷ ${W(t.durationHours)} = ${Di(e.value)}%` : "加权平均：队列时长为 0，结果为 0%"];
	}
	if (t.type === "workHours") {
		let n = t.durationHours > 0 ? `效率：${W(t.baseValue)}% × ${W(t.activeHours)} ÷ ${W(t.durationHours)} = ${W(e.value)}%` : "效率：队列时长为 0，结果为 0%";
		return [
			`累计工作时长：${W(t.beforeHours)} + ${W(t.durationHours)} = ${W(t.beforeHours + t.durationHours)} 小时（阈值 ${W(t.threshold)} 小时）`,
			`生效时长：max(0, min(${W(t.durationHours)}, ${W(t.beforeHours)} + ${W(t.durationHours)} - ${W(t.threshold)})) = ${W(t.activeHours)} 小时`,
			n
		];
	}
	let n = t.steps.findIndex((e) => e.value >= t.cap), r = n >= 0 ? t.steps.slice(0, n) : t.steps, i = n >= 0 ? t.steps.slice(n).reduce((e, t) => e + t.weight, 0) : 0, a = [...r.map((e) => `${W(e.value)} × ${W(e.weight)}`), ...n >= 0 ? [`${W(t.cap)} × ${W(i)}`] : []].join(" + "), o = t.steps.reduce((e, t) => e + t.value * t.weight, 0), s = t.durationHours > 0 ? o / t.durationHours : 0, c = [
		`累计工作时长：${W(t.beforeHours)} + ${W(t.durationHours)} = ${W(t.beforeHours + t.durationHours)} 小时`,
		`档位公式：min(${W(t.startValue)} + (累计时长 + h - ${W(t.startHours)}) × ${W(t.step)}, ${W(t.cap)})`,
		t.durationHours > 0 ? `加权平均：(${a || "0"}) ÷ ${W(t.durationHours)} = ${W(e.value)}%` : "加权平均：队列时长为 0，结果为 0%"
	];
	if (t.workHours) {
		let n = t.durationHours > 0 ? `效率：${W(s)}% × ${W(t.workHours.activeHours)} ÷ ${W(t.durationHours)} = ${W(e.value)}%` : "效率：队列时长为 0，结果为 0%";
		c.push(`工作时长条件：生效 ${W(t.workHours.activeHours)} 小时 / ${W(t.durationHours)} 小时`, n);
	}
	return c;
}
function Ai(e) {
	return ki(e).map((e) => {
		let t = e.indexOf("：");
		return t < 0 ? { value: e } : {
			label: e.slice(0, t + 1),
			value: e.slice(t + 1).trimStart()
		};
	});
}
function ji(e) {
	return W(e);
}
var Mi = {
	...Ee,
	线索: "线索",
	无人机: "无人机",
	信用: "信用",
	公开招募标签刷新次数: "公开招募标签刷新次数",
	精英材料: "精英材料",
	固源岩: "固源岩",
	装置: "装置"
};
function G(e) {
	let t = k(e);
	return Mi[t] ?? t;
}
function Ni(e) {
	return G(e);
}
function Pi(e) {
	return e?.length ? `更容易获得${e.map((e) => typeof e == "number" ? `线索${e}` : e === "unowned" ? "尚未拥有的线索" : "已经拥有的线索").join("、")}` : "";
}
function Fi(e, t) {
	return t * (e.conversion?.amountPerUnit ?? 1);
}
function Ii(e) {
	return e.kind === "base" ? "基础消耗速度" : e.kind === "controlWorkers" ? `控制中枢干员减耗（${e.count ?? 0}人）` : e.kind === "facilityWorkers" ? `同设施干员减耗（${e.count ?? 0}人）` : `${[e.operator, e.skill].filter(Boolean).join(" · ") || "技能"}${e.stat === "moodRecover" ? "恢复" : "消耗"}`;
}
function Li(e) {
	let [t, ...n] = e.rateDetails;
	return t ? `${W(t.value)}${n.map((e) => ` ${e.value >= 0 ? "+" : "-"} ${W(Math.abs(e.value))}`).join("")} = ${W(e.costRate)}/小时` : `0 = ${W(e.costRate)}/小时`;
}
var Ri = {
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
}, zi = /* @__PURE__ */ new Set([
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
function Bi(e) {
	return Ri[e] ?? "其他效果";
}
function Vi(e, t) {
	return `${Oi(t)}${zi.has(e) ? "%" : ""}`;
}
function Hi(e) {
	return zi.has(e) ? "%" : "";
}
function Ui(e, t = !1) {
	let n = e.baseMaterialPerHour ?? e.materialPerHour ?? {}, r = t ? e.effectiveMaterialPerHour ?? e.materialPerHour ?? {} : e.materialPerHour ?? {};
	return [.../* @__PURE__ */ new Set([...Object.keys(n), ...Object.keys(r)])].map((e) => ({
		material: e,
		amount: r[e] ?? 0,
		baseAmount: n[e] ?? 0
	})).filter(({ amount: e, baseAmount: t }) => Math.abs(e) > 1e-6 || Math.abs(t) > 1e-6);
}
function Wi(e) {
	return `${W(e)} 小时`;
}
function Gi(e) {
	return e.overflowed === void 0 ? "未启用容量模拟" : e.overflowed ? "计划内会爆仓" : "计划内不爆仓";
}
//#endregion
//#region src/utils/resultPresentation.ts
function Ki(e, t) {
	return e.moods.filter((e) => e.working && (e.facilityId === t.facility.id || t.facility.type === "power" && e.facility === "power"));
}
function qi(e) {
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
			moods: Ki(e, n),
			droneAccelerations: e.droneAccelerations.filter((e) => e.facilityId === n.facility.id)
		})), i = e.moods.filter((e) => e.facility === "control" && e.working), a = r.findIndex(({ facility: e }) => e?.facility.type === "recycle");
		return r.splice(a >= 0 ? a + 1 : r.length, 0, ...n), i.length > 0 ? [{
			plan: e,
			planIndex: t,
			moods: i
		}, ...r] : r;
	});
}
function Ji(e, t, n = {}) {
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
function Yi(e) {
	return {
		name: e.name,
		probability: e.probability,
		quantity: e.quantity,
		time: e.time,
		...e.material === void 0 ? {} : { material: e.material },
		...e.amount === void 0 ? {} : { amount: e.amount }
	};
}
function Xi(e, t, n) {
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
function Zi(e, t) {
	t.forEach((t) => {
		let n = e.find((e) => e.material === t.material);
		n ? (n.baseAmountPerHour += t.baseAmountPerHour, n.dailyAmount += t.dailyAmount, n.queueTotal += t.queueTotal) : e.push({ ...t });
	});
}
function Qi(e, t, n = {}) {
	return e.dailyHours <= 0 ? [] : e.plans.map((r, i) => {
		let a = /* @__PURE__ */ new Map(), o = {};
		return r.facilities.forEach((t) => {
			let i = t.production;
			if (!i) return;
			qt(o, i, r.durationHours);
			let s = i.baseAmountPerHour, c = i.amountPerHour, l = i.effectiveAmountPerHour ?? c, u = Xi(i, r.durationHours, e.dailyHours), d = a.get(i.product) ?? {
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
			Zi(d.materials, u), d.baseEfficiency += t.baseEfficiency, d.totalEfficiency += t.efficiency, d.baseOutputPerHour += s, d.totalOutputPerHour += c, d.selectedOutputPerHour += l, d.queueTotal += l * r.durationHours, d.facilities.push({
				label: n.facilityLabel?.(t) ?? `${O[t.facility.type]} ${t.facility.index + 1}`,
				baseEfficiency: t.baseEfficiency,
				totalEfficiency: t.efficiency,
				baseOutputPerHour: s,
				totalOutputPerHour: c,
				selectedOutputPerHour: l,
				materials: u,
				orders: (i.orders ?? []).map((e) => Yi(e))
			}), a.set(i.product, d);
		}), {
			plan: r,
			planIndex: i,
			products: Array.from(a.values()).map((t) => ({
				...t,
				dailyContribution: t.selectedOutputPerHour * r.durationHours * 24 / e.dailyHours
			})),
			sanity: Jt(Object.fromEntries(Object.entries(o).map(([t, n]) => [t, n * 24 / e.dailyHours])), t)
		};
	}).filter((e) => e.products.length > 0);
}
function $i(e) {
	let t = {};
	e.dailyProductions.forEach((n) => {
		e.maaDroneAcceleration?.enabled && n.product === "无人机" || qt(t, n, 24);
	});
	let n = e.dailyOutputs.find((e) => e.product === "信用");
	return n && (t.信用 = n.amountPerDay), t;
}
function ea(e) {
	if (e === "赤金") return {
		factor: 500,
		label: "赤金点数"
	};
	if (e === "中级作战记录") return {
		factor: Bt,
		label: "经验点数"
	};
}
function ta(e, t) {
	return e[t] ?? 0;
}
function na(e, t, n, r, i) {
	let a = ea(e), o = n?.items.find((t) => t.resource === e), s = t[e] ?? r ?? 0, c = a?.label ?? o?.amountUnit ?? G(e), l = s * (a?.factor ?? 1), u = o?.contribution ?? (n?.complete ? 0 : void 0), d = r === void 0 || !a ? void 0 : r * a.factor;
	return {
		product: e,
		...i === void 0 ? {} : { sourceFacility: i },
		...r === void 0 ? {} : { grossAmount: r },
		...d === void 0 ? {} : { grossPoints: d },
		...a ? { grossPointsLabel: a.label } : {},
		netAmount: l,
		netResourceAmount: s,
		netUnit: c,
		...u === void 0 ? {} : { netContribution: u },
		showNet: r === void 0 || Math.abs(s - r) > 1e-6
	};
}
function ra(e, t, n, r = {}) {
	let i = e.dailyOutputs.filter((e) => e.kind === "production"), a = new Set(i.map((e) => e.product));
	return [...i.map((e) => na(e.product, t, n, e.amountPerDay, r.sourceFacilityForProduct?.(e.product))), ...e.dailyOutputs.filter((e) => e.kind === "net" && !a.has(e.product)).map((e) => na(e.product, t, n, void 0, r.sourceFacilityForProduct?.(e.product)))];
}
function ia(e, t) {
	Object.entries(t).forEach(([t, n]) => {
		if (n !== void 0) {
			let r = e;
			r[t] = (r[t] ?? 0) + n;
		}
	});
}
function aa(e, t) {
	let n = { ...t }, r = e.maaDroneAcceleration;
	return !r?.enabled || e.dailyHours <= 0 || r.details.forEach((t) => {
		ia(n, {
			[t.product]: -t.extraAmount * 24 / e.dailyHours,
			...Object.fromEntries(Object.entries(t.extraMaterial).map(([t, n]) => [t, -n * 24 / e.dailyHours]))
		});
	}), n;
}
function oa(e, ...t) {
	let n = /* @__PURE__ */ new Set([e]);
	return t.forEach((e) => {
		Object.entries(e).forEach(([e, t]) => {
			t !== void 0 && Math.abs(t) > 1e-6 && n.add(e);
		});
	}), [...n];
}
function sa(e, t, n, r, i) {
	return r.filter((n) => n !== "无人机" && (n === e || Math.abs(ta(t, n)) > 1e-6)).map((r) => na(r, t, void 0, r === e ? n : void 0, i?.(r)));
}
function ca(e, t, n, r = {}) {
	return e.dailyHours <= 0 ? [] : t.scenarios.map((t) => {
		let i = e.dailyProductions.find((e) => e.product === t.product), a = i ? (i.effectiveAmountPerDay ?? i.amountPerDay) - (e.maaDroneAcceleration?.details.filter((e) => e.product === t.product).reduce((t, n) => t + n.extraAmount * 24 / e.dailyHours, 0) ?? 0) : 0, o = aa(e, n);
		ia(o, t.extraFlow);
		let s = oa(t.product, t.extraFlow), c = ta(t.extraFlow, t.product);
		return {
			scenario: t,
			views: [{
				key: "extra",
				label: "无人机额外产出与消耗",
				cards: sa(t.product, t.extraFlow, c, s, r.sourceFacilityForProduct)
			}, {
				key: "accelerated",
				label: "全部无人机加速后",
				cards: sa(t.product, o, a + c, s, r.sourceFacilityForProduct)
			}]
		};
	});
}
function la(e, t) {
	let n = (e) => e.basePointDetails.filter((e) => !t || t.has(e.term));
	return e.plans.some((e) => n(e).length > 0) ? e.plans.map((e, t) => ({
		plan: e,
		planIndex: t,
		points: n(e)
	})) : [];
}
function ua(e) {
	let t = e.maaDroneAcceleration?.details ?? [], n = e.maaDroneAcceleration?.candidates ?? [];
	return e.plans.map((e, r) => ({
		plan: e,
		planIndex: r,
		details: t.filter((e) => e.planIndex === r),
		candidates: n.filter((e) => e.planIndex === r)
	}));
}
function da(e, t) {
	let { facility: n } = e;
	if (n.type === "power") return O[n.type];
	let r = t.filter((e) => e.type === n.type).length;
	return `${O[n.type]}${r > 1 ? ` ${n.index + 1}` : ""}`;
}
function fa(e, t) {
	let n = [e.operator, e.skill].filter(Boolean).join(" · "), r = O[e.facility] ?? e.facility;
	return e.kind === "convert" && e.from ? `${n}（${r}，由${t[e.from]?.name ?? e.from} × ${W(e.rate ?? 0)}派生）` : `${n}（${r}）`;
}
function pa(e, t) {
	return t[e]?.name ?? e;
}
function ma(e, t) {
	return !e.inherited || e.inheritedFromPlanIndex === void 0 ? "" : `继承自 ${t[e.inheritedFromPlanIndex]?.name || `队列${e.inheritedFromPlanIndex + 1}`}`;
}
function ha(e, t) {
	return e === "信用" ? "meeting" : t.dailyFacilities.find((t) => t.production?.product === e)?.facility.type;
}
function ga(e, t) {
	let n = t.dailyAmounts ?? $i(e), r = Jt(n, t.sanityValues), i = qi(e), a = {
		sourceFacilityForProduct: t.sourceFacilityForProduct,
		facilityLabel: t.facilityLabel
	};
	return {
		calculationSteps: i,
		calculationStepGroups: Ji(e, i, a),
		dailyOutputQueueDetails: Qi(e, t.sanityValues, a),
		dailySanityAmounts: n,
		dailySanityResult: r,
		dailyOutputCards: ra(e, n, r, a),
		droneScenarioDisplays: t.droneAcceleration ? ca(e, t.droneAcceleration, n, a) : [],
		basePointQueueDetails: la(e, t.visibleBasePointTerms),
		maaDroneQueueDetails: ua(e)
	};
}
//#endregion
//#region src/utils/notices.ts
var _a = [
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
function va(e) {
	let t = [], n = e.document, r = n?.layout?.reduce((e, t) => {
		let n = Ne(t.type, t.level);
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
	let i = n ? Se(n) : void 0;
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
		let r = Me(n, e.catalog?.terms ?? {}).map(({ planIndex: e, name: t, locations: r }) => `${n.plans[e]?.name?.trim() || `队列${e + 1}`}：${t}（${r.join("、")}）`);
		r.length > 0 && t.push({
			code: "duplicate-operator",
			level: "warning",
			message: "同一队列存在重复干员",
			details: r
		});
		let i = Ti(n, e.catalog).issues;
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
	let l = a.plans.flatMap((e, t) => e.moodWarnings.map((n) => `${e.name || `队列${t + 1}`} · ${O[n.facility]} ${n.facilityIndex + 1} · ${n.operator}：上一队列结束心情 ${W(n.previousEnd)}，当前手动设置为 ${W(n.configuredStart)}`));
	l.length > 0 && t.push({
		code: "mood-inheritance",
		level: "warning",
		message: "发现心情继承异常",
		details: l
	});
	let u = a.plans.flatMap((e, t) => e.moods.filter((e) => Re.includes(e.facility)).flatMap((n) => {
		let r = `${e.name || `队列${t + 1}`} · ${O[n.facility]} ${n.facilityIndex + 1} · ${n.operator}`;
		return n.start <= 1e-6 ? [`${r}：整轮心情为 0，未实际工作`] : n.end <= 1e-6 ? [`${r}：工作后心情从 ${W(n.start)} 降至 0`] : [];
	}));
	u.length > 0 && t.push({
		code: "mood-work-zero",
		level: "warning",
		message: "有干员心情为 0",
		details: u
	});
	let d = a.plans.flatMap((e, t) => e.autoRestWarnings.map((n) => {
		let r = n.facilityIndex === void 0 ? "" : ` · 宿舍 ${n.facilityIndex + 1}`, i = n.reason === "no-space" ? `休整前心情 ${W(n.startMood)}` : `休整后心情 ${W(n.endMood)}，低于下次工作预期 ${W(n.expectedMood)}（休整前 ${W(n.startMood)}）`;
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
		let a = r.facility.type === "power" ? e.moods.filter((e) => e.facility === "power").map((e) => e.operator) : e.moods.filter((e) => e.facilityId === r.facility.id).map((e) => e.operator), o = i.breachTime <= 0 ? "将立即爆仓" : `将在工作 ${Wi(i.breachTime)}后爆仓`;
		return [`${e.name || `队列${t + 1}`} · ${da(r, n?.layout ?? [])} · ${a.join("、") || "无干员"}：${o}`];
	}));
	return m.length > 0 && t.push({
		code: "overflow-risk",
		level: "info",
		message: "发现爆仓风险",
		details: m
	}), t;
}
function ya(e) {
	let t = e.plans.flatMap((t, n) => Ce.flatMap((r) => {
		let i = t.rooms[r];
		if (!Array.isArray(i)) return [];
		let a = e.layout.filter((e) => e.type === r).length;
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
var ba = "net", xa = "sanity", Sa = "sanity-missing", Ca = "points";
function wa(e) {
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
function Ta(e) {
	return e.signed === !0 ? Oi(e.value) : W(e.value);
}
function K(e, t = Ta) {
	let n = e.raws;
	return n === void 0 || n.length === 0 ? e.template : e.template.replace(/\{(\d+)\}/g, (e, r) => {
		let i = n[Number(r)];
		return i === void 0 ? e : t(i, Number(r));
	});
}
function q(...e) {
	return wa(e);
}
function J(e) {
	return { template: e };
}
function Y(e, t = "number") {
	return wa([{
		value: e,
		format: t
	}]);
}
function X(e, t, n) {
	return wa([{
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
function Ea(e, t, n = Ca) {
	let r = ea(t);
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
function Da(e, t, n, r, i = {}) {
	let a = ea(t);
	if (a === void 0) return;
	let o = n ?? Ca, s = i.unitSuffix ?? "", c = i.prefix ?? "";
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
	let o = Da(e, t, n, r, a);
	return o === void 0 ? i : q(...o);
}
function $(e, t, n) {
	return {
		key: e,
		...t === void 0 ? {} : { label: t },
		value: n
	};
}
function Oa(e, t, n, r) {
	return {
		key: e,
		...t === void 0 ? {} : { label: t },
		rows: n,
		...r === void 0 ? {} : { sections: r }
	};
}
function ka(e, t) {
	return e.name || `队列${t + 1}`;
}
function Aa(e) {
	return q(" · ", Z(e, "number"), " 小时");
}
function ja(e, t) {
	let n = e.facility;
	return n ? ma(n, t.plans) : "";
}
function Ma(e, t) {
	return q(" · ", Z(t.durationHours, "number"), " 小时", ...e.inheritedLabel ? ["· ", e.inheritedLabel] : []);
}
function Na(e, t, n, r = Ca) {
	let i = [], a = ea(e.product);
	if (e.showNet) {
		let t = r;
		if (a === void 0) i.push({
			key: ba,
			value: q("净收入 ", Z(e.netAmount, "signed"), ` ${e.netUnit}`)
		});
		else if (t === "both") i.push({
			key: ba,
			value: q("净收入 ", Z(e.netResourceAmount, "signed"), "（", Z(e.netAmount, "signed"), "）")
		});
		else if (e.grossAmount !== void 0) {
			let n = t === "raw", r = n ? G(e.product) : a.label;
			i.push({
				key: ba,
				value: q("净收入 ", Z(n ? e.netResourceAmount : e.netAmount, "signed"), ` ${r}`)
			});
		}
	}
	return i.push(...t), n && i.push(e.netContribution === void 0 ? {
		key: Sa,
		value: J("未计入")
	} : {
		key: xa,
		value: q(Z(e.netContribution, "signed"), " 理智")
	}), i;
}
function Pa(e, t, n, r = [], i = Ca) {
	let a = t.grossAmount, o = a ?? t.netResourceAmount, s = ea(t.product), c = a === void 0 ? "signed" : "number", l = i === "points" ? s?.label : i === "raw" && s !== void 0 ? t.product : void 0, u = i === "points" && s ? o * s.factor : o, d = i === "both" && s ? q(Z(o, c), "（", Z(o * s.factor, c), "）") : Y(u, c);
	return {
		key: e,
		product: t.product,
		...t.sourceFacility === void 0 ? {} : { sourceFacility: t.sourceFacility },
		main: d,
		...l === void 0 ? {} : { mainUnit: l },
		lines: Na(t, r, n, i)
	};
}
function Fa(e, t) {
	let n = e.dailyHours > 0 ? t.dailyAmounts ?? $i(e) : void 0, r = n ? Jt(n, t.sanityValues) : void 0, i = n && r ? ra(e, n, r, { sourceFacilityForProduct: t.sourceFacilityForProduct }) : [];
	return {
		key: "daily-output",
		label: "每日产出",
		cycleHours: q(Z(e.dailyHours, "number"), " 小时"),
		tiles: i.map((e) => Pa(`daily-${e.product}`, e, !0, [], t.resourceAmountDisplayMode)),
		...r ? { totalTile: {
			key: "daily-sanity-total",
			product: "理智",
			main: Y(r.total, "signed"),
			lines: []
		} } : {},
		empty: "当前排班没有可统计的产出",
		...r && !r.complete ? { warning: `总理智不完整：未设置${r.missing.join("、")}价值` } : {}
	};
}
function Ia(e) {
	return {
		label: "无人机使用策略",
		inputLabel: "本排班表专用策略（可选）",
		placeholder: "留空时按通用设置自动选择",
		hint: "输入一行：贸易站等级，后接干员；干员名末尾的 0、1、2 表示精 0、精 1、精 2。留空时按通用设置中的最低贸易站等级自动选择。",
		empty: "未设置有效的龙门币贸易站策略",
		...e.droneAcceleration?.strategyError === void 0 ? {} : { strategyError: e.droneAcceleration.strategyError }
	};
}
function La(e, t) {
	let n = t.droneAcceleration;
	return n ? ca(e, n, t.dailyAmounts ?? $i(e), { sourceFacilityForProduct: t.sourceFacilityForProduct }).map((e) => {
		let n = e.scenario, r = t.resourceAmountDisplayMode ?? Ca, i = ea(n.product), a = r === "both" && i !== void 0 ? q("基础 ", Z(n.baseAmountPerHour, "number"), "/小时（", Z(n.baseAmountPerHour * i.factor, "number"), "）") : Q(n.baseAmountPerHour, n.product, r, "number", q("基础 ", Z(n.baseAmountPerHour, "number"), "/小时"), {
			unitSuffix: "/小时",
			prefix: "基础 "
		});
		return {
			key: n.key,
			title: J(G(n.product)),
			meta: q(Z(n.droneAmount, "number"), "架 · ", Z(n.acceleratedHours, "number"), "小时"),
			baseRate: a,
			views: e.views.map((e) => ({
				key: e.key,
				label: e.label,
				tiles: e.cards.map((n) => Pa(`${e.key}-${n.product}`, n, !1, [], t.resourceAmountDisplayMode))
			}))
		};
	}) : [];
}
function Ra(e, t, n) {
	return Object.entries(e.extraMaterial).map(([e, r]) => $(`${t}-material-${e}`, J("无人机额外材料"), Q(r, e, n, "signed", q(G(e), " ", Z(r, "signed")), { resourceFirst: !0 })));
}
function za(e, t) {
	return e.overflowed ? [$(`${t}-overflow`, J("无人机爆仓"), q("超出 ", Z(e.overflowAmount, "number"), "架"))] : [];
}
function Ba(e, t, n) {
	return [
		$(`${t}-base`, J("基础速率"), Q(e.baseAmountPerHour, e.product, n, "number", X(e.baseAmountPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
		$(`${t}-amount`, J("消耗无人机"), q(Z(e.droneAmount, "number"), "架")),
		$(`${t}-hours`, J("加速时长"), q(Z(e.acceleratedHours, "number"), "小时")),
		$(`${t}-extra`, J("无人机额外产出"), Q(e.extraAmount, e.product, n, "number", Y(e.extraAmount, "number"))),
		...Ra(e, t, n),
		...za(e, t)
	];
}
function Va(e, t, n) {
	return t.flatMap((t) => {
		let r = `drone-${t.facilityId}-${t.order}`, i = e.plans[t.sourcePlanIndex];
		return [
			$(`${r}-room`, J("设施"), J(`${O[t.room]}${t.facilityIndex + 1}`)),
			$(`${r}-order`, J("加速时机"), J(t.order === "pre" ? "换班前" : "换班后")),
			$(`${r}-source`, J("来源队列"), J(i ? ka(i, t.sourcePlanIndex) : `队列${t.sourcePlanIndex + 1}`)),
			$(`${r}-product`, J("产物"), J(G(t.product))),
			...Ba(t, r, n)
		];
	});
}
function Ha(e, t) {
	return e.flatMap((e) => {
		let n = `facility-drone-${e.facilityId}-${e.order}`;
		return [
			$(`${n}-order`, J("加速时机"), J(e.order === "pre" ? "换班前" : "换班后")),
			$(`${n}-product`, J("加速产物"), J(G(e.product))),
			...Ba(e, n, t)
		];
	});
}
function Ua(e, t) {
	let n = e.maaDroneAcceleration;
	if (!n?.enabled) return;
	let r = ua(e).map((n) => {
		let r = n.candidates.filter((e) => !e.accelerated), i = [];
		return n.details.length && i.push(Oa(`maa-${n.planIndex}-details`, void 0, Va(e, n.details, t))), r.length && i.push({
			key: `maa-${n.planIndex}-others`,
			label: "其他设施加速收益",
			rows: [],
			entries: r.map((e) => ({
				key: `candidate-${e.facilityId}`,
				rows: [],
				cells: [
					J(`${O[e.room]}${e.facilityIndex + 1}`),
					J(G(e.product)),
					Q(e.baseAmountPerHour, e.product, t, "number", q("基础 ", Z(e.baseAmountPerHour, "number"), "/小时"), {
						unitSuffix: "/小时",
						prefix: "基础 "
					}),
					q("额外 ", ...Da(e.extraAmount, e.product, t, "number") ?? [Z(e.extraAmount, "number")], ...Object.entries(e.extraMaterial).flatMap(([e, n]) => [" · ", ...Da(n, e, t, "signed", { resourceFirst: !0 }) ?? [
						G(e),
						" ",
						Z(n, "signed")
					]]))
				]
			}))
		}), {
			key: `maa-${n.planIndex}`,
			title: J(ka(n.plan, n.planIndex)),
			subtitle: Aa(n.plan.durationHours),
			...n.candidates.length ? { badge: J(`${n.candidates.length} 项`) } : {},
			sections: i,
			...n.details.length ? {} : { empty: "当前队列未设置无人机加速" }
		};
	});
	return {
		key: "maa-drone-acceleration",
		label: "MAA 换班式无人机加速",
		hint: q("消耗 ", Z(n.usedDrones, "number"), " 架"),
		cards: r
	};
}
function Wa(e, t, n, r = {}) {
	let i = r.includeBaseRate ?? !0, a = r.includeMaterialLabel === !1 ? "" : "材料消耗 · ";
	return t.flatMap((t) => {
		let r = G(t.material);
		return [
			...i ? [$(`${e}-${t.material}-base`, J(`${a}基础速率`), Q(t.baseAmountPerHour, t.material, n, "signed", q(r, " ", Z(t.baseAmountPerHour, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			}))] : [],
			$(`${e}-${t.material}-daily`, J(`${a}队列折算总消耗`), Q(t.dailyAmount, t.material, n, "signed", q(r, " ", Z(t.dailyAmount, "signed"), "/日"), {
				unitSuffix: "/日",
				resourceFirst: !0
			})),
			$(`${e}-${t.material}-total`, J(`${a}队列时长总消耗`), Q(t.queueTotal, t.material, n, "signed", q(r, " ", Z(t.queueTotal, "signed")), { resourceFirst: !0 }))
		];
	});
}
function Ga(e, t) {
	return e.orders.map((n) => $(`${e.label}-order-${n.name}-name`, q(`订单摘要 · ${n.name} · `, Z(n.probability * 100, "number"), "%"), q(Z(n.quantity), " / ", Z(n.time, "number"), " 小时", ...n.material ? [" · ", ...Ea(n.amount ?? 0, n.material, t) ?? [
		G(n.material),
		" × ",
		Z(n.amount ?? 0)
	]] : [])));
}
function Ka(e, t) {
	let n = [
		$(`${e.product}-efficiency`, J("总效率"), X(e.totalEfficiency, "number", "%")),
		$(`${e.product}-total-output`, J("总产出速率"), Q(e.totalOutputPerHour, e.product, t, "number", X(e.totalOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
		$(`${e.product}-daily`, J("队列折算总产出"), Q(e.dailyContribution, e.product, t, "number", q(Z(e.dailyContribution, "number"), "/日"), { unitSuffix: "/日" })),
		$(`${e.product}-queue-total`, J("队列时长总产出"), Q(e.queueTotal, e.product, t, "number", Y(e.queueTotal, "number")))
	], r = [];
	return e.materials.length && r.push({
		key: `${e.product}-materials`,
		label: "材料消耗合计",
		rows: Wa(`${e.product}-material`, e.materials, t, {
			includeBaseRate: !1,
			includeMaterialLabel: !1
		})
	}), e.facilities.length && r.push({
		key: `${e.product}-facilities`,
		label: "设施明细",
		rows: [],
		entries: e.facilities.map((n) => ({
			key: `${e.product}-${n.label}`,
			title: J(n.label),
			rows: [
				$(`${n.label}-eff`, J("整体效率"), X(n.totalEfficiency, "number", "%")),
				$(`${n.label}-base`, J("基础产出速率"), Q(n.baseOutputPerHour, e.product, t, "number", X(n.baseOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
				$(`${n.label}-total`, J("实际产出速率"), Q(n.totalOutputPerHour, e.product, t, "number", X(n.totalOutputPerHour, "number", "/小时"), { unitSuffix: "/小时" })),
				...Wa(`${n.label}-material`, n.materials, t),
				...Ga(n, t)
			]
		}))
	}), {
		key: `product-${e.product}`,
		label: G(e.product),
		rows: n,
		...r.length ? { sections: r } : {}
	};
}
function qa(e, t) {
	let n = e.sanity.items.map((e) => ({
		key: `sanity-${e.resource}`,
		label: Q(e.amount / (ea(e.resource)?.factor ?? 1), e.resource, t, "signed", q(e.label, " · ", Z(e.amount, "signed"), " ", e.amountUnit, "/日"), {
			unitSuffix: "/日",
			resourceFirst: !0
		}),
		...e.contribution === void 0 ? { value: J("未计入") } : { value: q(Z(e.contribution, "signed"), " 理智") }
	}));
	return n.push({
		key: "sanity-total",
		label: J(e.sanity.complete ? "队列等效理智合计" : "队列等效理智合计（部分）"),
		value: q(Z(e.sanity.total, "signed"), "理智/日")
	}), {
		key: "queue-sanity",
		label: "队列等效理智",
		rows: n
	};
}
function Ja(e, t) {
	let n = Qi(e, t.sanityValues, t.facilityLabel ? { facilityLabel: t.facilityLabel } : {});
	if (n.length) return {
		key: "daily-output-breakdown",
		label: "队列计算明细",
		hint: J("按队列时长折算到每日产出"),
		cards: n.map((e) => ({
			key: `daily-output-${e.planIndex}`,
			title: J(ka(e.plan, e.planIndex)),
			subtitle: Aa(e.plan.durationHours),
			badge: J(`${e.products.length} 种产物`),
			sections: [...e.products.map((e) => Ka(e, t.resourceAmountDisplayMode)), qa(e, t.resourceAmountDisplayMode)]
		}))
	};
}
function Ya(e, t) {
	let n = la(e, t.visibleBasePointTerms);
	if (n.length) return {
		key: "base-points",
		label: "基地点数",
		columns: n.map((e) => ({
			key: `base-points-${e.planIndex}`,
			title: J(ka(e.plan, e.planIndex)),
			subtitle: Aa(e.plan.durationHours),
			points: e.points.map((e) => ({
				key: e.term,
				name: J(t.basePointLabel?.(e.term) ?? pa(e.term, {})),
				value: Y(e.value),
				sources: e.sources.map((n, r) => ({
					key: `${e.term}-${n.operator}-${n.kind}-${r}`,
					label: J(t.basePointSource?.(n) ?? fa(n, {})),
					value: Y(n.value, "signed")
				}))
			})),
			empty: "当前队列无基地点数"
		}))
	};
}
function Xa(e) {
	return {
		key: "skill-details",
		label: "生效技能明细",
		rows: [],
		entries: e.map((e, t) => {
			let n = Hi(e.stat);
			return {
				key: `skill-${e.operator}-${e.skill ?? "skill"}-${e.stat}-${t}`,
				title: q(e.operator, ...e.skill ? [" · ", e.skill] : []),
				value: q(`${Bi(e.stat)} `, Z(e.value, "signed"), n),
				rows: Ai(e).map((e, t) => ({
					key: `calculation-${t}`,
					...e.label ? { label: J(e.label) } : {},
					value: J(e.value)
				}))
			};
		})
	};
}
function Za(e, t) {
	return {
		key: "moods",
		label: "干员心情消耗步骤",
		rows: [],
		entries: e.map((e) => {
			let n = e.rateDetails.map((e, t) => ({
				key: `mood-rate-${e.kind}-${t}`,
				label: J(Ii(e)),
				value: X(e.value, "signed", "/小时")
			}));
			return n.push($("mood-cost-rate", J("消耗速度"), J(Li(e))), $("mood-calculation", J("计算过程"), q(`${W(e.start)} - ${W(e.costRate)} × ${W(t.durationHours)} = ${W(e.end)}`)), $("mood-end", J("剩余心情"), Y(e.end))), {
				key: `mood-${e.facilityId}-${e.slotIndex}-${e.operator}`,
				title: J(e.operator),
				rows: n
			};
		})
	};
}
function Qa(e, t = !1, n = !1) {
	return `${{
		shared: "群体恢复",
		self: n ? "固定恢复" : "自身恢复",
		single: "单体恢复",
		spread: t ? "特定恢复 · 均摊总量" : "特定恢复 · 均摊",
		specific: "特定恢复"
	}[e.distribution]}${e.skill ? ` · ${e.skill}` : ""}`;
}
function $a(e) {
	return e.maxGroup === "dormRec-overall" ? "shared" : e.subjects === "single" ? "single" : e.subjects === "spread" ? "spread" : e.scope === "self" ? "self" : e.scope === "op" || e.op !== void 0 || e.moodBelow !== void 0 || e.scopeGroup !== void 0 ? "specific" : "shared";
}
function eo(e, t, n) {
	return {
		key: "dormitory-recovery",
		rows: [],
		sections: e.slice().sort((e, t) => e.facilityIndex - t.facilityIndex).map((e) => {
			let r = `宿舍 ${e.facilityIndex + 1}`, i = new Set(e.operators.filter((e) => e.automaticRest).map((e) => e.operator)), a = [$(`dormitory-${e.facilityId}-base-recovery-rate`, J("基础恢复速度"), X(e.baseRate, "number", " 心情/小时"))];
			e.contributions.filter((e) => n || !i.has(e.operator)).forEach((t, n) => {
				let r = {
					operator: t.operator,
					...t.skill === void 0 ? {} : { skill: t.skill },
					value: t.value,
					distribution: $a(t)
				};
				a.push($(`dormitory-${e.facilityId}-room-source-${n}`, J(`${t.operator} · ${Qa(r, !0, e.operators.some((e) => e.operator === t.operator && e.blocksOtherRecovery === !0))}`), X(t.value, "signed", " 心情/小时")));
			});
			let o = e.operators.filter((e) => n || !e.automaticRest).map((n) => {
				let r = [];
				return n.contributions.forEach((e, t) => {
					r.push($(`dormitory-operator-source-${t}`, J(`${e.operator} · ${Qa(e, !1, n.blocksOtherRecovery === !0)}`), X(e.value, "signed", " 心情/小时")));
				}), r.push($("dormitory-operator-final-rate", J("实际恢复速度"), X(n.rate, "number", " 心情/小时"))), n.startMood !== void 0 && n.expectedMood !== void 0 && n.recoveredMood !== void 0 && n.endMood !== void 0 && r.push($("dormitory-operator-start-mood", J("队列开始时心情"), Y(n.startMood)), $("dormitory-operator-recovery-amount", J("队列内恢复量"), X(n.recoveredMood, "number", " 心情")), $("dormitory-operator-end-mood", J("队列结束时心情"), q(`${W(n.endMood)}（目标 ${W(n.expectedMood)}，${W(t.durationHours)} 小时）`))), {
					key: `dormitory-${e.facilityId}-operator-${n.slotIndex}-${n.operator}`,
					title: J(n.operator),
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
function to(e, t) {
	let n = e.production, r = [];
	if (n) {
		r.push($("production-product", J("产物"), J(Ni(n.product)))), n.cluePreferences?.length && r.push($("production-clue", J("线索倾向"), J(Pi(n.cluePreferences)))), r.push($("production-base-rate", J("基础速率"), Q(n.baseAmountPerHour, n.product, t.resourceAmountDisplayMode, "number", X(n.baseAmountPerHour, "number", "/小时"), { unitSuffix: "/小时" })), $("production-rate", J("实际速率"), Q(n.amountPerHour, n.product, t.resourceAmountDisplayMode, "number", X(n.amountPerHour, "number", "/小时"), { unitSuffix: "/小时" })), $("production-item-rate", J("容量消耗速率"), n.itemRate === void 0 ? J("") : Q(n.itemRate, n.product, t.resourceAmountDisplayMode, "number", q(Z(n.itemRate, "number"), "/小时"), { unitSuffix: "/小时" })));
		let i = Ui(n, t.simulateOverflow ?? !1);
		if ((e.facility.type === "trading" || e.facility.type === "manufacture" || e.facility.type === "recycle") && i.length && i.forEach((e, n) => {
			r.push($(`facility-material-${e.material}-${n}-base`, J("基础材料消耗速率"), Q(e.baseAmount, e.material, t.resourceAmountDisplayMode, "signed", q(G(e.material), " ", Z(e.baseAmount, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			})), $(`facility-material-${e.material}-${n}-rate`, J("材料消耗速率"), Q(e.amount, e.material, t.resourceAmountDisplayMode, "signed", q(G(e.material), " ", Z(e.amount, "signed"), "/小时"), {
				unitSuffix: "/小时",
				resourceFirst: !0
			})));
		}), n.conversion) {
			let e = n.conversion;
			r.push($("production-conversion", J("单位折算"), J(`${W(e.amountPerUnit)} ${e.label}/${e.sourceUnit}`)), $("production-conversion-cycle", J("基础周期"), J(`${W(e.baseCycleHours)} 小时/${e.sourceUnit}`)), $("production-conversion-rate", J("折算实际速率"), Q(Fi(n, n.amountPerHour), n.product, t.resourceAmountDisplayMode, "number", X(Fi(n, n.amountPerHour), "number", "/小时"), { unitSuffix: "/小时" })));
		}
		n.orderRule && r.push($("production-order-rule", J("订单规则"), J(n.orderRule)));
	}
	let i = e.capacity;
	i && r.push($("capacity-total", J(i.label), q(Z(i.total, "number"), " ", i.unit, " （基础 ", Z(i.base, "number"), "，技能 ", Z(i.skill, "signed"), "）"))), n?.breachTime !== void 0 && r.push($("production-breach", J("爆仓"), q(`${Gi(n)} · `, Z(n.breachTime, "number"), " 小时")));
	let a = [];
	return i && i.segments.length > 1 && a.push({
		key: "capacity-segments",
		label: "动态容量时间段",
		rows: i.segments.map((e) => ({
			key: `capacity-segment-${e.startHours}-${e.endHours}`,
			label: q(Z(e.startHours, "number"), " 小时 - ", Z(e.endHours, "number"), " 小时"),
			value: q(Z(e.total, "number"), " ", i.unit, " （基础 ", Z(e.base, "number"), "，技能 ", Z(e.skill, "signed"), "）")
		}))
	}), n?.orders?.length && a.push({
		key: "production-orders",
		label: "订单摘要",
		rows: n.orders.map((e, n) => ({
			key: `order-${e.name}-${e.time}-${e.quantity}-${n}`,
			label: q(`${e.name} · `, Z(e.probability * 100, "number"), "%"),
			value: q(Z(e.quantity), " / ", Z(e.time, "number"), " 小时", ...e.material ? [" · ", ...Ea(e.amount ?? 0, e.material, t.resourceAmountDisplayMode) ?? [
				G(e.material),
				" × ",
				Z(e.amount ?? 0)
			]] : [])
		}))
	}), Oa("production-capacity", "产出与容量", r, a);
}
function no(e, t) {
	let n = e.tradeOrdersByLevel[t] ?? e.tradeOrdersByLevel[1] ?? [], r = 0, i = 0, a = 0;
	for (let e of n) r += e.probability * e.gold, i += e.probability * e.amount, a += e.probability * e.hours;
	if (!(a <= 0 || i <= 0)) return {
		lmdPerHour: r / a,
		goldPerHour: i / a
	};
}
function ro(e, t) {
	let n = e.production;
	if (e.facility.type !== "trading" || n?.product !== "龙门币" || n.orderRule === void 0 || n.orderRule === "龙门商法") return [];
	let r = no(t, e.facility.level), i = no(t, 3);
	if (!r || r.lmdPerHour <= 0) return [];
	let a = [$("equivalent-current-trade-efficiency", J("等效当前站贸易效率"), X(n.amountPerHour / r.lmdPerHour * 100, "number", "%"))];
	e.facility.level !== 3 && i !== void 0 && i.lmdPerHour > 0 && a.push($("equivalent-level-three-trade-efficiency", J("等效3级站贸易效率"), X(n.amountPerHour / i.lmdPerHour * 100, "number", "%")));
	let o = t.manufactureRules.赤金;
	if (!o || o.hours <= 0) return a;
	let s = r.lmdPerHour / r.goldPerHour, c = o.amount / o.hours, l = n.amountPerHour / s + (n.materialPerHour?.赤金 ?? 0);
	return c > 0 && l > 1e-6 && a.push($("equivalent-manufacture-efficiency", J("等效制造效率"), X(l / c * 100, "number", "%"))), a;
}
function io(e, t, n) {
	let r = [], i = e.facility;
	return i ? (i.inherited && r.push(Oa("inherited", "继承说明", [$("inherited-note", J("说明"), q("本队列为跳过队列，已继承 ", ma(i, t.plans).replace(/^继承自 /, ""), " 的干员与练度；心情按当前队列重新计算。"))])), r.push(Oa("efficiency-summary", "效率汇总", [
		$("facility-base-efficiency", J("设施效率"), X(i.baseEfficiency, "number", "%")),
		$("facility-mood-efficiency", J("干员心情效率"), X(i.moodEfficiency, "signed", "%")),
		$("facility-skill-efficiency", J("干员技能效率"), X(i.operatorSkillEfficiency, "signed", "%")),
		$("facility-efficiency", J("整体效率"), X(i.efficiency, "number", "%")),
		...ro(i, n.ruleset ?? A)
	])), (i.capacity || i.production) && r.push(to(i, n)), i.details.length && r.push(Xa(i.details)), e.droneAccelerations?.length && r.push(Oa("drone-acceleration", "无人机加速", Ha(e.droneAccelerations, n.resourceAmountDisplayMode))), e.moods.length && r.push(Za(e.moods, e.plan)), r) : (e.dormitoryRecoveries && r.push(eo(e.dormitoryRecoveries, e.plan, n.showAutomaticRestOperators ?? !1)), e.moods.length && r.push(Za(e.moods, e.plan)), r);
}
function ao(e, t, n) {
	let r = e.facility, i = ja(e, t), a = r && !r.details.length && !e.moods.length && !e.droneAccelerations?.length ? "当前设施没有可展开的技能明细" : void 0;
	return {
		key: `step-${e.planIndex}-${r?.facility.id ?? e.dormitory?.id ?? "control"}`,
		planIndex: e.planIndex,
		...r ? { facilityId: r.facility.id } : {},
		facilityLabel: r ? n.facilityLabel?.(r) ?? da(r, t.document.layout) : e.dormitoryRecoveries ? O.dormitory : e.dormitory ? `${O.dormitory} ${e.dormitory.index + 1}` : O.control,
		...e.dormitory ? { facilityId: e.dormitory.id } : {},
		...i ? { inheritedLabel: i } : {},
		...r ? { efficiency: r.efficiency } : {},
		sections: io(e, t, n),
		...a === void 0 ? {} : { emptyNote: a }
	};
}
function oo(e, t) {
	return {
		plans: e.plans.map((e, t) => ({
			planIndex: t,
			name: e.name,
			durationHours: e.durationHours
		})),
		steps: qi(e).map((n) => ao(n, e, t))
	};
}
function so(e) {
	return e.steps.map((t) => {
		let n = e.plans[t.planIndex];
		return {
			key: t.key,
			title: J(`${n?.name ?? ""} · ${t.facilityLabel}`),
			...t.inheritedLabel === void 0 ? {} : { subtitle: q(" · ", t.inheritedLabel) },
			...t.efficiency === void 0 ? {} : { badge: X(t.efficiency, "number", "%") },
			sections: t.sections,
			...t.emptyNote === void 0 ? {} : { emptyNote: t.emptyNote }
		};
	});
}
function co(e) {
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
			badge: J(`${n.length} / ${e.plans.length} 个队列`),
			cards: e.plans.map((e) => {
				let n = r.get(e.planIndex);
				return n === void 0 ? {
					key: `empty-${t}-${e.planIndex}`,
					title: J(e.name),
					subtitle: Aa(e.durationHours),
					sections: [],
					empty: "当前队列无此设施计算数据"
				} : {
					key: n.key,
					title: J(e.name),
					subtitle: Ma(n, e),
					...n.efficiency === void 0 ? {} : { badge: X(n.efficiency, "number", "%") },
					sections: n.sections,
					...n.emptyNote === void 0 ? {} : { emptyNote: n.emptyNote }
				};
			})
		};
	});
}
function lo(e, t) {
	let n = Ua(e, t.resourceAmountDisplayMode), r = Ja(e, t), i = Ya(e, t);
	return {
		dailyOutput: Fa(e, t),
		droneStrategy: Ia(t),
		droneScenarios: La(e, t),
		calculationSteps: {
			label: "计算步骤",
			hint: "展开分区查看详细计算过程",
			...n === void 0 ? {} : { maaDrone: n },
			...r === void 0 ? {} : { dailyOutput: r },
			...i === void 0 ? {} : { basePoints: i },
			facilitySteps: oo(e, t)
		}
	};
}
function uo(e, t = Ta) {
	let n = [], r = (e, r, i, a) => {
		i !== void 0 && n.push({
			level: e,
			key: r,
			...a === void 0 ? {} : { label: a },
			text: K(i, t)
		});
	}, i = (e, a) => {
		for (let o of e) {
			n.push({
				level: a,
				key: o.key,
				...o.label === void 0 ? {} : { label: o.label },
				text: o.label ?? ""
			});
			for (let e of o.rows) r(a + 1, e.key, e.value, e.label === void 0 ? void 0 : K(e.label, t));
			for (let e of o.entries ?? []) {
				r(a + 1, e.key, e.title, e.value === void 0 ? void 0 : K(e.value, t));
				for (let t of e.cells ?? []) r(a + 2, `${e.key}-cell`, t);
				for (let n of e.rows) r(a + 2, n.key, n.value, n.label === void 0 ? void 0 : K(n.label, t));
			}
			i(o.sections ?? [], a + 1);
		}
	}, a = (e, r) => {
		for (let a of e) n.push({
			level: r,
			key: a.key,
			label: K(a.title, t),
			text: [
				K(a.title, t),
				a.subtitle === void 0 ? "" : K(a.subtitle, t),
				a.badge === void 0 ? "" : K(a.badge, t)
			].filter(Boolean).join(" ")
		}), i(a.sections, r + 1);
	};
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
			label: K(i.title, t),
			text: [
				K(i.title, t),
				K(i.meta, t),
				K(i.baseRate, t)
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
		text: [o.maaDrone.label, o.maaDrone.hint === void 0 ? "" : K(o.maaDrone.hint, t)].filter(Boolean).join(" ")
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
				r(3, n.key, n.value, K(n.name, t));
				for (let e of n.sources) r(4, e.key, e.value, K(e.label, t));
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
export { ct as BASE_POINT_TERM_KEYS, Bt as BATTLE_RECORD_EXPERIENCE, oi as DEFAULT_LMD_DRONE_STRATEGIES, A as DEFAULT_RULESET, Ht as DEFAULT_SANITY_SETTINGS, ai as DRONE_ACCELERATABLE_PRODUCTS, zt as DRONE_ACCELERATION_MINUTES, _a as EFFICIENCY_NOTICE_DISPLAY_OPTIONS, M as EPSILON, Ue as ORUNDUM_TRADE_ORDER, Vt as PURE_GOLD_POINTS, Nt as RECYCLE_OUTPUT_PRODUCT, ve as SchedulePeriodError, He as TRADE_ORDER_LIMIT, qt as addProductionFlow, kt as aggregateDaily, Mt as aggregateDailyOutputs, At as aggregateDailyProductions, Se as analyzeSchedulePeriods, aa as baseAmountsWithoutMaaDrones, dt as basePointTermOptions, la as buildBasePointQueueDetails, Ji as buildCalculationStepGroups, qi as buildCalculationSteps, ra as buildDailyOutputCards, Fa as buildDailyOutputDisplay, Qi as buildDailyOutputQueueDetails, $i as buildDailySanityAmounts, ca as buildDroneScenarioDisplays, La as buildDroneScenarioViews, Ia as buildDroneStrategyDisplay, va as buildEfficiencyNotices, Ge as buildFacilities, so as buildFacilityStepCards, co as buildFacilityStepPanes, ya as buildImportedExtraRoomsNotice, ua as buildMaaDroneQueueDetails, lo as buildResultDisplay, ga as buildResultPresentation, bi as calculateDroneAcceleration, ii as calculateEfficiency, Jt as calculateSanityResult, Gt as calculateSanityValues, ie as catalogOperator, P as clampMood, u as cloneProgressionEntries, Pi as cluePreferenceText, ft as compareBasePointDetails, pt as compareBasePointSources, ut as compareBasePointTermOptions, at as completeInferredRooms, Fi as convertedProductionAmount, ne as createEfficiencyCatalog, ge as createSpecialOperatorAvatarLabelResolver, Je as dormitoryAtmosphere, rt as dormitoryLevels, Bi as efficiencyStatLabel, Hi as efficiencyStatUnit, Vi as efficiencyStatValue, Ze as eliteEfficiency, S as entryHasNode, ee as entryUnlocksFacility, It as expectedRecycleOutputPerDraw, qe as facilityBaseEfficiency, We as facilityId, Gi as facilityOverflowLabel, Et as firstItemProgress, b as fixedProgressionNodes, uo as flattenResultDisplay, pa as formatBasePointLabel, fa as formatBasePointSource, Ta as formatDisplayNumber, K as formatDisplayValue, Wi as formatDurationHours, Di as formatEfficiencyNumber, da as formatFacilityResultLabel, ma as formatInheritedSourceLabel, W as formatNumber, ji as formatProduction, E as groupIncludesOperator, ae as groupMembers, wt as hasFlowGoldDisplayOperator, oe as hasGroupMember, _ as highestEliteLevel, st as importPowerSummary, it as inferScheduleLayout, me as isKnownSpecialOperator, le as isPercentageOperator, pe as isSpecialOperator, fe as isTermOperator, j as manufactureRule, Ti as mapSpecialOperators, g as maximumProgressionForFacility, Ye as meetingAtmosphereBonus, Ke as meetingBaseEfficiency, h as minimumProgressionForNodes, Ii as moodRateDetailLabel, Li as moodRateFormula, Ki as moodSnapshotsForFacility, y as nodesForOperator, ki as operatorCalculationLines, Ai as operatorCalculationRows, ui as parseLmdDroneStrategy, l as parseOperatorProgressionImport, wi as percentageMappingFor, ce as percentageOperatorValue, Ei as planDurationHoursValue, Ni as productionLabel, Ui as productionMaterialsForDisplay, c as progressionEntryFromUnknown, d as progressionNodes, x as progressionNodesForFacility, Xe as rarityEfficiency, Rt as recycleOutputItemSanity, Lt as recycleOutputRates, ot as resizeImportedRooms, v as resolveOperatorProgression, G as resourceLabel, ha as resultPresentationSourceFacility, F as roomAssignments, Yt as sanityItemDefinitions, ye as schedulePeriodForRange, D as schedulePeriodMinute, Oi as signedNumber, he as specialOperatorAvatarLabel, _e as specialOperatorTermMembers, Tt as stateOf, ue as termKeysForSpecialOperator };
