import {
  DEMO_ACTIVITY_HISTORY,
  DEMO_AFFILIATES,
  DEMO_CONCIERGE_ORDERS,
  DEMO_COUPONS,
  DEMO_CREATOR_PLANS,
  DEMO_CUSTOM_REQUESTS,
  DEMO_ELEMENTS,
  DEMO_EVENT_TYPES,
  DEMO_GATEWAYS,
  DEMO_GUESTS,
  DEMO_GUEST_WISHES,
  DEMO_INTEGRATIONS,
  DEMO_INVITATIONS,
  DEMO_ORGANIZATIONS,
  DEMO_ORG_MEMBERS,
  DEMO_PAYMENTS,
  DEMO_PAYOUT_PROFILES,
  DEMO_PAYOUT_REQUESTS,
  DEMO_POLICIES,
  DEMO_SITE_SETTINGS,
  DEMO_SUBSCRIPTION_PLANS,
  DEMO_TEMPLATES,
  DEMO_TEMPLATE_PRICING,
  DEMO_TEMPLATE_PURCHASES,
  DEMO_USERS,
  DEMO_USER_CREATOR_SUBSCRIPTIONS,
  DEMO_WHATSAPP_CONTEXT,
} from "./demo-data";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type DynamicValue = any;
type RecordRow = Record<string, DynamicValue>;

const globalForDemo = globalThis as unknown as {
  __demoTables?: Record<string, RecordRow[]>;
};

function clone<T>(val: T): T {
  if (val instanceof Date) return new Date(val.getTime()) as unknown as T;
  if (Array.isArray(val)) return val.map(clone) as unknown as T;
  if (val && typeof val === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = clone(v);
    }
    return out as T;
  }
  return val;
}

function getTables(): Record<string, RecordRow[]> {
  if (!globalForDemo.__demoTables) {
    globalForDemo.__demoTables = {
      user: clone(DEMO_USERS),
      organization: clone(DEMO_ORGANIZATIONS),
      orgMember: clone(DEMO_ORG_MEMBERS),
      template: clone(DEMO_TEMPLATES),
      templatePricing: clone(DEMO_TEMPLATE_PRICING),
      invitation: clone(DEMO_INVITATIONS),
      invitationEvent: [],
      invitationPhoto: [],
      guest: clone(DEMO_GUESTS),
      invitationView: [],
      subscriptionPlan: clone(DEMO_SUBSCRIPTION_PLANS),
      subscription: [],
      payment: clone(DEMO_PAYMENTS),
      paymentGateway: clone(DEMO_GATEWAYS),
      integrationCredential: clone(DEMO_INTEGRATIONS),
      siteSetting: clone(DEMO_SITE_SETTINGS),
      auditLog: [],
      eventTypeConfig: clone(DEMO_EVENT_TYPES),
      creatorPlan: clone(DEMO_CREATOR_PLANS),
      userCreatorSubscription: clone(DEMO_USER_CREATOR_SUBSCRIPTIONS),
      templatePurchase: clone(DEMO_TEMPLATE_PURCHASES),
      templateElement: clone(DEMO_ELEMENTS),
      policy: clone(DEMO_POLICIES),
      coupon: clone(DEMO_COUPONS),
      creatorPayoutProfile: clone(DEMO_PAYOUT_PROFILES),
      guestWish: clone(DEMO_GUEST_WISHES),
      customDesignRequest: clone(DEMO_CUSTOM_REQUESTS),
      designBid: [],
      templateReview: [],
      conciergeServiceOrder: clone(DEMO_CONCIERGE_ORDERS),
      affiliatePartner: clone(DEMO_AFFILIATES),
      affiliateReferral: [],
      copyrightReport: [],
      creatorStrike: [],
      whatsAppContext: clone(DEMO_WHATSAPP_CONTEXT),
      dailyReconciliation: [],
      activityHistory: clone(DEMO_ACTIVITY_HISTORY),
      creatorPayoutRequest: clone(DEMO_PAYOUT_REQUESTS),
    };
  }
  return globalForDemo.__demoTables;
}

function matchesCondition(rowVal: DynamicValue, cond: DynamicValue): boolean {
  if (cond === undefined) return true;
  if (cond === null || typeof cond !== "object" || cond instanceof Date) {
    if (cond instanceof Date && rowVal instanceof Date) {
      return rowVal.getTime() === cond.getTime();
    }
    return rowVal === cond;
  }
  if ("equals" in cond) {
    if (cond.mode === "insensitive" && typeof rowVal === "string" && typeof cond.equals === "string") {
      return rowVal.toLowerCase() === cond.equals.toLowerCase();
    }
    return rowVal === cond.equals;
  }
  if ("not" in cond) return !matchesCondition(rowVal, cond.not);
  if ("in" in cond && Array.isArray(cond.in)) return cond.in.includes(rowVal);
  if ("notIn" in cond && Array.isArray(cond.notIn)) return !cond.notIn.includes(rowVal);
  if ("gte" in cond) return rowVal != null && rowVal >= cond.gte;
  if ("gt" in cond) return rowVal != null && rowVal > cond.gt;
  if ("lte" in cond) return rowVal != null && rowVal <= cond.lte;
  if ("lt" in cond) return rowVal != null && rowVal < cond.lt;
  if ("contains" in cond) {
    return typeof rowVal === "string" && rowVal.toLowerCase().includes(String(cond.contains).toLowerCase());
  }
  if ("startsWith" in cond) {
    return typeof rowVal === "string" && rowVal.toLowerCase().startsWith(String(cond.startsWith).toLowerCase());
  }
  if ("has" in cond) {
    return Array.isArray(rowVal) && rowVal.includes(cond.has);
  }
  return true;
}

function matchesWhere(row: RecordRow, where: RecordRow | undefined, tables: Record<string, RecordRow[]>): boolean {
  if (!where) return true;
  for (const [k, v] of Object.entries(where)) {
    if (v === undefined) continue;
    if (k === "OR" && Array.isArray(v)) {
      if (!v.some((sub) => matchesWhere(row, sub, tables))) return false;
      continue;
    }
    if (k === "AND" && Array.isArray(v)) {
      if (!v.every((sub) => matchesWhere(row, sub, tables))) return false;
      continue;
    }
    if (k === "NOT") {
      const notArr = Array.isArray(v) ? v : [v];
      if (notArr.some((sub) => matchesWhere(row, sub, tables))) return false;
      continue;
    }
    // Nested relation filters (e.g. template: { owner_user_id: ... })
    if (k === "template" && v && typeof v === "object" && row.template_id) {
      const tpl = tables.template.find((t) => t.id === row.template_id);
      if (!tpl || !matchesWhere(tpl, v, tables)) return false;
      continue;
    }
    // Compound unique filters (e.g. invitation_id_slug: { invitation_id, slug })
    if (!(k in row) && v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date)) {
      const subKeys = Object.keys(v);
      if (subKeys.length >= 2 && subKeys.every((sk) => sk in row)) {
        if (!matchesWhere(row, v, tables)) return false;
        continue;
      }
    }
    if (!matchesCondition(row[k], v)) return false;
  }
  return true;
}

function hydrateRow(model: string, row: RecordRow, includeOrSelect: RecordRow | undefined, tables: Record<string, RecordRow[]>): RecordRow {
  const res = clone(row);

  // Hydrate common relations automatically or when requested via include/select
  const inc = includeOrSelect || {};

  if (model === "template") {
    if (inc.pricing) {
      const pWhere = typeof inc.pricing === "object" ? inc.pricing.where : undefined;
      res.pricing = tables.templatePricing
        .filter((p) => p.template_id === row.id && matchesWhere(p, pWhere, tables))
        .sort((a, b) => a.duration_days - b.duration_days);
    }
    if (inc.owner) {
      res.owner = row.owner_user_id
        ? tables.user.find((u) => u.id === row.owner_user_id) || null
        : null;
    }
    if (inc._count) {
      res._count = {
        invitations: tables.invitation.filter((i) => i.template_id === row.id).length,
        purchases: tables.templatePurchase.filter((p) => p.template_id === row.id).length,
      };
    }
  } else if (model === "invitation") {
    if (inc.template) {
      const tpl = tables.template.find((t) => t.id === row.template_id) || tables.template[0];
      res.template = hydrateRow("template", tpl, typeof inc.template === "object" ? inc.template.include : {}, tables);
    }
    if (inc.guests) {
      res.guests = tables.guest.filter((g) => g.invitation_id === row.id);
    }
    if (inc.events) {
      res.events = tables.invitationEvent.filter((e) => e.invitation_id === row.id);
    }
    if (inc.photos) {
      res.photos = tables.invitationPhoto.filter((p) => p.invitation_id === row.id);
    }
    if (inc.wishes) {
      res.wishes = tables.guestWish.filter((w) => w.invitation_id === row.id);
    }
    if (inc.user) {
      res.user = tables.user.find((u) => u.id === row.user_id) || null;
    }
    if (inc._count) {
      res._count = {
        guests: tables.guest.filter((g) => g.invitation_id === row.id).length,
        views: row.view_count || 0,
      };
    }
  } else if (model === "eventTypeConfig") {
    if (inc.children) {
      const cWhere = typeof inc.children === "object" ? inc.children.where : undefined;
      res.children = tables.eventTypeConfig.filter(
        (c) => c.parent_id === row.id && matchesWhere(c, cWhere, tables),
      );
    }
    if (inc.parent) {
      res.parent = row.parent_id ? tables.eventTypeConfig.find((p) => p.id === row.parent_id) || null : null;
    }
  } else if (model === "userCreatorSubscription") {
    if (inc.plan) {
      res.plan = tables.creatorPlan.find((p) => p.id === row.plan_id) || tables.creatorPlan[0];
    }
  } else if (model === "templatePurchase") {
    if (inc.template) {
      res.template = tables.template.find((t) => t.id === row.template_id) || tables.template[0];
    }
    if (inc.buyer) {
      res.buyer = tables.user.find((u) => u.id === row.buyer_user_id) || tables.user[0];
    }
  } else if (model === "orgMember") {
    if (inc.org) {
      res.org = tables.organization.find((o) => o.id === row.org_id) || tables.organization[0];
    }
    if (inc.user) {
      res.user = tables.user.find((u) => u.id === row.user_id) || tables.user[0];
    }
  } else if (model === "templateElement") {
    if (inc.owner) {
      res.owner = row.owner_user_id
        ? tables.user.find((u) => u.id === row.owner_user_id) || null
        : null;
    }
  } else if (model === "payment") {
    if (inc.user) {
      res.user = tables.user.find((u) => u.id === row.user_id) || null;
    }
    if (inc.invitation) {
      res.invitation = row.invitation_id
        ? tables.invitation.find((i) => i.id === row.invitation_id) || null
        : null;
    }
    if (inc.plan) {
      res.plan = row.subscription_plan_id
        ? tables.subscriptionPlan.find((p) => p.id === row.subscription_plan_id) || null
        : null;
    }
    if (inc.org) {
      res.org = row.org_id
        ? tables.organization.find((o) => o.id === row.org_id) || null
        : null;
    }
    if (inc.coupon) {
      res.coupon = row.coupon_id
        ? tables.coupon.find((c) => c.id === row.coupon_id) || null
        : null;
    }
  } else if (model === "activityHistory" || model === "conciergeServiceOrder" || model === "creatorPayoutRequest" || model === "affiliatePartner") {
    if (inc.user) {
      res.user = row.user_id ? tables.user.find((u) => u.id === row.user_id) || null : null;
    }
    if (inc.referrals && model === "affiliatePartner") {
      res.referrals = tables.affiliateReferral.filter((r) => r.affiliate_id === row.id);
    }
  } else if (model === "customDesignRequest") {
    if (inc.host) {
      res.host = tables.user.find((u) => u.id === row.host_user_id) || null;
    }
    if (inc.bids) {
      res.bids = tables.designBid.filter((b) => b.request_id === row.id);
    }
  }

  return res;
}

function applyOrderBy(rows: RecordRow[], orderBy: DynamicValue): RecordRow[] {
  if (!orderBy) return rows;
  const list = Array.isArray(orderBy) ? orderBy : [orderBy];
  return [...rows].sort((a, b) => {
    for (const clause of list) {
      if (!clause || typeof clause !== "object") continue;
      for (const [k, dir] of Object.entries(clause)) {
        const av = a[k];
        const bv = b[k];
        if (av === bv) continue;
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = av < bv ? -1 : 1;
        return dir === "desc" ? -cmp : cmp;
      }
    }
    return 0;
  });
}

export function runDemoModelOp(model: string, method: string, args: RecordRow = {}): DynamicValue {
  const tables = getTables();
  const rows = tables[model] || [];

  switch (method) {
    case "findMany": {
      let filtered = rows.filter((r) => matchesWhere(r, args.where, tables));
      if (args.orderBy) filtered = applyOrderBy(filtered, args.orderBy);
      if (typeof args.skip === "number") filtered = filtered.slice(args.skip);
      if (typeof args.take === "number") filtered = filtered.slice(0, args.take);
      return filtered.map((r) => hydrateRow(model, r, args.include || args.select, tables));
    }
    case "findFirst":
    case "findUnique": {
      let filtered = rows.filter((r) => matchesWhere(r, args.where, tables));
      if (args.orderBy) filtered = applyOrderBy(filtered, args.orderBy);
      if (filtered.length === 0) return null;
      return hydrateRow(model, filtered[0], args.include || args.select, tables);
    }
    case "findUniqueOrThrow":
    case "findFirstOrThrow": {
      const filtered = rows.filter((r) => matchesWhere(r, args.where, tables));
      if (filtered.length === 0) throw new Error(`Demo record not found for ${model}`);
      return hydrateRow(model, filtered[0], args.include || args.select, tables);
    }
    case "count": {
      return rows.filter((r) => matchesWhere(r, args.where, tables)).length;
    }
    case "aggregate": {
      const filtered = rows.filter((r) => matchesWhere(r, args.where, tables));
      const out: RecordRow = { _count: filtered.length };
      if (args._sum && typeof args._sum === "object") {
        out._sum = {};
        for (const k of Object.keys(args._sum)) {
          out._sum[k] = filtered.reduce((acc, r) => acc + (Number(r[k]) || 0), 0);
        }
      }
      if (args._max && typeof args._max === "object") {
        out._max = {};
        for (const k of Object.keys(args._max)) {
          const vals = filtered.map((r) => r[k]).filter((v) => v != null);
          out._max[k] = vals.length > 0 ? vals.reduce((a, b) => (a > b ? a : b)) : null;
        }
      }
      if (args._min && typeof args._min === "object") {
        out._min = {};
        for (const k of Object.keys(args._min)) {
          const vals = filtered.map((r) => r[k]).filter((v) => v != null);
          out._min[k] = vals.length > 0 ? vals.reduce((a, b) => (a < b ? a : b)) : null;
        }
      }
      if (args._avg && typeof args._avg === "object") {
        out._avg = {};
        for (const k of Object.keys(args._avg)) {
          const vals = filtered.map((r) => Number(r[k])).filter((v) => Number.isFinite(v));
          out._avg[k] = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
        }
      }
      return out;
    }
    case "create": {
      const data = clone(args.data || {});
      const item: RecordRow = {
        id: data.id || `demo-${model}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        created_at: new Date(),
        updated_at: new Date(),
        ...data,
      };
      if (tables[model]) tables[model].unshift(item);
      return hydrateRow(model, item, args.include || args.select, tables);
    }
    case "update": {
      const idx = rows.findIndex((r) => matchesWhere(r, args.where, tables));
      if (idx === -1) {
        return { id: args.where?.id || `demo-${Date.now()}`, ...args.data };
      }
      const next = { ...rows[idx], ...args.data, updated_at: new Date() };
      // Handle atomic increment/decrement objects cleanly
      for (const [k, v] of Object.entries(args.data || {})) {
        if (v && typeof v === "object" && "increment" in v) {
          next[k] = (Number(rows[idx][k]) || 0) + Number((v as { increment: number }).increment);
        }
      }
      rows[idx] = next;
      return hydrateRow(model, next, args.include || args.select, tables);
    }
    case "updateMany": {
      let count = 0;
      for (let i = 0; i < rows.length; i++) {
        if (matchesWhere(rows[i], args.where, tables)) {
          rows[i] = { ...rows[i], ...args.data, updated_at: new Date() };
          count++;
        }
      }
      return { count };
    }
    case "upsert": {
      const idx = rows.findIndex((r) => matchesWhere(r, args.where, tables));
      if (idx !== -1) {
        rows[idx] = { ...rows[idx], ...(args.update || {}), updated_at: new Date() };
        return hydrateRow(model, rows[idx], args.include || args.select, tables);
      }
      return runDemoModelOp(model, "create", { data: args.create, include: args.include, select: args.select });
    }
    case "delete": {
      const idx = rows.findIndex((r) => matchesWhere(r, args.where, tables));
      if (idx !== -1) {
        const [removed] = rows.splice(idx, 1);
        return removed;
      }
      return { id: args.where?.id };
    }
    case "deleteMany": {
      const before = rows.length;
      if (tables[model]) {
        tables[model] = rows.filter((r) => !matchesWhere(r, args.where, tables));
      }
      return { count: before - (tables[model]?.length || 0) };
    }
    default:
      return null;
  }
}

export function isDatabaseUnavailableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; code?: string; message?: string };
  const msg = String(e.message || "");
  if (e.name === "PrismaClientInitializationError") return true;
  if (e.code === "P1001" || e.code === "P1002" || e.code === "P1003" || e.code === "P2021") return true;
  return (
    msg.includes("Can't reach database server") ||
    msg.includes("Environment variable not found: DATABASE_URL") ||
    msg.includes("ECONNREFUSED") ||
    msg.includes("ENOTFOUND") ||
    msg.includes("ETIMEDOUT") ||
    msg.includes("does not exist in the current database") ||
    msg.includes("Connection terminated unexpectedly")
  );
}

export function isFrontendDemoMode(): boolean {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "true") return true;
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl || dbUrl.trim() === "" || dbUrl.includes("placeholder")) return true;
  return false;
}
