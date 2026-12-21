import React from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import {
  Globe,
  Cpu,
  Webhook,
  Database,
  Cloud,
  ExternalLink,
  Layers,
  HardDrive,
  Box,
} from 'lucide-react';
import { statusTextClass } from './ui';

export interface GraphNodeData extends Record<string, unknown> {
  componentId: string;
  name: string;
  slug: string;
  description: string;
  componentType: string;
  environment: string;
  criticality: string;
  status: string;
  owner: string;
  tags: string[];
  riskScore: number;
  riskCategory: string;
  dependentCount: number;
  isSpof: boolean;
  dimmed?: boolean;
  highlighted?: boolean;
  simState?: 'root' | 'failed' | 'degraded' | 'none';
}

const typeIconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Application: Globe,
  Microservice: Cpu,
  API: Webhook,
  Database: Database,
  'Cloud Infrastructure': Cloud,
  'External Service': ExternalLink,
  'Message Queue': Layers,
  Storage: HardDrive,
  Other: Box,
};

export function ComponentGraphNode({ data, selected }: NodeProps) {
  const nodeData = data as GraphNodeData;
  const Icon = typeIconMap[nodeData.componentType] || Box;

  let borderClass = 'border-[#2B3B59]';
  let bgClass = 'bg-[#151F33]';

  if (nodeData.simState === 'root') {
    borderClass = 'border-[#EF4444] ring-2 ring-[#EF4444]/40';
    bgClass = 'bg-[#28151D]';
  } else if (nodeData.simState === 'failed') {
    borderClass = 'border-[#EF4444]/85';
    bgClass = 'bg-[#221620]';
  } else if (nodeData.simState === 'degraded') {
    borderClass = 'border-[#F59E0B]/85';
    bgClass = 'bg-[#241E17]';
  } else if (selected || nodeData.highlighted) {
    borderClass = 'border-[#22D3C5] ring-1 ring-[#22D3C5]/40';
    bgClass = 'bg-[#16273B]';
  }

  return (
    <div
      className={`w-[232px] rounded-lg border px-3.5 py-3 transition-opacity ${borderClass} ${bgClass} ${
        nodeData.dimmed ? 'opacity-30' : 'opacity-100'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-[#60A5FA] !border !border-[#0B1020]"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="h-4 w-4 text-[#22D3C5] shrink-0" />
          <div className="min-w-0">
            <div className="text-[13px] font-semibold text-[#F8FAFC] truncate leading-snug">
              {nodeData.name}
            </div>
            <div className="text-[11px] text-[#94A3B8] truncate">{nodeData.componentType}</div>
          </div>
        </div>
        <span
          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${statusTextClass(
            nodeData.riskCategory
          )}`}
          title="Risk score"
        >
          {nodeData.riskScore}
        </span>
      </div>

      <div className="mt-2.5 pt-2 border-t border-[#23304A]/70 flex items-center justify-between text-[11px]">
        <span className={`font-medium ${statusTextClass(nodeData.status)}`}>
          {nodeData.simState === 'root'
            ? 'Root Failure'
            : nodeData.simState === 'failed'
            ? 'Simulated Failed'
            : nodeData.simState === 'degraded'
            ? 'Degraded'
            : nodeData.status}
        </span>
        <span className="text-[#94A3B8]">
          {nodeData.criticality}
          {nodeData.isSpof ? ' · SPOF' : ''}
        </span>
      </div>

      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-[#22D3C5] !border !border-[#0B1020]"
      />
    </div>
  );
}
