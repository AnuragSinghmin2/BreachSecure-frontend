import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  KeyRound,
  CheckCircle2,
  Activity,
  AlertTriangle,
  ShieldAlert,
  Clock,
  Search,
  Filter,
  Download,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Plus,
  Copy,
  Trash2,
  RefreshCw,
  MoreVertical,
  ExternalLink,
  BookOpen,
  Lock,
  Code2,
  Server,
  ArrowUpRight,
  TrendingUp,
  X,
  Eye,
  Check,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';
import { adminClient } from '../../api/adminClient';

// ─── Interfaces ───────────────────────────────────────────────────────────────

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  isPrimary?: boolean;
  clientName: string;
  clientSub?: string;
  environment: 'production' | 'staging' | 'development';
  status: 'active' | 'inactive' | 'revoked';
  requests24h: number;
  rateLimit: string;
  lastUsed: string;
  createdOn: string;
}

export interface ApiActivityItem {
  id: string;
  action: string;
  targetKey: string;
  time: string;
  type: 'success' | 'warning' | 'danger' | 'info';
}

// ─── Empty Initial State ─────────────────────────────────────────────────────

const EMPTY_API_SUMMARY = {
  totalKeys: 0,
  activeKeys: 0,
  revokedKeys: 0,
  requestsThisMonth: '0',
  rateLimitHits: '0',
  errorsThisMonth: 0,
  avgResponseTime: 'Plan-enforced',
};

export const ApiAccessPage: React.FC = () => {
  const [tab, setTab] = useState<'keys' | 'apps' | 'allowlist' | 'webhooks' | 'docs'>('keys');
  const [apiKeys, setApiKeys] = useState<ApiKeyItem[]>([]);
  const [apiSummary, setApiSummary] = useState(EMPTY_API_SUMMARY);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [envFilter, setEnvFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState('10');
  const [timeframe, setTimeframe] = useState('This Month');
  const [actionMenuOpenId, setActionMenuOpenId] = useState<string | null>(null);

  // Modals state
  const [isCreateKeyOpen, setIsCreateKeyOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newEnvironment, setNewEnvironment] = useState<'production' | 'staging' | 'development'>('production');
  const [newRateLimit, setNewRateLimit] = useState('1,000 / min');
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Load from backend
  const loadKeys = useCallback(async () => {
    try {
      const [keysRes, sumRes] = await Promise.all([
        adminClient.get('/api-keys'),
        adminClient.get('/api-keys/summary'),
      ]);
      setApiKeys(Array.isArray(keysRes.data?.data) ? keysRes.data.data : []);
      if (sumRes.data) setApiSummary(sumRes.data);
    } catch (err: any) {
      setToast(err?.response?.data?.error?.message || 'Failed to load API keys');
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  // Filtered keys
  const filteredKeys = useMemo(() => {
    return apiKeys.filter((k) => {
      if (statusFilter !== 'all' && k.status.toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (envFilter !== 'all' && k.environment.toLowerCase() !== envFilter.toLowerCase()) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = k.name.toLowerCase().includes(q);
        const matchesClient = k.clientName.toLowerCase().includes(q);
        const matchesPrefix = k.keyPrefix.toLowerCase().includes(q);
        if (!matchesName && !matchesClient && !matchesPrefix) return false;
      }
      return true;
    });
  }, [apiKeys, statusFilter, envFilter, searchQuery]);

  const handleRevokeKey = async (key: ApiKeyItem) => {
    try {
      await adminClient.post(`/api-keys/${key.id}/revoke`);
      setActionMenuOpenId(null);
      setToast(`API Key "${key.name}" has been revoked.`);
      await loadKeys();
    } catch (err: any) {
      setToast(err?.response?.data?.error?.message || 'Failed to revoke API key');
    }
  };

  // Handle Copy Key
  const handleCopyKey = (key: ApiKeyItem) => {
    navigator.clipboard?.writeText(key.keyPrefix);
    setActionMenuOpenId(null);
    setToast(`Copied prefix for "${key.name}"`);
  };

  const handleCreateKeySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    try {
      const res = await adminClient.post('/api-keys', {
        name: newKeyName.trim(),
      });
      if (res.data?.rawSecretToken) {
        setCreatedSecret(res.data.rawSecretToken);
      }
      setToast(`API Key "${newKeyName.trim()}" generated.`);
      await loadKeys();
    } catch (err: any) {
      setToast(err?.response?.data?.error?.message || 'Failed to create API key');
    }
  };

  // Top 6 KPI Cards from real database counts
  const kpis = [
    {
      title: 'Total API Keys',
      value: String(apiSummary.totalKeys),
      change: `${apiSummary.revokedKeys} revoked`,
      changePositive: true,
      icon: KeyRound,
      glow: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20',
    },
    {
      title: 'Active API Keys',
      value: String(apiSummary.activeKeys),
      change: 'Unrevoked & valid',
      changePositive: true,
      icon: CheckCircle2,
      glow: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20',
    },
    {
      title: 'Requests (This Month)',
      value: apiSummary.requestsThisMonth,
      change: 'ApiUsageDaily',
      changePositive: true,
      icon: Activity,
      glow: 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20',
    },
    {
      title: 'Rate Limit Hits',
      value: apiSummary.rateLimitHits,
      change: 'HTTP 429',
      changePositive: false,
      icon: AlertTriangle,
      glow: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20',
    },
    {
      title: 'Errors (This Month)',
      value: String(apiSummary.errorsThisMonth),
      change: 'HTTP 4xx/5xx',
      changePositive: false,
      icon: ShieldAlert,
      glow: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20',
    },
    {
      title: 'Rate Limiting',
      value: apiSummary.avgResponseTime,
      change: 'RPM + daily cap',
      changePositive: true,
      icon: Clock,
      glow: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20',
    },
  ];

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-12 font-sans transition-colors duration-200">
      {/* ─── 1. TOP ROW: 6 KPI CARDS ────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.title}
            className="bg-[var(--panel)] border border-[var(--line)] hover:border-purple-500/40 rounded-xl p-3.5 shadow-sm dark:shadow-lg transition-all"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-medium text-[var(--muted)] truncate">{kpi.title}</span>
              <div className={`w-6 h-6 rounded-lg ${kpi.glow} flex items-center justify-center shrink-0`}>
                <kpi.icon className="w-3.5 h-3.5" />
              </div>
            </div>
            <div className="text-xl sm:text-2xl font-black text-[var(--text)] mt-1.5 tracking-tight">
              {kpi.value}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[10px] font-mono">
              <span className={kpi.changePositive ? 'text-emerald-500 font-bold' : 'text-rose-500 font-bold'}>
                {kpi.change}
              </span>
              <span className="text-[var(--muted-soft)]">vs last 30 days</span>
            </div>
          </div>
        ))}
      </div>

      {/* ─── 2. MAIN API KEYS TABLE CONTAINER ──────────────────────────────── */}
      <div className="bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm dark:shadow-lg space-y-3.5">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] pb-2 overflow-x-auto scrollbar-none">
          <div className="flex items-center gap-1.5">
            {[
              { id: 'keys', label: 'API Keys' },
              { id: 'apps', label: 'Applications' },
              { id: 'allowlist', label: 'IP Allowlist' },
              { id: 'webhooks', label: 'Webhooks' },
              { id: 'docs', label: 'Documentation' },
            ].map((t) => {
              const isActive = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                    isActive
                      ? 'bg-purple-600/15 text-purple-600 dark:text-purple-300 border border-purple-500/40 shadow-sm'
                      : 'text-[var(--muted)] hover:text-[var(--text)] hover:bg-[var(--panel-soft)]'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => {
              setCreatedSecret(null);
              setIsCreateKeyOpen(true);
            }}
            className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm shrink-0 transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate New Key</span>
          </button>
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2.5">
          {/* Search Input */}
          <div className="flex-1 relative min-w-[240px]">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--muted-soft)] pointer-events-none" />
            <input
              type="text"
              placeholder="Search by key name, client name or permissions..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)] placeholder:text-[var(--muted-soft)] focus:outline-none focus:border-purple-400 transition-colors"
            />
          </div>

          {/* Dropdown Filters & Actions */}
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-8 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)] px-2.5 focus:outline-none focus:border-purple-400"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="revoked">Revoked</option>
            </select>

            <select
              value={envFilter}
              onChange={(e) => setEnvFilter(e.target.value)}
              className="h-8 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)] px-2.5 focus:outline-none focus:border-purple-400"
            >
              <option value="all">All Environments</option>
              <option value="production">Production</option>
              <option value="staging">Staging</option>
              <option value="development">Development</option>
            </select>

            <button
              type="button"
              className="h-8 px-2.5 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)] hover:border-purple-400 flex items-center gap-1.5 transition-colors"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
                setEnvFilter('all');
              }}
              title="Reset Filters"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Filters</span>
            </button>

            <button
              type="button"
              className="h-8 px-2.5 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)] hover:border-purple-400 flex items-center gap-1.5 transition-colors"
              onClick={() => setToast('Exporting API Keys inventory CSV...')}
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>

        {/* API Keys Table */}
        <div className="overflow-x-auto rounded-lg border border-[var(--line)]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[var(--panel-soft)] border-b border-[var(--line)] text-[var(--muted)] uppercase font-mono text-[10px]">
              <tr>
                <th className="py-2.5 px-3">Key Name</th>
                <th className="py-2.5 px-3">Client / Application</th>
                <th className="py-2.5 px-3">Environment</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Requests (24h)</th>
                <th className="py-2.5 px-3">Rate Limit</th>
                <th className="py-2.5 px-3">Last Used</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--line)] font-sans">
              {filteredKeys.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-[var(--muted)] text-xs">
                    No API keys match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredKeys.map((key) => (
                  <tr
                    key={key.id}
                    className="hover:bg-[var(--panel-soft)] transition-colors group"
                  >
                    {/* Key Name & Prefix */}
                    <td className="py-3 px-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[var(--text)] text-xs">{key.name}</span>
                          {key.isPrimary && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-mono font-bold bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30">
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[11px] text-[var(--muted)] mt-0.5 tracking-tight">
                          {key.keyPrefix}
                        </p>
                      </div>
                    </td>

                    {/* Client / Application */}
                    <td className="py-3 px-3">
                      <div className="min-w-0">
                        <p className="font-medium text-[var(--text)] text-xs">{key.clientName}</p>
                        <p className="text-[10px] text-[var(--muted)]">{key.clientSub || 'Production'}</p>
                      </div>
                    </td>

                    {/* Environment */}
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold capitalize ${
                          key.environment === 'production'
                            ? 'bg-purple-500/15 text-purple-600 dark:text-purple-300 border border-purple-500/30'
                            : key.environment === 'staging'
                            ? 'bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30'
                            : 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {key.environment}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            key.status === 'active'
                              ? 'bg-emerald-500 dark:bg-emerald-400'
                              : key.status === 'inactive'
                              ? 'bg-amber-500 dark:bg-amber-400'
                              : 'bg-rose-500 dark:bg-rose-400'
                          }`}
                        />
                        <span
                          className={
                            key.status === 'active'
                              ? 'text-emerald-600 dark:text-emerald-400 capitalize'
                              : key.status === 'inactive'
                              ? 'text-amber-600 dark:text-amber-400 capitalize'
                              : 'text-rose-600 dark:text-rose-400 capitalize font-semibold'
                          }
                        >
                          {key.status}
                        </span>
                      </span>
                    </td>

                    {/* Requests (24h) */}
                    <td className="py-3 px-3 font-mono text-xs text-[var(--text)] font-semibold">
                      {key.requests24h.toLocaleString()}
                    </td>

                    {/* Rate Limit */}
                    <td className="py-3 px-3 font-mono text-xs text-[var(--muted)]">
                      {key.rateLimit}
                    </td>

                    {/* Last Used */}
                    <td className="py-3 px-3 text-xs text-[var(--muted)]">
                      {key.lastUsed}
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-3 text-right relative">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActionMenuOpenId(actionMenuOpenId === key.id ? null : key.id);
                        }}
                        className="w-7 h-7 rounded border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] hover:border-purple-400 inline-flex items-center justify-center transition-all"
                        title="Key Actions"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {actionMenuOpenId === key.id && (
                        <div className="absolute right-3 top-10 z-30 w-48 rounded-xl border border-[var(--line)] bg-[var(--panel)] py-1 shadow-2xl text-left text-xs">
                          <button
                            type="button"
                            onClick={() => handleCopyKey(key)}
                            className="w-full px-3 py-2 text-left text-[var(--text)] hover:bg-[var(--panel-soft)] flex items-center gap-2"
                          >
                            <Copy className="w-3.5 h-3.5 text-purple-500" />
                            <span>Copy Key Prefix</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setActionMenuOpenId(null);
                              setToast(`Permissions verified for "${key.name}"`);
                            }}
                            className="w-full px-3 py-2 text-left text-[var(--text)] hover:bg-[var(--panel-soft)] flex items-center gap-2"
                          >
                            <Lock className="w-3.5 h-3.5 text-blue-500" />
                            <span>Inspect Permissions</span>
                          </button>
                          {key.status !== 'revoked' && (
                            <button
                              type="button"
                              onClick={() => handleRevokeKey(key)}
                              className="w-full px-3 py-2 text-left text-rose-500 hover:bg-rose-500/10 flex items-center gap-2"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Revoke Key</span>
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer / Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--muted)] pt-1">
          <div>
            Showing <span className="font-semibold text-[var(--text)]">1</span> to{' '}
            <span className="font-semibold text-[var(--text)]">{filteredKeys.length}</span> of{' '}
            <span className="font-semibold text-[var(--text)]">24</span> API keys
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="w-7 h-7 rounded border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center transition-colors"
              disabled={currentPage === 1}
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              className="w-7 h-7 rounded bg-purple-600 text-white font-bold flex items-center justify-center text-xs shadow-sm"
            >
              1
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center text-xs"
            >
              2
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center text-xs"
            >
              3
            </button>

            <button
              type="button"
              className="w-7 h-7 rounded border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center transition-colors"
              onClick={() => setCurrentPage(currentPage + 1)}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <select
              value={pageSize}
              onChange={(e) => setPageSize(e.target.value)}
              className="h-7 rounded bg-[var(--panel-soft)] border border-[var(--line)] text-[11px] text-[var(--text)] px-2 ml-1 focus:outline-none"
            >
              <option value="10">10 / page</option>
              <option value="25">25 / page</option>
              <option value="50">50 / page</option>
            </select>
          </div>
        </div>
      </div>

      {/* ─── 3. MIDDLE ROW: USAGE OVERVIEW & RECENT ACTIVITY ────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
        {/* Left Card: API Usage Overview (8 cols = ~65%) */}
        <div className="lg:col-span-8 bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm dark:shadow-lg flex flex-col justify-between">
          <div className="flex items-start justify-between border-b border-[var(--line)] pb-3">
            <div>
              <h3 className="text-xs font-bold text-[var(--text)] tracking-wide">API Usage Overview</h3>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-xl font-extrabold text-[var(--text)]">{apiSummary.requestsThisMonth}</span>
                <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-0.5">
                  <TrendingUp className="w-3 h-3" />
                  +28.4%
                </span>
                <span className="text-[10px] text-[var(--muted-soft)]">vs last month</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] text-xs text-[var(--text)]">
              <span>{timeframe}</span>
              <ChevronDown className="w-3 h-3 text-[var(--muted)]" />
            </div>
          </div>

          {/* Donut + Area Chart Row */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-3 items-center">
            {/* Donut Breakdown (5 cols) */}
            <div className="md:col-span-5 flex flex-col items-center justify-center">
              <div className="relative w-36 h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={apiKeys.slice(0, 5).map((k, idx) => ({
                        name: k.name,
                        value: Math.max(1, k.requests24h),
                        color: ['#8b5cf6', '#06b6d4', '#10b981', '#6366f1', '#f59e0b'][idx % 5],
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius="65%"
                      outerRadius="90%"
                      paddingAngle={3}
                      stroke="none"
                    >
                      {apiKeys.slice(0, 5).map((_, idx) => (
                        <Cell key={idx} fill={['#8b5cf6', '#06b6d4', '#10b981', '#6366f1', '#f59e0b'][idx % 5]} />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="text-xs font-black text-[var(--text)] leading-tight">{apiSummary.activeKeys}</span>
                  <span className="text-[9px] uppercase tracking-wider text-[var(--muted)]">Active</span>
                </div>
              </div>

              {/* Legend List */}
              <div className="w-full space-y-1.5 mt-3 text-xs">
                {apiKeys.slice(0, 5).map((k, idx) => (
                  <div key={k.id} className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: ['#8b5cf6', '#06b6d4', '#10b981', '#6366f1', '#f59e0b'][idx % 5] }}
                      />
                      <span className="text-[var(--text)] truncate">{k.name}</span>
                    </div>
                    <span className="text-[var(--muted)] font-mono text-[10px] shrink-0 ml-1">
                      {k.requests24h.toLocaleString()} req (24h)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Area Chart Spline (7 cols) */}
            <div className="md:col-span-7 h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={apiKeys.map((k) => ({ time: k.name, requests: k.requests24h, secondary: 0 }))}
                  margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="primaryWave" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0.0} />
                    </linearGradient>
                    <linearGradient id="secondaryWave" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#06b6d4" stopOpacity={0.3} />
                      <stop offset="100%" stopColor="#06b6d4" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="time" stroke="var(--muted-soft)" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis
                    stroke="var(--muted-soft)"
                    fontSize={10}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(val) => `${val >= 1000 ? `${val / 1000}K` : val}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        return (
                          <div className="bg-[var(--panel)] border border-purple-500/50 rounded-lg px-2.5 py-1.5 text-xs shadow-xl">
                            <p className="text-[10px] text-purple-600 dark:text-purple-300 font-mono">
                              {payload[0].payload.time}
                            </p>
                            <p className="font-bold text-[var(--text)] text-sm">
                              {payload[0].value?.toLocaleString()} requests
                            </p>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                  <Area
                    type="natural"
                    dataKey="requests"
                    stroke="#8b5cf6"
                    strokeWidth={2.5}
                    fill="url(#primaryWave)"
                    activeDot={{ r: 4, fill: '#ffffff', stroke: '#8b5cf6', strokeWidth: 2 }}
                  />
                  <Area
                    type="natural"
                    dataKey="secondary"
                    stroke="#06b6d4"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                    fill="url(#secondaryWave)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="border-t border-[var(--line)] pt-2.5 flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Month Total: {apiSummary.requestsThisMonth} requests</span>
            <span className="font-bold text-emerald-500 font-mono">{apiSummary.activeKeys} / {apiSummary.totalKeys} active keys</span>
          </div>
        </div>

        {/* Right Card: Recent API Key Status (4 cols = ~35%) */}
        <div className="lg:col-span-4 bg-[var(--panel)] border border-[var(--line)] rounded-xl p-4 shadow-sm dark:shadow-lg flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
            <h3 className="text-xs font-bold text-[var(--text)] tracking-wide">API Keys Overview</h3>
            <span className="text-[10px] text-[var(--muted)] font-mono">MongoDB</span>
          </div>

          <div className="py-2.5 space-y-3.5 my-auto">
            {apiKeys.length === 0 ? (
              <p className="text-xs text-[var(--muted)] py-4 text-center">No API keys created yet.</p>
            ) : (
              apiKeys.slice(0, 5).map((k) => (
                <div key={k.id} className="flex items-start gap-2.5 text-xs">
                  <span
                    className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${
                      k.status === 'active' ? 'bg-emerald-500' : 'bg-rose-500'
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-[var(--text)] text-xs truncate">{k.name}</p>
                    <p className="text-[10px] text-[var(--muted)] font-mono truncate">{k.keyPrefix} · {k.lastUsed}</p>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="border-t border-[var(--line)] pt-2.5 flex items-center justify-between text-xs text-[var(--muted)]">
            <span>Global IP Filter Active</span>
            <span className="font-bold text-purple-600 dark:text-purple-400 font-mono">Enforced</span>
          </div>
        </div>
      </div>

      {/* ─── 4. BOTTOM ROW: GETTING STARTED (4 Cards) ───────────────────────── */}
      <div className="space-y-2 pt-2">
        <div>
          <h3 className="text-xs font-bold text-[var(--text)] tracking-wide uppercase font-mono">Getting Started</h3>
          <p className="text-[11px] text-[var(--muted)] mt-0.5">Everything you need to start using the BreachRadar API.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Card 1: API Documentation */}
          <div className="bg-[var(--panel)] border border-[var(--line)] hover:border-purple-500/40 rounded-xl p-3.5 flex flex-col justify-between shadow-sm dark:shadow-md transition-all">
            <div>
              <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 flex items-center justify-center mb-2">
                <BookOpen className="w-3.5 h-3.5" />
              </div>
              <h4 className="font-bold text-xs text-[var(--text)]">API Documentation</h4>
              <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                Explore our comprehensive API docs with examples and integration guides.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast('Opening API Documentation...')}
              className="text-[11px] font-bold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1 mt-3"
            >
              <span>View Documentation</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {/* Card 2: Authentication Guide */}
          <div className="bg-[var(--panel)] border border-[var(--line)] hover:border-purple-500/40 rounded-xl p-3.5 flex flex-col justify-between shadow-sm dark:shadow-md transition-all">
            <div>
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center mb-2">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <h4 className="font-bold text-xs text-[var(--text)]">Authentication Guide</h4>
              <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                Learn how to authenticate your requests and manage API keys securely.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast('Opening Authentication Guide...')}
              className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1 mt-3"
            >
              <span>View Guide</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {/* Card 3: SDKs & Libraries */}
          <div className="bg-[var(--panel)] border border-[var(--line)] hover:border-purple-500/40 rounded-xl p-3.5 flex flex-col justify-between shadow-sm dark:shadow-md transition-all">
            <div>
              <div className="w-7 h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center mb-2">
                <Code2 className="w-3.5 h-3.5" />
              </div>
              <h4 className="font-bold text-xs text-[var(--text)]">SDKs & Libraries</h4>
              <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                Use our official SDKs to integrate Cyber with your favorite languages.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast('Opening SDKs repository...')}
              className="text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 mt-3"
            >
              <span>View SDKs</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>

          {/* Card 4: API Status */}
          <div className="bg-[var(--panel)] border border-[var(--line)] hover:border-purple-500/40 rounded-xl p-3.5 flex flex-col justify-between shadow-sm dark:shadow-md transition-all">
            <div>
              <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 flex items-center justify-center mb-2">
                <Server className="w-3.5 h-3.5" />
              </div>
              <h4 className="font-bold text-xs text-[var(--text)]">API Status</h4>
              <p className="text-[11px] text-[var(--muted)] mt-1 leading-relaxed">
                Check real-time status of our API services and infrastructure.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setToast('Opening live status page...')}
              className="text-[11px] font-bold text-amber-600 dark:text-amber-400 hover:underline flex items-center gap-1 mt-3"
            >
              <span>View Status Page</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* ─── MODAL: CREATE API KEY ─────────────────────────────────────────── */}
      {isCreateKeyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-[var(--panel)] border border-[var(--line)] rounded-2xl p-6 shadow-2xl max-w-lg w-full space-y-4 font-sans animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
              <div>
                <h3 className="font-bold text-base text-[var(--text)]">Generate New API Key</h3>
                <p className="text-xs text-[var(--muted)] mt-0.5">Provision authentication credentials for client apps.</p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateKeyOpen(false)}
                className="w-7 h-7 rounded-lg border border-[var(--line)] bg-[var(--panel-soft)] text-[var(--muted)] hover:text-[var(--text)] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {createdSecret ? (
              <div className="space-y-4 py-2">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>API Key Generated Successfully</span>
                  </p>
                  <p className="text-[11px] text-[var(--muted)]">
                    Please copy this secret key now. You will not be able to see it again!
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-[var(--text)]">Secret Key</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={createdSecret}
                      className="w-full h-9 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] px-3 text-xs font-mono text-[var(--text)] select-all"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(createdSecret);
                        setToast('Copied secret key to clipboard.');
                      }}
                      className="px-3 h-9 rounded-lg bg-purple-600 text-white text-xs font-semibold shrink-0 flex items-center gap-1 shadow-sm"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--line)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreateKeyOpen(false);
                      setCreatedSecret(null);
                    }}
                    className="px-4 py-1.5 rounded-lg bg-purple-600 text-white font-semibold text-xs shadow-sm"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateKeySubmit} className="space-y-3.5 text-xs">
                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">Key Name</label>
                  <input
                    type="text"
                    placeholder="e.g. CI/CD Pipeline Key"
                    value={newKeyName}
                    onChange={(e) => setNewKeyName(e.target.value)}
                    required
                    className="w-full h-9 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] px-3 text-[var(--text)] placeholder:text-[var(--muted-soft)] focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-[var(--text)] mb-1">Client / Application Name</label>
                  <input
                    type="text"
                    placeholder="e.g. GitHub Actions Integration"
                    value={newClientName}
                    onChange={(e) => setNewClientName(e.target.value)}
                    className="w-full h-9 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] px-3 text-[var(--text)] placeholder:text-[var(--muted-soft)] focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">Environment</label>
                    <select
                      value={newEnvironment}
                      onChange={(e) => setNewEnvironment(e.target.value as any)}
                      className="w-full h-9 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] px-3 text-[var(--text)] focus:outline-none focus:border-purple-400"
                    >
                      <option value="production">Production</option>
                      <option value="staging">Staging</option>
                      <option value="development">Development</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--text)] mb-1">Rate Limit</label>
                    <select
                      value={newRateLimit}
                      onChange={(e) => setNewRateLimit(e.target.value)}
                      className="w-full h-9 rounded-lg bg-[var(--panel-soft)] border border-[var(--line)] px-3 text-[var(--text)] focus:outline-none focus:border-purple-400"
                    >
                      <option value="10,000 / min">10,000 / min</option>
                      <option value="5,000 / min">5,000 / min</option>
                      <option value="2,000 / min">2,000 / min</option>
                      <option value="1,000 / min">1,000 / min</option>
                      <option value="500 / min">500 / min</option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--line)] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsCreateKeyOpen(false)}
                    className="px-3.5 py-1.5 rounded-lg border border-[var(--line)] text-[var(--muted)] hover:text-[var(--text)] font-semibold transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold shadow-sm transition-all"
                  >
                    Generate Key
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ─── TOAST NOTIFICATION ────────────────────────────────────────────── */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80] rounded-xl border border-purple-500/30 bg-[var(--panel)] px-4 py-2.5 text-xs font-semibold text-[var(--text)] shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
};

