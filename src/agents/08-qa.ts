import type { Agent, AgentResult } from './types';
import type { PipelineContext, QAOutput, RiskItem } from '../types';
import { QA_ERROR_LIMIT_M } from '../utils/constants';

export const qaAgent: Agent<'qa'> = {
  id: 'qa',
  title: 'Risk & Problem Checker Agent',
  inputs: (c) => [
    'All upstream agent outputs',
    `GNSS noise ${c.config.gnssNoise} m, target error ≤ ${QA_ERROR_LIMIT_M} m`,
  ],
  async run(context: PipelineContext): Promise<AgentResult<'qa'>> {
    const risks: RiskItem[] = [];
    const add = (id: string, severity: RiskItem['severity'], category: string, cause: string, detail: string, fix: string) =>
      risks.push({ id, severity, category, cause, detail, fix });

    const det = context.results.interpretation?.detections ?? [];
    const geo = context.results.georeferencing;
    const damage = context.results.damage;
    const spatial = context.results.spatial;
    const plan = context.results.planning;
    const fusion = context.results.fusion;
    const lowConfidence = det.filter((d) => d.confidence < 0.45).length;
    if (det.length && lowConfidence / det.length > 0.25) {
      add('qa-low-confidence', 'Med', 'Detection', 'Low detector confidence',
        `${lowConfidence} of ${det.length} detections are below 0.45 confidence.`,
        'Raise camera altitude stability, re-run with edge mode off, or swap in a stronger detector model.');
    }
    if (context.config.gnssNoise > 8) {
      add('qa-gnss-drift', 'High', 'Navigation', 'Excessive GNSS noise',
        `Injected GNSS noise is ${context.config.gnssNoise} m (nominal ≤ 8 m).`,
        'Use RTK-corrected GNSS or fuse IMU/SLAM; re-fly the affected segment.');
    }
    if (geo && geo.stats.count > 0 && !geo.stats.pass) {
      add('qa-georef-error', 'High', 'Georeferencing', 'Positional error above target',
        `Mean error ${geo.stats.mean.toFixed(2)} m exceeds the ${QA_ERROR_LIMIT_M} m target (P90 ${geo.stats.p90.toFixed(2)} m).`,
        'Reduce GNSS noise/attitude error, improve lens calibration (k1), or lower flight altitude.');
    } else if (geo && geo.stats.count > 0 && geo.stats.mean > QA_ERROR_LIMIT_M * 0.7) {
      add('qa-georef-margin', 'Med', 'Georeferencing', 'Thin accuracy margin',
        `Mean error ${geo.stats.mean.toFixed(2)} m is close to the ${QA_ERROR_LIMIT_M} m limit.`,
        'Monitor drift and recalibrate the camera before the next sortie.');
    }
    if (spatial?.isolatedZones.length) {
      add('qa-isolated', 'High', 'Accessibility', 'Route isolation after road closures',
        `${spatial.isolatedZones.length} zone(s) have no traversable route: ${spatial.isolatedZones.join(', ')}.`,
        'Deploy air/boat assets or prioritise debris clearance on the blocking segments.');
    }
    const totalUnits = Object.values(context.config.resources).reduce((s, n) => s + n, 0);
    const highRiskZones = (context.results.prioritisation?.zones ?? []).filter((z) => z.score > 50).length;
    if (totalUnits === 0 || (plan?.unmetZones.length ?? 0) > 0) {
      add('qa-resources', 'High', 'Resources', 'Insufficient deployable units',
        `${totalUnits} units available for ${highRiskZones} high-risk zone(s); ${plan?.unmetZones.length ?? 0} unmet.`,
        'Request mutual-aid reinforcements and re-prioritise life-saving tasks.');
    }
    if (fusion?.gaps.length) {
      add('qa-data-gaps', fusion.gaps.length > 2 ? 'Med' : 'Low', 'Data', 'Missing input sources',
        fusion.gaps.join(' '),
        'Restore the missing feeds (SAR, population grid, road network) before final sign-off.');
    }
    if (fusion?.conflicts.length) {
      add('qa-conflicts', 'Low', 'Data', 'Conflicting input sources',
        fusion.conflicts.join(' '),
        'Cross-check the conflicting layers manually and apply source provenance weights.');
    }
    const falsePositives = context.results.interpretation?.falsePositives ?? 0;
    if (det.length && falsePositives / det.length > 0.08) {
      add('qa-false-positives', 'Low', 'Detection', 'Elevated false-positive rate',
        `${falsePositives} unmatched detections (${((falsePositives / det.length) * 100).toFixed(1)}%).`,
        'Apply NMS / temporal confirmation before publishing detections.');
    }
    if (det.length === 0) {
      add('qa-zero-detections', 'High', 'Detection', 'No detections produced',
        'The interpretation agent returned zero detections.',
        'Check camera pointing, image coverage and detector threshold; re-run the sortie.');
    }
    if ((damage?.roads.length ?? 0) === 0) {
      add('qa-no-roads', 'Med', 'Mobility', 'Road network unavailable',
        'No road segments were supplied, so routing relies on straight-line estimates.',
        'Load OSM or ISRO road vectors and re-run spatial reasoning.');
    }

    const checks: QAOutput['checks'] = [
      { label: 'Detection confidence', ok: !lowConfidence || det.length === 0 || lowConfidence / det.length <= 0.25, detail: `${lowConfidence} low-confidence boxes` },
      { label: 'GNSS drift', ok: context.config.gnssNoise <= 8, detail: `${context.config.gnssNoise} m` },
      { label: 'Georeferencing ≤ 10 m', ok: (geo?.stats.count ?? 0) > 0 && (geo?.stats.pass ?? false), detail: `${geo?.stats.count ?? 0} samples · ${geo?.stats.mean.toFixed(2) ?? '—'} m` },
      { label: 'Resource sufficiency', ok: totalUnits > 0 && !(plan?.unmetZones.length), detail: `${totalUnits} units` },
      { label: 'Zone connectivity', ok: !(spatial?.isolatedZones.length), detail: `${spatial?.isolatedZones.length ?? 0} isolated` },
      { label: 'Input completeness', ok: !(fusion?.gaps.length), detail: `${fusion?.gaps.length ?? 0} gaps` },
    ];
    const overall: QAOutput['overall'] = risks.some((r) => r.severity === 'High')
      ? 'NO-GO'
      : risks.some((r) => r.severity === 'Med')
        ? 'CAUTION'
        : 'GO';
    const output: QAOutput = { risks, overall, checks };
    const explanation = await context.explanation('qa', {
      risks: risks.length,
      verdict: overall,
    });
    return {
      output,
      explanation,
      confidence: overall === 'GO' ? 0.95 : overall === 'CAUTION' ? 0.85 : 0.78,
    };
  },
};
