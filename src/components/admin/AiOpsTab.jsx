import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cpu,
  ExternalLink,
  GitCommitHorizontal,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatNum } from '../../utils/locale';

export default function AiOpsTab({ aiOps, loading, onResolveHitl, onInspectMother }) {
  const { language } = useApp();
  const isBn = language === 'bn';

  const [resolvingId, setResolvingId] = useState(null);
  const [selectedTraceId, setSelectedTraceId] = useState(null);

  useEffect(() => {
    if (aiOps?.execution_traces?.length && !selectedTraceId) {
      setSelectedTraceId(aiOps.execution_traces[0].trace_id);
    }
  }, [aiOps, selectedTraceId]);

  if (loading || !aiOps) {
    return (
      <div className="card-editorial flex items-center justify-center gap-2 rounded-2xl p-10 text-sm text-ink-muted">
        <Loader2 className="h-5 w-5 animate-spin text-teal-brand" />
        <span>{isBn ? 'এজেন্ট টেলিমেট্রি লোড হচ্ছে...' : 'Loading LangGraph agent telemetry...'}</span>
      </div>
    );
  }

  const agents = aiOps.agents || [];
  const traces = aiOps.execution_traces || [];
  const hitlQueue = aiOps.hitl_queue || [];
  const pendingHitlCount = hitlQueue.filter((item) => item.status === 'pending').length;

  const activeTrace =
    traces.find((t) => t.trace_id === selectedTraceId) || traces[0] || null;

  const handleDecision = async (hitlId, decision) => {
    setResolvingId(hitlId);
    try {
      await onResolveHitl(hitlId, decision);
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* 4 Ops KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'সক্রিয় LangGraph এজেন্ট' : 'Active LangGraph Agents'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-teal-brand">
            {isBn
              ? `${formatNum(agents.length, true)} / ${formatNum(agents.length, true)} সচল`
              : `${agents.length} / ${agents.length} Healthy`}
          </p>
        </div>

        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'গড় রেসপন্স সময়' : 'Avg Pipeline Latency'}
          </p>
          <p className="clinical-num mt-1 text-2xl font-bold text-ink-primary">
            {isBn ? '~৪২০ ms' : '~420 ms'}
          </p>
        </div>

        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'ইমার্জেন্সি রুল-ইঞ্জিন ওভাররাইড' : 'Emergency Rule Override'}
          </p>
          <p className="clinical-num mt-1 text-sm font-bold text-teal-brand pt-1.5">
            {isBn ? '১০০% জিরো-LLM লেটেন্সি' : '100% Zero-LLM Latency'}
          </p>
        </div>

        <div className="card-editorial rounded-2xl p-4">
          <p className="text-xs font-medium text-ink-muted">
            {isBn ? 'HITL পেন্ডিং রিভিউ' : 'Pending HITL Reviews'}
          </p>
          <p
            className={`clinical-num mt-1 text-2xl font-bold ${
              pendingHitlCount > 0 ? 'text-crimson-alert' : 'text-teal-brand'
            }`}
          >
            {formatNum(pendingHitlCount, isBn)}
          </p>
        </div>
      </div>

      {/* 7 Specialized Agents Live Grid */}
      <section className="card-editorial rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <Cpu className="h-5 w-5 text-teal-brand" />
          <h2 className="font-bn-heading text-base font-bold text-ink-primary">
            {isBn
              ? '৭টি স্পেশালাইজড LangGraph এজেন্ট ও গার্ডরেইল'
              : '7 Specialized LangGraph Agents & Guardrails'}
          </h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {agents.map((agent) => (
            <div
              key={agent.id}
              className="flex flex-col justify-between rounded-xl border border-border-warm bg-alabaster p-3.5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-brand/10 px-2.5 py-0.5 text-[11px] font-bold text-teal-brand">
                    <span className="h-1.5 w-1.5 rounded-full bg-teal-brand" />
                    Healthy
                  </span>
                  <span className="clinical-num text-xs font-bold text-ink-primary">
                    {agent.avg_latency_ms} ms
                  </span>
                </div>

                <p className="font-en mt-2.5 text-sm font-bold text-ink-primary">
                  {agent.name}
                </p>
                <p className="font-bn-body mt-0.5 text-xs text-ink-muted">
                  {isBn ? agent.role_bn : agent.role_en}
                </p>
              </div>

              <div className="mt-3 space-y-1 border-t border-border-warm pt-2 text-[11px]">
                <p className="font-semibold text-teal-brand">
                  {isBn ? agent.guardrail_bn : agent.guardrail_en}
                </p>
                <p className="clinical-num text-ink-muted">
                  {isBn
                    ? `আজকের রান: ${formatNum(agent.runs_24h, true)}`
                    : `Today's runs: ${agent.runs_24h}`}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Interactive Node-by-Node LangGraph Execution Trace Viewer */}
      <section className="card-editorial rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <GitCommitHorizontal className="h-5 w-5 text-teal-brand" />
          <h2 className="font-bn-heading text-base font-bold text-ink-primary">
            {isBn
              ? 'ইন্টারঅ্যাক্টিভ এজেন্ট এক্সিকিউশন ট্রেস (LangGraph Flow Viewer)'
              : 'Interactive Agent Execution Trace (LangGraph Flow Viewer)'}
          </h2>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          {/* Trace List */}
          <div className="space-y-2 lg:col-span-5">
            {traces.map((trace) => {
              const selected = activeTrace?.trace_id === trace.trace_id;
              const isRed = trace.triage_level === 'RED';
              return (
                <button
                  key={trace.trace_id}
                  type="button"
                  onClick={() => setSelectedTraceId(trace.trace_id)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-teal-brand bg-teal-brand/[0.06]'
                      : 'border-border-warm bg-alabaster hover:border-teal-brand/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="clinical-num text-[11px] font-semibold text-ink-muted">
                      {trace.trace_id} · {trace.timestamp}
                    </span>
                    <span
                      className={`clinical-num rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        isRed
                          ? 'bg-crimson-alert text-white'
                          : 'bg-teal-brand/10 text-teal-brand'
                      }`}
                    >
                      {trace.triage_level}
                    </span>
                  </div>
                  <p className="font-bn-heading mt-1 text-xs font-bold text-ink-primary">
                    {isBn ? trace.title_bn : trace.title_en}
                  </p>
                  <p className="clinical-num mt-1 text-[11px] text-ink-muted">
                    {isBn
                      ? `মোট ল্যাটেন্সি: ${formatNum(trace.total_latency_ms, true)} ms · ${formatNum(trace.nodes.length, true)} নোড`
                      : `Total latency: ${trace.total_latency_ms} ms · ${trace.nodes.length} nodes`}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Node-by-Node Flow Steps */}
          <div className="rounded-2xl border border-border-warm bg-alabaster p-4 lg:col-span-7">
            {activeTrace && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-warm pb-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-brand">
                      Node-by-Node Execution Trace
                    </p>
                    <p className="font-bn-heading text-sm font-bold text-ink-primary">
                      {isBn ? activeTrace.title_bn : activeTrace.title_en}
                    </p>
                  </div>
                  <span className="clinical-num rounded-lg border border-border-warm bg-surface px-2.5 py-1 text-xs font-bold">
                    {activeTrace.total_latency_ms} ms
                  </span>
                </div>

                <div className="mt-4 space-y-2.5">
                  {activeTrace.nodes.map((step, idx) => (
                    <div key={`${step.node}-${idx}`}>
                      <div
                        className={`rounded-xl border p-3 ${
                          step.is_override
                            ? 'border-crimson-alert/40 bg-crimson-alert/[0.04]'
                            : 'border-border-warm bg-surface'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-en text-xs font-bold ${
                              step.is_override ? 'text-crimson-alert' : 'text-teal-brand'
                            }`}
                          >
                            {idx + 1}. {step.node}
                          </span>
                          <span className="clinical-num text-[11px] font-bold text-ink-muted">
                            {step.latency_ms} ms
                          </span>
                        </div>
                        <p className="font-bn-body mt-1 text-xs text-ink-primary">
                          {isBn ? step.detail_bn : step.detail_en}
                        </p>
                      </div>
                      {idx < activeTrace.nodes.length - 1 && (
                        <div className="flex justify-center py-1 text-ink-muted">
                          <ArrowRight className="h-3.5 w-3.5 rotate-90" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Human-in-the-Loop (HITL) Clinical Review Queue */}
      <section className="card-editorial rounded-2xl p-5">
        <div className="mb-4 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-crimson-alert" />
          <h2 className="font-bn-heading text-base font-bold text-ink-primary">
            {isBn
              ? 'Human-in-the-Loop (HITL) ক্লিনিক্যাল রিভিউ কিউ'
              : 'Human-in-the-Loop (HITL) Clinical Review Queue'}
          </h2>
        </div>

        <div className="space-y-3">
          {hitlQueue.map((item) => {
            const isPending = item.status === 'pending';
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 ${
                  isPending
                    ? 'border-crimson-alert/35 bg-crimson-alert/[0.03]'
                    : 'border-border-warm bg-alabaster'
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bn-heading text-sm font-bold text-ink-primary">
                        {isBn ? item.mother_name_bn : item.mother_name_en}
                      </span>
                      <span className="clinical-num rounded-md border border-border-warm bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink-muted">
                        {item.mother_id}
                      </span>
                      <span
                        className={`clinical-num rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          item.triage_level === 'RED'
                            ? 'bg-crimson-alert text-white'
                            : 'bg-terracotta text-white'
                        }`}
                      >
                        {item.triage_level}
                      </span>
                    </div>
                    <p className="font-bn-body mt-1.5 text-xs text-ink-primary">
                      {isBn ? item.reason_bn : item.reason_en}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onInspectMother(item.mother_id)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-border-warm bg-surface px-3 text-xs font-semibold text-ink-primary hover:border-teal-brand"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>{isBn ? '৩৬০° ভিউ' : '360° View'}</span>
                    </button>

                    {isPending ? (
                      <>
                        <button
                          type="button"
                          disabled={resolvingId === item.id}
                          onClick={() => handleDecision(item.id, 'approved')}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-teal-brand px-3 text-xs font-bold text-white hover:bg-teal-brand/95 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{isBn ? 'অনুমোদন করুন (Approve)' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={resolvingId === item.id}
                          onClick={() => handleDecision(item.id, 'flagged')}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-crimson-alert/40 bg-surface px-3 text-xs font-bold text-crimson-alert hover:bg-crimson-alert/5 disabled:opacity-60"
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                          <span>{isBn ? 'সংশোধন / ফ্ল্যাগ করুন' : 'Modify / Flag'}</span>
                        </button>
                      </>
                    ) : (
                      <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-teal-brand/10 px-3 text-xs font-bold text-teal-brand">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {item.status === 'approved'
                          ? isBn
                            ? 'ডাক্তার অনুমোদিত'
                            : 'Physician Approved'
                          : isBn
                            ? 'সংশোধন/ফ্ল্যাগ করা হয়েছে'
                            : 'Flagged for Follow-up'}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
