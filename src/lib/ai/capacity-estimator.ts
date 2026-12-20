/**
 * AI System Design Capacity & Back-of-the-Envelope Estimator
 *
 * Computes deterministic QPS, peak write/read concurrency, storage footprint,
 * Redis hot-set sizing, bandwidth, shard/partition counts, and monthly cloud cost —
 * paired with Staff-level bottleneck critiques and a whiteboard narration script.
 */

import { openai } from "./client";

export type SystemArchetype =
  | "URL_SHORTENER"
  | "EVENT_INGESTION"
  | "REALTIME_CHAT"
  | "FEED_FANOUT"
  | "VIDEO_MEDIA"
  | "AI_RAG_PIPELINE";

export const SYSTEM_ARCHETYPES: {
  value: SystemArchetype;
  label: string;
  hint: string;
}[] = [
  {
    value: "EVENT_INGESTION",
    label: "Webhook / Event Ingestion",
    hint: "Write-heavy telemetry, outbox relays, Kafka partitions",
  },
  {
    value: "FEED_FANOUT",
    label: "Social Feed & Timeline Fan-Out",
    hint: "Celebrity hot-keys, read/write amplification balance",
  },
  {
    value: "REALTIME_CHAT",
    label: "Real-Time Chat & Presence",
    hint: "Persistent WebSockets, fan-out rooms, cold history offload",
  },
  {
    value: "URL_SHORTENER",
    label: "URL Shortener / Edge Redirect",
    hint: "Ultra read-heavy cache hits, 80/20 CDN + Redis sizing",
  },
  {
    value: "AI_RAG_PIPELINE",
    label: "Enterprise AI / Vector RAG",
    hint: "Embedding chunk RAM, HNSW memory & LLM token throughput",
  },
  {
    value: "VIDEO_MEDIA",
    label: "Media / Object Upload Pipeline",
    hint: "High Mbps ingress, S3/CDN egress & async transcode queues",
  },
];

export interface CapacityInputParams {
  systemName: string;
  archetype: SystemArchetype;
  dauCount: number;
  readsPerUserDay: number;
  writesPerUserDay: number;
  avgPayloadKb: number;
  retentionYears: number;
  peakMultiplier: number;
  replicationFactor: number;
  companyTarget?: string;
}

export interface DeterministicEnvelopeMetrics {
  dailyReads: number;
  dailyWrites: number;
  avgReadQps: number;
  avgWriteQps: number;
  peakReadQps: number;
  peakWriteQps: number;
  readWriteRatioLabel: string;
  writeBandwidthMbps: number;
  readBandwidthMbps: number;
  peakTotalBandwidthMbps: number;
  dailyRawStorageGb: number;
  totalRetentionRawTb: number;
  totalReplicatedStorageTb: number;
  hotCacheRamGb: number;
  recommendedKafkaPartitions: number;
  recommendedDbShards: number;
  estimatedMonthlyCostUsd: number;
}

export interface BottleneckWarning {
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  component: string;
  triggerThreshold: string;
  mitigation: string;
}

export interface MathFormulaStep {
  step: string;
  formula: string;
  result: string;
}

export interface SystemCapacityReport {
  metrics: DeterministicEnvelopeMetrics;
  headlineVerdict: string;
  architecturePattern: string;
  partitioningStrategy: string;
  cachingStrategy: string;
  bottlenecks: BottleneckWarning[];
  mathSteps: MathFormulaStep[];
  whiteboardScript: string;
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
  if (num >= 10) return num.toFixed(1);
  return num.toFixed(2);
}

/**
 * Pure deterministic back-of-the-envelope calculations (86,400 sec/day -> ~10^5 shortcut note).
 */
export function computeEnvelopeMetrics(input: CapacityInputParams): DeterministicEnvelopeMetrics {
  const dau = Math.max(1, input.dauCount);
  const readsPerDay = Math.max(0, input.readsPerUserDay);
  const writesPerDay = Math.max(0, input.writesPerUserDay);
  const payloadKb = Math.max(0.1, input.avgPayloadKb);
  const years = Math.max(0.25, input.retentionYears);
  const peakMult = Math.max(1, input.peakMultiplier);
  const rep = Math.max(1, Math.round(input.replicationFactor));

  const SECONDS_PER_DAY = 86_400;
  const dailyReads = dau * readsPerDay;
  const dailyWrites = dau * writesPerDay;

  const avgReadQps = dailyReads / SECONDS_PER_DAY;
  const avgWriteQps = dailyWrites / SECONDS_PER_DAY;
  const peakReadQps = avgReadQps * peakMult;
  const peakWriteQps = avgWriteQps * peakMult;

  let readWriteRatioLabel = "Balanced 1:1";
  if (avgWriteQps === 0 && avgReadQps > 0) {
    readWriteRatioLabel = "Read-Only";
  } else if (avgReadQps >= avgWriteQps) {
    readWriteRatioLabel = `${Math.max(1, Math.round(avgReadQps / Math.max(0.01, avgWriteQps)))}:1 Read-Heavy`;
  } else {
    readWriteRatioLabel = `1:${Math.max(1, Math.round(avgWriteQps / Math.max(0.01, avgReadQps)))} Write-Heavy`;
  }

  // Bandwidth in Mbps: QPS * payloadKB * 8 bits / 1000
  const writeBandwidthMbps = (avgWriteQps * payloadKb * 8) / 1000;
  const readBandwidthMbps = (avgReadQps * payloadKb * 8) / 1000;
  const peakTotalBandwidthMbps = (peakWriteQps + peakReadQps) * payloadKb * 8 / 1000;

  // Storage: dailyWrites * payloadKb -> KB / (1024 * 1024) = GB
  const dailyRawStorageGb = (dailyWrites * payloadKb) / (1024 * 1024);
  const totalRetentionRawTb = (dailyRawStorageGb * 365 * years) / 1024;
  const totalReplicatedStorageTb = totalRetentionRawTb * rep;

  // 80/20 Hot Cache rule: 20% of daily read bytes (capped realistically by unique working set)
  const dailyReadGb = (dailyReads * payloadKb) / (1024 * 1024);
  const hotCacheRamGb = Math.max(1, Number((dailyReadGb * 0.2).toFixed(2)));

  // Rule of thumb: ~10k writes/sec per shard max comfortable Postgres primary; ~1k/sec per Kafka partition
  const recommendedKafkaPartitions = Math.max(
    4,
    Math.min(512, Math.ceil(peakWriteQps / 1500))
  );
  const recommendedDbShards = Math.max(
    1,
    Math.min(128, Math.max(Math.ceil(peakWriteQps / 4000), Math.ceil(totalReplicatedStorageTb / 8)))
  );

  // Rough cloud infra estimate ($/month): DB shards ($450/ea) + Redis RAM ($12/GB) + Object/Block ($23/TB) + Compute/Egress
  const dbCost = recommendedDbShards * 450;
  const cacheCost = Math.min(25_000, hotCacheRamGb * 8);
  const storageCost = totalReplicatedStorageTb * 23;
  const computeAndEgress = ((peakReadQps + peakWriteQps) / 1000) * 180 + peakTotalBandwidthMbps * 1.4;
  const estimatedMonthlyCostUsd = Math.round(
    Math.max(150, dbCost + cacheCost + storageCost + computeAndEgress)
  );

  return {
    dailyReads,
    dailyWrites,
    avgReadQps,
    avgWriteQps,
    peakReadQps,
    peakWriteQps,
    readWriteRatioLabel,
    writeBandwidthMbps,
    readBandwidthMbps,
    peakTotalBandwidthMbps,
    dailyRawStorageGb,
    totalRetentionRawTb,
    totalReplicatedStorageTb,
    hotCacheRamGb,
    recommendedKafkaPartitions,
    recommendedDbShards,
    estimatedMonthlyCostUsd,
  };
}

function buildHeuristicReport(
  input: CapacityInputParams,
  metrics: DeterministicEnvelopeMetrics
): SystemCapacityReport {
  const bottlenecks: BottleneckWarning[] = [];

  if (metrics.peakWriteQps > 5_000) {
    bottlenecks.push({
      severity: "CRITICAL",
      component: "Primary Database Write Lock / WAL Saturation",
      triggerThreshold: `${formatCompactNumber(metrics.peakWriteQps)} peak writes/sec exceeds single Postgres primary ceiling (~4–8k TPS)`,
      mitigation: `Buffer bursts in ${metrics.recommendedKafkaPartitions} Kafka partitions and shard OLTP storage into ${metrics.recommendedDbShards} shards by tenant/entity hash.`,
    });
  }

  if (metrics.hotCacheRamGb > 256) {
    bottlenecks.push({
      severity: "HIGH",
      component: "Redis Cluster Memory Footprint",
      triggerThreshold: `${metrics.hotCacheRamGb.toFixed(0)} GB hot-set exceeds single large memory node`,
      mitigation: "Shard Redis via consistent hashing (cluster mode), store compact protobuf values, and enforce LFU eviction + short TTLs.",
    });
  }

  if (metrics.peakTotalBandwidthMbps > 2_500) {
    bottlenecks.push({
      severity: "HIGH",
      component: "Origin Egress & API Gateway Bandwidth",
      triggerThreshold: `${metrics.peakTotalBandwidthMbps.toFixed(0)} Mbps peak throughput saturates regional NAT/ALB pools`,
      mitigation: "Offload static/heavy payloads behind CloudFront/CDN signed URLs and enable gzip/zstd compression at edge.",
    });
  }

  if (metrics.totalReplicatedStorageTb > 50) {
    bottlenecks.push({
      severity: "MEDIUM",
      component: "Hot Table Index Bloat & Vacuum Lag",
      triggerThreshold: `${metrics.totalReplicatedStorageTb.toFixed(1)} TB replicated footprint degrades B-Tree cache hit ratios`,
      mitigation: "Time-partition hot tables (monthly/weekly) and archive records >90 days to S3 Parquet + Iceberg cold storage.",
    });
  }

  if (bottlenecks.length === 0) {
    bottlenecks.push({
      severity: "MEDIUM",
      component: "Spiky Traffic Burst & Tail Latency",
      triggerThreshold: `${input.peakMultiplier}x peak traffic surge (${formatCompactNumber(metrics.peakReadQps + metrics.peakWriteQps)} combined peak QPS)`,
      mitigation: "Keep stateless API pods behind token-bucket rate limiting and add a single read replica before prematurely sharding.",
    });
  }

  const mathSteps: MathFormulaStep[] = [
    {
      step: "1. Daily Traffic -> Avg QPS",
      formula: `${formatCompactNumber(metrics.dailyReads)} reads & ${formatCompactNumber(metrics.dailyWrites)} writes / 86,400 sec`,
      result: `${formatCompactNumber(metrics.avgReadQps)} read QPS • ${formatCompactNumber(metrics.avgWriteQps)} write QPS`,
    },
    {
      step: "2. Peak Concurrency Ceiling",
      formula: `Avg QPS × ${input.peakMultiplier}x burst multiplier`,
      result: `${formatCompactNumber(metrics.peakReadQps)} peak reads/s • ${formatCompactNumber(metrics.peakWriteQps)} peak writes/s`,
    },
    {
      step: "3. Replication-Adjusted Storage",
      formula: `${metrics.dailyRawStorageGb.toFixed(2)} GB/day × 365 × ${input.retentionYears}y × ${input.replicationFactor}x copies`,
      result: `${metrics.totalReplicatedStorageTb.toFixed(2)} TB total replicated disk`,
    },
    {
      step: "4. 80/20 Hot Redis Memory",
      formula: `20% of daily read bytes (${((metrics.dailyReads * input.avgPayloadKb) / (1024 * 1024)).toFixed(1)} GB/day)`,
      result: `~${metrics.hotCacheRamGb.toFixed(1)} GB Redis RAM (+ ~25% overhead)`,
    },
  ];

  const isWriteHeavy = metrics.peakWriteQps > metrics.peakReadQps;
  const whiteboardScript = `For ${input.systemName} serving ${formatCompactNumber(input.dauCount)} DAU, we see ${formatCompactNumber(metrics.dailyWrites)} writes and ${formatCompactNumber(metrics.dailyReads)} reads daily (${metrics.readWriteRatioLabel}). Dividing by 86,400 gives ~${formatCompactNumber(metrics.avgReadQps)} read QPS and ~${formatCompactNumber(metrics.avgWriteQps)} write QPS — peaking at ${formatCompactNumber(metrics.peakReadQps)} reads/sec and ${formatCompactNumber(metrics.peakWriteQps)} writes/sec under a ${input.peakMultiplier}x surge. At ${input.avgPayloadKb} KB per record over ${input.retentionYears} years with ${input.replicationFactor}x replication, total disk hits ${metrics.totalReplicatedStorageTb.toFixed(2)} TB. Caching 20% of daily reads takes ~${metrics.hotCacheRamGb.toFixed(1)} GB of Redis RAM, so I'd pair ${metrics.recommendedDbShards} partitioned datastore shard(s) with ${metrics.recommendedKafkaPartitions} Kafka queue partitions to isolate tail latency.`;

  return {
    metrics,
    headlineVerdict: isWriteHeavy
      ? `Write-Intensive Ingestion Profile (~${formatCompactNumber(metrics.peakWriteQps)} Peak Writes/s)`
      : `Read-Dominant Serving Profile (~${formatCompactNumber(metrics.peakReadQps)} Peak Reads/s)`,
    architecturePattern:
      metrics.recommendedDbShards > 1
        ? `Horizontally Sharded (${metrics.recommendedDbShards} DB shards) + Async Queue Decoupling (${metrics.recommendedKafkaPartitions} Kafka partitions)`
        : "Single HA Primary + Read Replica Topology + Redis Look-Aside Cache",
    partitioningStrategy: `Hash-partition writes across ${metrics.recommendedDbShards} logical DB shard(s) keyed by tenant_id / entity_id; avoid monotonically increasing timestamps as primary shard keys to eliminate hot-shard skew.`,
    cachingStrategy: `Provision ~${metrics.hotCacheRamGb.toFixed(1)} GB Redis Cluster memory covering the 80/20 hot read set with single-flight request coalescing to stop thundering herds on key expiry.`,
    bottlenecks,
    mathSteps,
    whiteboardScript,
  };
}

/**
 * Generates a full capacity & bottleneck report via deterministic math + OpenAI narrative refinement.
 */
export async function generateSystemCapacityReport(
  input: CapacityInputParams
): Promise<SystemCapacityReport> {
  const metrics = computeEnvelopeMetrics(input);
  const heuristic = buildHeuristicReport(input, metrics);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY === "dummy-key-for-build") {
    return heuristic;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `You are a Principal Distributed Systems Architect coaching a candidate in a Staff Engineer system design interview.
Given EXACT pre-computed back-of-the-envelope metrics, write crisp, Staff-level bottleneck critiques, sharding/caching recommendations, and a 45-second spoken whiteboard summary.
Respond strictly in JSON matching this schema:
{
  "headlineVerdict": string,
  "architecturePattern": string,
  "partitioningStrategy": string,
  "cachingStrategy": string,
  "bottlenecks": [{ "severity": "CRITICAL" | "HIGH" | "MEDIUM", "component": string, "triggerThreshold": string, "mitigation": string }],
  "whiteboardScript": string
}
Do NOT invent conflicting numbers — quote only the exact pre-computed metrics supplied in the prompt.`,
        },
        {
          role: "user",
          content: `System: ${input.systemName} (${input.archetype})
Company Context: ${input.companyTarget || "Big Tech / High-Growth Startup"}
DAU: ${input.dauCount}
Reads/User/Day: ${input.readsPerUserDay}, Writes/User/Day: ${input.writesPerUserDay}
Avg Payload: ${input.avgPayloadKb} KB, Retention: ${input.retentionYears} yrs, Peak Multiplier: ${input.peakMultiplier}x, Replication: ${input.replicationFactor}x

EXACT COMPUTED NUMBERS:
- Avg Read QPS: ${metrics.avgReadQps.toFixed(1)}, Peak Read QPS: ${metrics.peakReadQps.toFixed(1)}
- Avg Write QPS: ${metrics.avgWriteQps.toFixed(1)}, Peak Write QPS: ${metrics.peakWriteQps.toFixed(1)}
- Peak Bandwidth: ${metrics.peakTotalBandwidthMbps.toFixed(1)} Mbps
- Daily Raw Storage: ${metrics.dailyRawStorageGb.toFixed(2)} GB/day
- Replicated ${input.retentionYears}-Yr Storage: ${metrics.totalReplicatedStorageTb.toFixed(2)} TB
- 20% Hot Cache RAM: ${metrics.hotCacheRamGb.toFixed(1)} GB
- Recommended Shards: ${metrics.recommendedDbShards}, Kafka Partitions: ${metrics.recommendedKafkaPartitions}
- Est Monthly Infra Cost: $${metrics.estimatedMonthlyCostUsd.toLocaleString()}`,
        },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) return heuristic;

    const parsed = JSON.parse(content) as Partial<SystemCapacityReport>;
    return {
      metrics,
      headlineVerdict: parsed.headlineVerdict || heuristic.headlineVerdict,
      architecturePattern: parsed.architecturePattern || heuristic.architecturePattern,
      partitioningStrategy: parsed.partitioningStrategy || heuristic.partitioningStrategy,
      cachingStrategy: parsed.cachingStrategy || heuristic.cachingStrategy,
      bottlenecks:
        Array.isArray(parsed.bottlenecks) && parsed.bottlenecks.length > 0
          ? parsed.bottlenecks
          : heuristic.bottlenecks,
      mathSteps: heuristic.mathSteps,
      whiteboardScript: parsed.whiteboardScript || heuristic.whiteboardScript,
    };
  } catch (error) {
    console.error("Error refining capacity estimate via OpenAI, using deterministic report:", error);
    return heuristic;
  }
}

export interface CapacityPresetSample {
  id: string;
  label: string;
  input: CapacityInputParams;
  report: SystemCapacityReport;
}

const PRESET_INPUTS: Record<string, { label: string; input: CapacityInputParams }> = {
  "webhook-relay": {
    label: "Global Multi-Tenant Webhook Relay (Stripe Scale)",
    input: {
      systemName: "Global Multi-Tenant Webhook Delivery Engine",
      archetype: "EVENT_INGESTION",
      dauCount: 2_500_000,
      readsPerUserDay: 4,
      writesPerUserDay: 120,
      avgPayloadKb: 4,
      retentionYears: 3,
      peakMultiplier: 5,
      replicationFactor: 3,
      companyTarget: "Stripe",
    },
  },
  "edge-shortener": {
    label: "Read-Heavy URL Shortener & Edge Redirect",
    input: {
      systemName: "Global Short-Link Redirector",
      archetype: "URL_SHORTENER",
      dauCount: 50_000_000,
      readsPerUserDay: 20,
      writesPerUserDay: 0.5,
      avgPayloadKb: 1,
      retentionYears: 5,
      peakMultiplier: 3,
      replicationFactor: 3,
      companyTarget: "Cloudflare",
    },
  },
  "realtime-chat": {
    label: "Enterprise Real-Time Chat & Presence",
    input: {
      systemName: "Workspace Messaging & Sync Bus",
      archetype: "REALTIME_CHAT",
      dauCount: 12_000_000,
      readsPerUserDay: 90,
      writesPerUserDay: 35,
      avgPayloadKb: 2,
      retentionYears: 5,
      peakMultiplier: 4,
      replicationFactor: 3,
      companyTarget: "Linear / Slack",
    },
  },
};

export const CAPACITY_ESTIMATE_PRESETS: Record<string, CapacityPresetSample> = Object.fromEntries(
  Object.entries(PRESET_INPUTS).map(([id, cfg]) => {
    const metrics = computeEnvelopeMetrics(cfg.input);
    return [
      id,
      {
        id,
        label: cfg.label,
        input: cfg.input,
        report: buildHeuristicReport(cfg.input, metrics),
      },
    ];
  })
);
