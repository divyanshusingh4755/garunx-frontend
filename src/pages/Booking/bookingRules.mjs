export const label = (v) => typeof v === "string" && v ? v.replaceAll("_", " ").toLowerCase().replace(/^./, c => c.toUpperCase()) : "—";
export const idOf = (v) => typeof v === "string" ? v : v?._id || v?.coordinatorId;
export const date = (v) => v && Number.isFinite(Date.parse(v)) ? new Date(v).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : "—";
export const money = (v, currency = "INR") => typeof v === "number" && Number.isFinite(v) ? new Intl.NumberFormat("en-IN", {style:"currency",currency: /^[A-Z]{3}$/.test(currency) ? currency : "INR"}).format(v) : "—";
export const paid = b => ["PAID","PARTIAL_REFUND","REFUNDED"].includes(b.payment?.status);
const terminal = b => ["COMPLETED","CANCELLED"].includes(b.status);
const active = a => ["PENDING_REPLACEMENT","REPLACEMENT_REQUESTED"].includes(a?.reassignment?.status);
const unstarted = b => !b.execution?.startedAt;
const unsettled = b => b.coordinatorSettlement?.status === "NOT_CREDITED" && !b.coordinatorSettlement?.settledAt && (b.status === "COMPLETED" || !unstarted(b));
export function refundLimit(b) {
  const s = b.coordinatorSettlement;
  const p = b.payment || {};
  if (!Number.isFinite(p.amountPaid) || !Number.isFinite(p.refundAmount ?? 0)) return 0;
  const refunded = p.refundAmount ?? 0;
  const net = s?.status === "CREDITED" ? s.payableAmount - (s.reversedAmount ?? 0) : 0;
  if (!Number.isFinite(net) || net < 0 || refunded < 0) return 0;
  return Math.max(0, Math.round(100 * Math.min(p.amountPaid - refunded - net, net > 0 ? (s.refundApprovedAmount ?? 0) - refunded : Infinity)) / 100);
}
export function bookingActions(b, can, fresh) {
  if (!fresh) return [];
  const a = b.assignment, result = [];
  if (can("booking.status")) {
    if (b.status === "ASSIGNED" && b.payment?.status === "PAID" && unstarted(b) && a?.status === "ACCEPTED" && idOf(a.assignedCoordinatorId) && !a.pendingReschedule && !active(a))
      result.push({kind:"reassign",code:"REASSIGN", title:"Request replacement coordinator",hint:"Current coordinator stays assigned until replacement accepts."});
    if (unstarted(b) && ["PENDING_PAYMENT","CONFIRMED","ASSIGNMENT_PENDING","ASSIGNED","EXPIRED"].includes(b.status))
      result.push({kind:"status",code:"CANCELLED",title:"Cancel booking",hint:"Cancel the booking. Refunds are handled separately."});
    if (b.status === "PENDING_PAYMENT" && b.paymentExpiresAt && Date.parse(b.paymentExpiresAt) <= Date.now())
      result.push({kind:"status",code:"EXPIRED",title:"Reconcile expired checkout",hint:"Backend verifies payment before marking checkout expired."});
    if (b.payment?.status === "PAID" && !a?.assignedCoordinatorId && !a?.pendingReschedule && !active(a) && ["PENDING_PAYMENT","ASSIGNMENT_PENDING","CONFIRMED"].includes(b.status)) {
      const code = b.status === "CONFIRMED" ? "ASSIGNMENT_PENDING" : "CONFIRMED";
      result.push({kind:"status",code,title:code === "CONFIRMED" ? "Return to confirmed" : "Start assignment selection",hint:"Uses verified payment and backend transition rules."});
    }
  }
  if (can("booking.refund") && ["CANCELLED","EXPIRED","COMPLETED"].includes(b.status) && ["PAID","PARTIAL_REFUND"].includes(b.payment?.status) && !unsettled(b) && refundLimit(b)>0)
    result.push({kind:"refund",code:"REFUND",title:"Record wallet refund",hint:"Credits the booking payer’s wallet; this is not a gateway refund.",min:0.01,max:refundLimit(b)});
  return result;
}
export function reviewActions(b, can, fresh, pending) {
  if (!fresh || !paid(b) || pending) return [];
  const r = b.lifecycleReview, s = b.coordinatorSettlement, result = [];
  const add = (code,title,hint,extra={}) => result.push({kind:"review",code,title,hint,...extra});
  if (can("booking.status")) {
    if (!r?.flaggedAt && terminal(b)) add("OPEN_DISPUTE","Open dispute","Flag the terminal booking for support review.");
    if (r?.flaggedAt) {
      if (b.status === "ASSIGNED" && unstarted(b) && b.assignment) add("RESCHEDULE","Reschedule booking","Releases current assignment and returns booking to selection.",{schedule:true});
      if (["ASSIGNED","IN_PROGRESS"].includes(b.status)) add("TERMINATE","Terminate booking","Ends execution and leaves any financial resolution to support.");
      if (b.status === "IN_PROGRESS" && r.reason === "STALLED_EXECUTION" && idOf(b.assignment?.assignedCoordinatorId)) add("RESUME_EXECUTION","Resume execution","Backend rechecks coordinator eligibility.");
      if (terminal(b) && !unsettled(b)) add("CLOSE_REVIEW","Close review","Clear the attention flag after resolution.");
    }
  }
  if (can("booking.refund") && can("finance.refund_read") && r?.flaggedAt && terminal(b) && s && Number.isFinite(b.payment?.amountPaid)) {
    const paidAmount=b.payment.amountPaid, refunded=b.payment.refundAmount??0;
    const net=s.status==="CREDITED" ? s.payableAmount-(s.reversedAmount??0) : 0;
    const finance=(code,title,hint,min,max)=>{if(Number.isFinite(max)&&max>=min) add(code,title,hint,{kind:"finance",min,max:Math.floor((max+1e-8)*100)/100});};
    if ((s.status==="NOT_CREDITED" && !s.settledAt && idOf(s.coordinatorId)) || (s.status==="CREDITED" && s.payableAmount===0 && !s.walletTransactionId))
      finance("APPROVE_SETTLEMENT","Approve settlement","Enter the approved coordinator earning; zero is permitted.",0,Math.min(b.pricing?.coordinatorPayableAmount??NaN,paidAmount-refunded,b.execution?.serviceExecutions?.some(x=>x.status==="COMPLETED") ? Infinity : 0));
    if(s.status==="CREDITED" && s.walletTransactionId && idOf(s.coordinatorId)) finance("REVERSE_SETTLEMENT","Reverse settlement","Debit previously credited earnings. Insufficient funds can leave this pending.",0.01,net);
    if(!unsettled(b)) finance("APPROVE_REFUND","Approve cumulative refund","Total approved refund, including previously refunded amounts. Does not issue a refund.",refunded,paidAmount-net);
  }
  return result;
}
export function actionPayload(action, reason, amount, schedule, flaggedAt) {
  const text=reason.trim();
  if(text.length < (["review","finance"].includes(action.kind)?3:1) || text.length>500) throw new Error("Enter a valid reason (up to 500 characters).");
  const payload={reason:text};
  if(action.kind==="status") payload.status=action.code;
  if(["review","finance"].includes(action.kind)) {
    payload.action=action.code;
    if(action.code!=="OPEN_DISPUTE") {
      if(!flaggedAt) throw new Error("Refresh review details before continuing.");
      payload.expectedFlaggedAt=flaggedAt;
    }
  }
  if(action.min!==undefined) {
    const n=Number(amount);
    if(String(amount).trim()==="" || !Number.isFinite(n) || n<action.min || n>action.max || !Number.isSafeInteger(Math.round(n*100)) || Math.abs(n*100-Math.round(n*100))>1e-6) throw new Error("Enter an amount within the displayed range (up to two decimal places).");
    payload.amount=n;
  }
  if(action.schedule) {
    // The UI explicitly uses Indian Standard Time, independent of browser timezone.
    const d=new Date(schedule+"+05:30");
    if(!schedule || !Number.isFinite(+d) || +d<=Date.now()) throw new Error("Choose a future schedule in IST.");
    payload.scheduledAt=d.toISOString();
  }
  return payload;
}
export const configPayload = c => {
  if(c.minRating==="" || c.minCompletedBookings==="") throw new Error("Enter the rating and completed booking limits.");
  const minRating=Number(c.minRating), minCompletedBookings=Number(c.minCompletedBookings);
  if(!Number.isFinite(minRating)||minRating<0||minRating>5||!Number.isSafeInteger(minCompletedBookings)||minCompletedBookings<0) throw new Error("Rating must be 0–5; completed bookings must be a non-negative integer.");
  return {matchCaste:c.matchCaste,matchGotra:c.matchGotra,minRating,minCompletedBookings,autoAssignmentEnabled:c.autoAssignmentEnabled,sortBy:c.sortBy,sortOrder:c.sortOrder,isActive:c.isActive};
};
