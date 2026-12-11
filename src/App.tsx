import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Database,
  Radio,
  Send,
  Users,
  Settings,
  Terminal,
  ShieldCheck,
  RefreshCw,
  Copy,
  Check,
  AlertCircle,
  ChevronRight,
  Zap,
  Clock,
  LogOut,
  Server,
  Sparkles,
  Info,
  ListOrdered,
  UserPlus,
  Trash2,
  RotateCcw,
  Shield,
  HelpCircle,
  MessageSquare,
  Globe,
  Link2,
  X,
  Menu,
  Activity,
  Layers,
  Megaphone,
  CheckSquare,
  Square,
  Eye,
  EyeOff,
  Filter,
  Share2,
  Play,
  CheckCircle2,
  XCircle,
  Calendar,
  Sliders,
} from 'lucide-react';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

interface BotStatus {
  status: 'disconnected' | 'connecting' | 'awaiting_code' | 'connected' | 'logged_out';
  isConnecting: boolean;
  pairingCode: string | null;
  pairingPhone: string | null;
  pairingCodeAgeSeconds: number | null;
  userJid: string | null;
  userName: string | null;
  isDatabaseConnected: boolean;
  storedKeysCount?: number;
  reconnectAttempts: number;
  uptimeSeconds: number;
  stats: {
    totalMessagesTagged: number;
    totalBroadcastsSent: number;
    totalStatusesViewed?: number;
    totalStatusesReacted?: number;
  };
  config: {
    sessionId: string;
    botName?: string;
    autoTagEnabled: boolean;
    autoTagTrigger: 'all' | 'keyword';
    autoTagKeyword: string;
    cooldownSeconds: number;
    mentionFormat: 'standard' | 'compact' | 'announcement' | 'silent';
    silentTagEnabled?: boolean;
    statusAutoView?: boolean;
    statusAutoReact?: boolean;
    statusReactEmoji?: string;
  };
}

interface ActivityLog {
  id: string;
  timestamp: string;
  type: 'info' | 'tag' | 'broadcast' | 'connection' | 'error';
  message: string;
  details?: Record<string, any>;
}

interface GroupSummary {
  id: string;
  subject: string;
  participantCount: number;
  creation?: number;
  desc?: string;
  isIgnored?: boolean;
}

interface GroupCampaignRecord {
  id: string;
  title?: string;
  message: string;
  createdAt: string;
  targetCount: number;
  postedCount: number;
  failedCount: number;
  ignoredCount: number;
  tagMembers: boolean;
  silentTag: boolean;
  postToStatusBroadcast: boolean;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'partially_failed';
  details: Array<{
    groupJid: string;
    groupSubject: string;
    success: boolean;
    error?: string;
    participantCount?: number;
    messageId?: string;
  }>;
}

interface AdminItem {
  jid: string;
  name: string;
  role: 'superadmin' | 'admin' | 'moderator';
  added_by: string;
  can_broadcast: boolean;
  can_tagall: boolean;
  can_manage_admins: boolean;
  created_at: string;
}

interface QueueJobItem {
  id: string;
  data: {
    groupJid: string;
    message: string;
    senderJid?: string;
    requestedAt: string;
  };
  status: 'waiting' | 'active' | 'completed' | 'failed';
  attemptsMade: number;
  maxAttempts: number;
  result?: {
    recipientCount: number;
    groupSubject: string;
    durationMs: number;
  };
  failedReason?: string;
  createdAt: string;
  finishedAt?: string;
}

interface QueueStats {
  mode: string;
  isRedisConnected: boolean;
  queueLength: number;
  counts: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    total: number;
  };
}

const COUNTRY_OPTIONS = [
  { code: '+234', flag: '🇳🇬', name: 'Nigeria', sample: '8012345678' },
  { code: '+1', flag: '🇺🇸', name: 'USA / Canada', sample: '4155552671' },
  { code: '+44', flag: '🇬🇧', name: 'United Kingdom', sample: '7911123456' },
  { code: '+233', flag: '🇬🇭', name: 'Ghana', sample: '241234567' },
  { code: '+254', flag: '🇰🇪', name: 'Kenya', sample: '712345678' },
  { code: '+27', flag: '🇿🇦', name: 'South Africa', sample: '821234567' },
  { code: '+91', flag: '🇮🇳', name: 'India', sample: '9876543210' },
  { code: '+971', flag: '🇦🇪', name: 'UAE', sample: '501234567' },
  { code: '+49', flag: '🇩🇪', name: 'Germany', sample: '15112345678' },
  { code: '+33', flag: '🇫🇷', name: 'France', sample: '612345678' },
  { code: '+55', flag: '🇧🇷', name: 'Brazil', sample: '11987654321' },
  { code: '+61', flag: '🇦🇺', name: 'Australia', sample: '412345678' },
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia', sample: '501234567' },
  { code: '+20', flag: '🇪🇬', name: 'Egypt', sample: '1001234567' },
  { code: '+92', flag: '🇵🇰', name: 'Pakistan', sample: '3001234567' },
  { code: '+62', flag: '🇮🇩', name: 'Indonesia', sample: '8123456789' },
  { code: '+60', flag: '🇲🇾', name: 'Malaysia', sample: '123456789' },
  { code: '+63', flag: '🇵🇭', name: 'Philippines', sample: '9171234567' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<
    'pairing' | 'group-status' | 'autotag' | 'queue' | 'admins' | 'commands' | 'broadcast' | 'groups' | 'database' | 'deployment' | 'logs'
  >('group-status');
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [admins, setAdmins] = useState<AdminItem[]>([]);
  const [queueStats, setQueueStats] = useState<QueueStats | null>(null);
  const [queueJobs, setQueueJobs] = useState<QueueJobItem[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Group Status Campaign Poster & Ignored Groups state
  const [campaignTitle, setCampaignTitle] = useState('🔥 Official Group Status & Notice');
  const [campaignMessage, setCampaignMessage] = useState('📢 Hello everyone! Here is our latest status update, new releases, and community announcements. Drop a reaction or reply to connect!');
  const [campaignTagMembers, setCampaignTagMembers] = useState(true);
  const [campaignSilentTag, setCampaignSilentTag] = useState(false);
  const [campaignPostToStatus, setCampaignPostToStatus] = useState(true);
  const [campaignPacing, setCampaignPacing] = useState<number>(1200);
  const [campaignSelectedGroupIds, setCampaignSelectedGroupIds] = useState<string[]>([]);
  const [ignoredGroupIds, setIgnoredGroupIds] = useState<string[]>(['120363389102837461@g.us']);
  const [campaignFilter, setCampaignFilter] = useState<'all' | 'active' | 'ignored'>('all');
  const [campaignSearch, setCampaignSearch] = useState('');
  const [campaignLoading, setCampaignLoading] = useState(false);
  const [activeCampaignResult, setActiveCampaignResult] = useState<GroupCampaignRecord | null>(null);
  const [campaignHistory, setCampaignHistory] = useState<GroupCampaignRecord[]>([]);
  const [showCampaignModal, setShowCampaignModal] = useState(false);
  const [campaignSuccessToast, setCampaignSuccessToast] = useState<string | null>(null);

  const handleTabSelect = (
    tabId: 'pairing' | 'group-status' | 'autotag' | 'queue' | 'admins' | 'commands' | 'broadcast' | 'groups' | 'database' | 'deployment' | 'logs'
  ) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
    if (tabId === 'groups' || tabId === 'group-status') {
      fetchGroups();
      fetchCampaignHistory();
    }
    if (tabId === 'admins') fetchAdmins();
    if (tabId === 'queue') fetchQueue();
  };
  const [countryCode, setCountryCode] = useState('+234');
  const [phoneInput, setPhoneInput] = useState('');
  const [pairingLoading, setPairingLoading] = useState(false);
  const [pairingError, setPairingError] = useState<string | null>(null);

  // Broadcast state
  const [broadcastJid, setBroadcastJid] = useState('');
  const [broadcastMessage, setBroadcastMessage] = useState('Important announcement to all group members!');
  const [broadcastSender, setBroadcastSender] = useState('');
  const [broadcastLoading, setBroadcastLoading] = useState(false);
  const [broadcastResponse, setBroadcastResponse] = useState<any>(null);
  const [broadcastError, setBroadcastError] = useState<string | null>(null);

  // Admin management state
  const [newAdminPhone, setNewAdminPhone] = useState('');
  const [newAdminName, setNewAdminName] = useState('');
  const [newAdminRole, setNewAdminRole] = useState<'admin' | 'superadmin' | 'moderator'>('admin');
  const [adminActionLoading, setAdminActionLoading] = useState(false);

  // Bot Identity & Branding state
  const [botName, setBotName] = useState('GGD META AI');
  const [showBotNameModal, setShowBotNameModal] = useState(false);
  const [botNameInput, setBotNameInput] = useState('GGD META AI');
  const [botNameLoading, setBotNameLoading] = useState(false);
  const [botNameSuccess, setBotNameSuccess] = useState(false);

  // Broadcast state additions
  const [broadcastSilent, setBroadcastSilent] = useState(false);

  // Auto-Tag & Automation Settings state
  const [autoTagEnabled, setAutoTagEnabled] = useState(true);
  const [autoTagTrigger, setAutoTagTrigger] = useState<'all' | 'keyword'>('all');
  const [autoTagKeyword, setAutoTagKeyword] = useState('.everyone');
  const [cooldownSeconds, setCooldownSeconds] = useState(3);
  const [mentionFormat, setMentionFormat] = useState<'announcement' | 'standard' | 'compact' | 'silent'>('announcement');
  const [silentTagEnabled, setSilentTagEnabled] = useState(false);
  const [statusAutoView, setStatusAutoView] = useState(true);
  const [statusAutoReact, setStatusAutoReact] = useState(true);
  const [statusReactEmoji, setStatusReactEmoji] = useState('❤️');
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Schema state
  const [schemaText, setSchemaText] = useState<string>('');

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Direct Cloud Run persistent backend URL (hosting Baileys WhatsApp WebSocket and Cloud SQL PostgreSQL connection)
  const DIRECT_PERSISTENT_BACKEND = 'https://ais-dev-hsblii7uqrvcik2nynq2rw-44864405563.europe-west2.run.app';

  // Smart backend URL determination:
  // 1. Explicit environment variable (VITE_BACKEND_URL)
  // 2. Custom override from localStorage (if configured)
  // 3. When deployed on Vercel: automatically connects directly to DIRECT_PERSISTENT_BACKEND
  // 4. In local development or same-host container: uses relative paths (/api)
  const [backendUrl, setBackendUrl] = useState<string>(() => {
    const saved = localStorage.getItem('baileys_backend_url');
    if (saved) return saved.replace(/\/+$/, '');
    if (import.meta.env.VITE_BACKEND_URL) return import.meta.env.VITE_BACKEND_URL.replace(/\/+$/, '');
    if (typeof window !== 'undefined') {
      const hostname = window.location.hostname;
      if (hostname.includes('vercel.app') || hostname.includes('now.sh')) {
        return DIRECT_PERSISTENT_BACKEND;
      }
    }
    return '';
  });

  const [backendLatency, setBackendLatency] = useState<number | null>(null);
  const [isBackendOnline, setIsBackendOnline] = useState<boolean>(true);
  const [showDirectDetails, setShowDirectDetails] = useState<boolean>(false);

  /**
   * Universal, safe API Fetch wrapper that NEVER throws SyntaxError: Unexpected token
   * Communicates directly with the persistent backend and handles seamless fallback.
   */
  const safeApiFetch = async (path: string, options?: RequestInit): Promise<any> => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const targetUrl = backendUrl ? `${backendUrl.replace(/\/+$/, '')}${cleanPath}` : cleanPath;

    try {
      const startTime = performance.now();
      let res = await fetch(targetUrl, options);
      
      // If relative call fails on Vercel or foreign host, auto-fallback directly to DIRECT_PERSISTENT_BACKEND
      if (!res.ok && !backendUrl && typeof window !== 'undefined' && !window.location.hostname.includes('localhost')) {
        try {
          const directFallbackUrl = `${DIRECT_PERSISTENT_BACKEND}${cleanPath}`;
          const fallbackRes = await fetch(directFallbackUrl, options);
          if (fallbackRes.ok || fallbackRes.status === 202) {
            res = fallbackRes;
            setBackendUrl(DIRECT_PERSISTENT_BACKEND);
          }
        } catch {
          // Keep original response
        }
      }

      const latency = Math.round(performance.now() - startTime);
      setBackendLatency(latency);
      setIsBackendOnline(true);

      const rawText = await res.text();
      let json: any = null;
      try {
        json = rawText ? JSON.parse(rawText) : null;
      } catch {
        // Response was not JSON
      }

      if (json && typeof json === 'object') {
        if (!res.ok && res.status !== 202) {
          throw new Error(json.error || json.message || `Server responded with status ${res.status}`);
        }
        return json;
      }

      if (!res.ok && res.status !== 202) {
        const cleanMsg = rawText.replace(/<[^>]*>/g, '').trim().slice(0, 140);
        throw new Error(cleanMsg || `Server responded with status ${res.status}`);
      }

      return { success: true, text: rawText };
    } catch (err: any) {
      setIsBackendOnline(false);
      throw new Error(err.message || 'Direct backend communication error');
    }
  };


  const fetchStatus = async () => {
    try {
      const data = await safeApiFetch('/api/status');
      if (data && data.status) {
        setStatus(data);
        if (data.config) {
          if (data.config.botName) {
            setBotName(data.config.botName);
          }
          if (typeof data.config.autoTagEnabled === 'boolean') {
            setAutoTagEnabled(data.config.autoTagEnabled);
          }
          if (data.config.autoTagTrigger) {
            setAutoTagTrigger(data.config.autoTagTrigger);
          }
          if (data.config.autoTagKeyword) {
            setAutoTagKeyword(data.config.autoTagKeyword);
          }
          if (typeof data.config.cooldownSeconds === 'number') {
            setCooldownSeconds(data.config.cooldownSeconds);
          }
          if (data.config.mentionFormat) {
            setMentionFormat(data.config.mentionFormat);
          }
          if (typeof data.config.silentTagEnabled === 'boolean') {
            setSilentTagEnabled(data.config.silentTagEnabled);
          }
          if (typeof data.config.statusAutoView === 'boolean') {
            setStatusAutoView(data.config.statusAutoView);
          }
          if (typeof data.config.statusAutoReact === 'boolean') {
            setStatusAutoReact(data.config.statusAutoReact);
          }
          if (data.config.statusReactEmoji) {
            setStatusReactEmoji(data.config.statusReactEmoji);
          }
        }
      }
    } catch (e) {
      console.warn('Status poll:', e);
    }
  };

  const fetchQueue = async () => {
    try {
      const [dStats, dJobs] = await Promise.all([
        safeApiFetch('/api/queue/stats'),
        safeApiFetch('/api/queue/jobs'),
      ]);
      if (dStats?.stats) setQueueStats(dStats.stats);
      if (dJobs?.jobs) setQueueJobs(dJobs.jobs);
    } catch (e) {
      console.warn('Queue poll:', e);
    }
  };

  const fetchAdmins = async () => {
    try {
      const data = await safeApiFetch('/api/admins');
      if (data?.admins) setAdmins(data.admins);
    } catch (e) {
      console.warn('Admins poll:', e);
    }
  };

  const fetchLogs = async () => {
    try {
      const data = await safeApiFetch('/api/logs');
      if (data?.logs) setLogs(data.logs);
    } catch (e) {
      console.warn('Logs poll:', e);
    }
  };

  const fetchGroups = async () => {
    try {
      const data = await safeApiFetch('/api/groups');
      if (data?.groups) {
        setGroups(data.groups);
        if (data.ignoredGroups && Array.isArray(data.ignoredGroups)) {
          setIgnoredGroupIds(data.ignoredGroups);
        }
        // Auto-select active non-ignored groups if selection is empty
        setCampaignSelectedGroupIds((prev) => {
          if (prev.length === 0) {
            const ignoredSet = new Set(data.ignoredGroups || []);
            return data.groups.filter((g: any) => !ignoredSet.has(g.id)).map((g: any) => g.id);
          }
          return prev;
        });
      }
    } catch (e) {
      console.warn('Groups poll:', e);
    }
  };

  const fetchCampaignHistory = async () => {
    try {
      const data = await safeApiFetch('/api/campaign/history');
      if (data?.campaigns) {
        setCampaignHistory(data.campaigns);
      }
    } catch (e) {
      console.warn('Campaign history poll:', e);
    }
  };

  const handleToggleIgnoreGroup = async (groupJid: string) => {
    try {
      const res = await safeApiFetch('/api/campaign/toggle-ignore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groupJid }),
      });
      if (res?.success) {
        setIgnoredGroupIds((prev) => {
          if (res.isIgnored) {
            return [...prev.filter((id) => id !== groupJid), groupJid];
          } else {
            return prev.filter((id) => id !== groupJid);
          }
        });
        // If newly ignored, unselect from campaign
        if (res.isIgnored) {
          setCampaignSelectedGroupIds((prev) => prev.filter((id) => id !== groupJid));
        } else {
          // If un-ignored, re-add to campaign selection
          setCampaignSelectedGroupIds((prev) => Array.from(new Set([...prev, groupJid])));
        }
        fetchGroups();
      }
    } catch (err: any) {
      console.error('Failed to toggle ignore on group:', err);
    }
  };

  const handleLaunchCampaign = async () => {
    if (!campaignMessage.trim()) {
      alert('Please enter a status message or announcement text.');
      return;
    }
    if (campaignSelectedGroupIds.length === 0) {
      alert('Please select at least 1 group to post your status to, or ensure not all groups are ignored.');
      return;
    }

    setCampaignLoading(true);
    setShowCampaignModal(true);
    setActiveCampaignResult(null);

    try {
      const payload = {
        title: campaignTitle.trim(),
        message: campaignMessage.trim(),
        targetGroupJids: campaignSelectedGroupIds,
        ignoredGroupJids: ignoredGroupIds,
        tagMembers: campaignTagMembers,
        silentTag: campaignSilentTag,
        postToStatusBroadcast: campaignPostToStatus,
        pacingDelayMs: campaignPacing,
      };

      const res = await safeApiFetch('/api/campaign/post', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res?.campaign) {
        setActiveCampaignResult(res.campaign);
        setCampaignHistory((prev) => [res.campaign, ...prev]);
        setCampaignSuccessToast(`Campaign completed! ${res.campaign.postedCount} groups posted successfully.`);
        setTimeout(() => setCampaignSuccessToast(null), 6000);
      } else {
        throw new Error(res?.error || 'Failed to execute campaign');
      }
    } catch (err: any) {
      alert(`Campaign error: ${err.message}`);
    } finally {
      setCampaignLoading(false);
      fetchLogs();
    }
  };

  const fetchSchema = async () => {
    try {
      const data = await safeApiFetch('/api/schema');
      if (typeof data === 'string') setSchemaText(data);
      else if (data?.text) setSchemaText(data.text);
    } catch (e) {
      console.warn('Schema fetch:', e);
    }
  };

  useEffect(() => {
    fetchStatus();
    fetchLogs();
    fetchSchema();
    fetchQueue();
    fetchAdmins();
    fetchGroups();
    fetchCampaignHistory();
    const interval = setInterval(() => {
      fetchStatus();
      fetchLogs();
      fetchQueue();
    }, 3000);
    return () => clearInterval(interval);
  }, [backendUrl]);

  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phoneInput) {
      setPairingError('Please enter your phone number');
      return;
    }
    setPairingLoading(true);
    setPairingError(null);
    try {
      const cleanLocal = phoneInput.replace(/[^0-9]/g, '').replace(/^0+/, '');
      const fullPhone = `${countryCode.replace(/[^0-9]/g, '')}${cleanLocal}`;

      const data = await safeApiFetch('/api/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phoneNumber: fullPhone }),
      });
      if (!data?.success) {
        throw new Error(data?.error || 'Failed to request pairing code');
      }
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      setPairingError(err.message);
    } finally {
      setPairingLoading(false);
    }
  };

  const handleSendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastJid || !broadcastMessage) {
      setBroadcastError('Please provide both a group JID and message text.');
      return;
    }
    setBroadcastLoading(true);
    setBroadcastError(null);
    setBroadcastResponse(null);
    try {
      const data = await safeApiFetch('/send-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          groupJid: broadcastJid.trim(),
          message: broadcastMessage.trim(),
          senderJid: broadcastSender.trim() || undefined,
        }),
      });
      setBroadcastResponse(data);
      fetchQueue();
      fetchLogs();
    } catch (err: any) {
      setBroadcastError(err.message);
    } finally {
      setBroadcastLoading(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAdminPhone) return;
    setAdminActionLoading(true);
    try {
      await safeApiFetch('/api/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jid: newAdminPhone,
          name: newAdminName || `Admin (${newAdminPhone})`,
          role: newAdminRole,
        }),
      });
      setNewAdminPhone('');
      setNewAdminName('');
      fetchAdmins();
      fetchLogs();
    } catch (err: any) {
      console.error(err);
    } finally {
      setAdminActionLoading(false);
    }
  };

  const handleDeleteAdmin = async (jid: string) => {
    if (!confirm(`Revoke admin privileges for ${jid}?`)) return;
    try {
      await safeApiFetch(`/api/admins/${encodeURIComponent(jid)}`, { method: 'DELETE' });
      fetchAdmins();
      fetchLogs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      await safeApiFetch(`/api/queue/retry/${jobId}`, { method: 'POST' });
      fetchQueue();
      fetchLogs();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateBotName = async (newName: string) => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    setBotNameLoading(true);
    try {
      await safeApiFetch('/api/bot-name', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed }),
      });
      setBotName(trimmed);
      setBotNameSuccess(true);
      setTimeout(() => {
        setBotNameSuccess(false);
        setShowBotNameModal(false);
      }, 1500);
      fetchStatus();
      fetchLogs();
    } catch (err: any) {
      console.error('Failed to update bot name:', err);
    } finally {
      setBotNameLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await safeApiFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          botName,
          autoTagEnabled,
          autoTagTrigger,
          autoTagKeyword,
          cooldownSeconds,
          mentionFormat,
          silentTagEnabled,
          statusAutoView,
          statusAutoReact,
          statusReactEmoji,
        }),
      });
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
      fetchStatus();
    } catch (err) {
      console.error(err);
    }
  };

  const handleLogout = async () => {
    if (!confirm('Are you sure you want to disconnect and clear your session from PostgreSQL?')) {
      return;
    }
    try {
      await safeApiFetch('/api/session/clear', { method: 'POST' });
      fetchStatus();
      fetchLogs();
    } catch (e) {
      console.error(e);
    }
  };

  const formatUptime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const menuCategories = [
    {
      title: 'CORE ENGINE',
      items: [
        {
          id: 'pairing',
          label: 'Pairing & Connection',
          icon: Smartphone,
          badge:
            status?.status === 'connected'
              ? 'Connected'
              : status?.status === 'awaiting_code'
              ? 'Code Ready'
              : status?.status === 'connecting'
              ? 'Connecting'
              : 'Disconnected',
          badgeColor:
            status?.status === 'connected'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
              : status?.status === 'awaiting_code'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse'
              : 'bg-slate-800 text-slate-400 border border-slate-700',
        },
        {
          id: 'commands',
          label: 'WhatsApp Commands',
          icon: MessageSquare,
          badge: '8 cmds',
          badgeColor: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30',
        },
        {
          id: 'groups',
          label: 'Group Explorer',
          icon: Users,
          badge: groups.length > 0 ? `${groups.length}` : null,
          badgeColor: 'bg-teal-500/20 text-teal-300 border border-teal-500/30',
        },
      ],
    },
    {
      title: 'CAMPAIGNS & STATUS',
      items: [
        {
          id: 'group-status',
          label: '1-Click Group Status Poster',
          icon: Megaphone,
          badge: `${groups.filter(g => !ignoredGroupIds.includes(g.id)).length} Targets`,
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold',
        },
      ],
    },
    {
      title: 'AUTOMATION & QUEUE',
      items: [
        {
          id: 'queue',
          label: 'Message Queue (BullMQ)',
          icon: ListOrdered,
          badge: queueStats ? `${queueStats.queueLength}` : null,
          badgeColor: 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30',
        },
        {
          id: 'autotag',
          label: 'Auto-Tag Settings',
          icon: Zap,
          badge: autoTagEnabled ? 'Active' : 'Off',
          badgeColor: autoTagEnabled
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            : 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
        },
        {
          id: 'broadcast',
          label: 'Broadcast API (POST)',
          icon: Send,
          badge: 'REST',
          badgeColor: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30',
        },
      ],
    },
    {
      title: 'SYSTEM & CLOUD',
      items: [
        {
          id: 'admins',
          label: 'Admins & RBAC',
          icon: Shield,
          badge: admins.length > 0 ? `${admins.length}` : null,
          badgeColor: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30',
        },
        {
          id: 'database',
          label: 'Google Cloud SQL',
          icon: Database,
          badge: status?.isDatabaseConnected ? 'PostgreSQL' : 'In-Memory',
          badgeColor: status?.isDatabaseConnected
            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30',
        },
        {
          id: 'deployment',
          label: 'Cloud Run Deploy',
          icon: Server,
          badge: 'Docker',
          badgeColor: 'bg-slate-700 text-slate-300 border border-slate-600',
        },
        {
          id: 'logs',
          label: 'Activity Logs',
          icon: Terminal,
          badge: logs.length > 0 ? `${logs.length}` : null,
          badgeColor: 'bg-slate-800 text-slate-400 border border-slate-700',
        },
      ],
    },
  ];

  const currentTabLabel =
    menuCategories.flatMap((c) => c.items).find((item) => item.id === activeTab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans selection:bg-emerald-500/30 selection:text-emerald-300 antialiased">
      {/* ====================================================================== */}
      {/* DESKTOP SIDEBAR NAVIGATION                                             */}
      {/* ====================================================================== */}
      <aside className="hidden lg:flex flex-col w-72 xl:w-80 shrink-0 bg-slate-900/95 border-r border-slate-800/80 sticky top-0 h-screen z-30 shadow-2xl">
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800/80 bg-slate-900/50 backdrop-blur">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 via-teal-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-emerald-500/25 ring-1 ring-white/20 shrink-0">
              <Radio className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center space-x-1.5">
                <h1 className="font-bold text-base text-white tracking-tight truncate">
                  {status?.config.botName || botName || 'GGD META AI'}
                </h1>
                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shrink-0">
                  Cloud SQL
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setBotNameInput(botName);
                  setShowBotNameModal(true);
                }}
                className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-1 cursor-pointer transition-colors mt-0.5"
                title="Manage Bot Name"
              >
                <span>Manage Bot Name</span>
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Categories */}
        <div className="flex-1 px-3 py-4 space-y-6 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
          {menuCategories.map((cat) => (
            <div key={cat.title}>
              <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                <span>{cat.title}</span>
              </div>
              <nav className="space-y-1">
                {cat.items.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => handleTabSelect(tab.id as any)}
                      className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium rounded-xl transition-all cursor-pointer text-left group ${
                        active
                          ? 'bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent text-emerald-300 border-l-3 border-emerald-400 font-semibold shadow-inner'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 transition-colors ${
                            active ? 'text-emerald-400' : 'text-slate-400 group-hover:text-slate-300'
                          }`}
                        />
                        <span className="truncate">{tab.label}</span>
                      </div>
                      {tab.badge && (
                        <span
                          className={`px-2 py-0.5 text-[10px] font-semibold rounded-full shrink-0 ${tab.badgeColor}`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </div>

        {/* Sidebar Footer with PWA Install Card & Bot Session info */}
        <div className="p-3.5 border-t border-slate-800/80 space-y-3 bg-slate-900/40">
          {/* PWA In-App Install Card */}
          <PWAInstallButton variant="sidebar" />

          {/* Connected User / Session Card */}
          <div className="p-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 min-w-0">
              <span
                className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                  status?.status === 'connected'
                    ? 'bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400'
                    : status?.status === 'awaiting_code'
                    ? 'bg-amber-400 animate-ping'
                    : status?.status === 'connecting'
                    ? 'bg-blue-400 animate-pulse'
                    : 'bg-rose-400'
                }`}
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-200 truncate">
                  {status?.userName || (status?.userJid ? status.userJid.split('@')[0] : 'WhatsApp Bot')}
                </p>
                <p className="text-[10px] text-slate-400 truncate font-mono">
                  {status?.userJid || status?.config.sessionId}
                </p>
              </div>
            </div>
            {status?.status === 'connected' && (
              <button
                onClick={handleLogout}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-700/60 transition cursor-pointer"
                title="Disconnect & Clear Session"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* ====================================================================== */}
      {/* MOBILE SLIDE-OVER DRAWER NAVIGATION                                     */}
      {/* ====================================================================== */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden animate-in fade-in duration-200">
          <div
            className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-80 max-w-[85vw] bg-slate-900 border-r border-slate-800 flex flex-col h-full z-10 shadow-2xl">
            {/* Mobile Drawer Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white">
                  <Radio className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-bold text-sm text-white truncate max-w-[170px]">
                    {status?.config.botName || botName || 'GGD META AI'}
                  </h2>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setBotNameInput(botName);
                      setShowBotNameModal(true);
                    }}
                    className="text-[11px] text-emerald-400 hover:text-emerald-300 font-medium flex items-center space-x-0.5 cursor-pointer mt-0.5"
                  >
                    <span>Manage Name</span>
                    <ChevronRight className="w-2.5 h-2.5" />
                  </button>
                </div>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Mobile Drawer Navigation list */}
            <div className="flex-1 px-3 py-4 space-y-6 overflow-y-auto">
              {menuCategories.map((cat) => (
                <div key={cat.title}>
                  <div className="px-3 mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {cat.title}
                  </div>
                  <nav className="space-y-1">
                    {cat.items.map((tab) => {
                      const Icon = tab.icon;
                      const active = activeTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          onClick={() => handleTabSelect(tab.id as any)}
                          className={`w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium rounded-xl transition-all cursor-pointer text-left ${
                            active
                              ? 'bg-gradient-to-r from-emerald-500/20 via-teal-500/10 to-transparent text-emerald-300 border-l-3 border-emerald-400 font-semibold'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                          }`}
                        >
                          <div className="flex items-center space-x-3 min-w-0">
                            <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
                            <span className="truncate">{tab.label}</span>
                          </div>
                          {tab.badge && (
                            <span
                              className={`px-2 py-0.5 text-[10px] font-semibold rounded-full shrink-0 ${tab.badgeColor}`}
                            >
                              {tab.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </div>
              ))}
            </div>

            {/* Mobile Drawer Footer with PWA Install */}
            <div className="p-3 border-t border-slate-800 space-y-2">
              <PWAInstallButton variant="sidebar" />
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================== */}
      {/* MAIN CONTENT CONTAINER                                                 */}
      {/* ====================================================================== */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 lg:pb-0">
        {/* Top Header Bar */}
        <header className="border-b border-slate-800/80 bg-slate-900/80 backdrop-blur sticky top-0 z-40">
          <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center space-x-3">
              {/* Mobile Menu Hamburger */}
              <button
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition border border-slate-700/80 cursor-pointer"
                aria-label="Open Navigation Menu"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Active Tab Breadcrumb / Title */}
              <div>
                <div className="flex items-center space-x-2">
                  <span className="hidden sm:inline text-xs text-slate-400">Dashboard /</span>
                  <h2 className="font-bold text-sm sm:text-base text-white tracking-tight flex items-center space-x-1.5">
                    <span>{currentTabLabel}</span>
                  </h2>
                </div>
              </div>
            </div>

            {/* Header Right Actions */}
            <div className="flex items-center space-x-2 sm:space-x-3">
              {/* Status Badge */}
              <div className="flex items-center space-x-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-800/80 border border-slate-700/80 text-xs">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    status?.status === 'connected'
                      ? 'bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400'
                      : status?.status === 'awaiting_code'
                      ? 'bg-amber-400 animate-ping'
                      : status?.status === 'connecting'
                      ? 'bg-blue-400 animate-pulse'
                      : 'bg-rose-400'
                  }`}
                />
                <span className="font-medium capitalize text-slate-200 hidden xs:inline">
                  {status?.status === 'connected'
                    ? 'Connected'
                    : status?.status === 'awaiting_code'
                    ? 'Pairing Active'
                    : status?.status === 'connecting'
                    ? 'Connecting...'
                    : status?.status === 'logged_out'
                    ? 'Logged Out'
                    : 'Disconnected'}
                </span>
              </div>

              {/* Header PWA Install Button */}
              <PWAInstallButton variant="header" />

              {/* Direct Backend & Cloud SQL Health Badge */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDirectDetails((prev) => !prev)}
                  className="flex items-center space-x-1.5 sm:space-x-2 px-2.5 sm:px-3 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs font-medium transition-all cursor-pointer shadow-sm"
                  title="Direct Real-Time Cloud SQL Backend (Click for connection details)"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isBackendOnline
                        ? 'bg-emerald-400 animate-pulse shadow-sm shadow-emerald-400'
                        : 'bg-rose-400'
                    }`}
                  />
                  <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="hidden md:inline font-medium text-slate-200">Direct Backend:</span>
                  <span className="font-mono text-emerald-400 text-[11px] truncate">
                    {backendLatency !== null ? `${backendLatency}ms` : 'Active'}
                  </span>
                </button>

                {/* Direct Connection Details Popover */}
                {showDirectDetails && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-4 z-50 text-xs text-slate-200 animate-in fade-in zoom-in-95 duration-150">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                      <div className="flex items-center space-x-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                        <span className="font-bold text-white text-sm">Direct Real-Time Backend</span>
                      </div>
                      <button
                        onClick={() => setShowDirectDetails(false)}
                        className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="py-3 space-y-2">
                      <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <span className="text-slate-400 text-[11px]">Vercel Connection</span>
                        <span className="font-semibold text-emerald-400 flex items-center space-x-1">
                          <Check className="w-3 h-3" />
                          <span>Direct Real-Time Edge Proxy</span>
                        </span>
                      </div>

                      <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <span className="text-slate-400 text-[11px]">Database</span>
                        <span className="font-semibold text-cyan-300">Google Cloud SQL (PostgreSQL)</span>
                      </div>

                      <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <span className="text-slate-400 text-[11px]">Region</span>
                        <span className="font-mono text-slate-300">europe-west2</span>
                      </div>

                      <div className="flex items-center justify-between p-2 rounded-lg bg-slate-950/80 border border-slate-800">
                        <span className="text-slate-400 text-[11px]">WhatsApp Socket</span>
                        <span className="font-semibold capitalize text-emerald-400">
                          {status?.status || 'Connecting...'}
                        </span>
                      </div>

                      <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-slate-400 text-[11px]">Direct Cloud Run URL</span>
                          <button
                            onClick={() => copyToClipboard(DIRECT_PERSISTENT_BACKEND, 'direct-backend-popover')}
                            className="text-emerald-400 hover:text-emerald-300 flex items-center space-x-1 text-[10px] cursor-pointer"
                          >
                            {copiedKey === 'direct-backend-popover' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>Copy</span>
                          </button>
                        </div>
                        <p className="font-mono text-[10px] text-indigo-300 break-all select-all">
                          {DIRECT_PERSISTENT_BACKEND}
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                      <span>Vercel Frontend Performance</span>
                      <span className="text-emerald-400 font-medium">Plug &amp; Play</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Refresh */}
              <button
                onClick={() => {
                  fetchStatus();
                  fetchLogs();
                  fetchQueue();
                  fetchAdmins();
                }}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700 cursor-pointer"
                title="Refresh All"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex-1 w-full">
        {/* Quick Stats Grid */}
        {/* Quick Stats Grid (Mobile Responsive, No Out-of-Frame Overflow) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mb-6">
          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Queue Backlog</span>
              <span className="p-1 rounded-lg bg-indigo-500/10 text-indigo-400">
                <ListOrdered className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-bold text-white mt-1.5 truncate">
              {queueStats?.queueLength || 0}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">{queueStats?.counts.completed || 0} completed</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Cloud SQL Keys</span>
              <span className="p-1 rounded-lg bg-cyan-500/10 text-cyan-400">
                <Database className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-bold text-cyan-400 mt-1.5 truncate">
              {status?.storedKeysCount ?? 0}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">
              {status?.isDatabaseConnected ? 'PostgreSQL Persistent' : 'In-Memory Fallback'}
            </span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Status Stories</span>
              <span className="p-1 rounded-lg bg-rose-500/10 text-rose-400">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-base sm:text-lg font-bold text-rose-300 mt-1.5 truncate flex items-center space-x-1">
              <span>👁️ {status?.stats.totalStatusesViewed || 0}</span>
              <span className="text-slate-500">|</span>
              <span>💖 {status?.stats.totalStatusesReacted || 0}</span>
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">
              Auto-viewed &amp; reacted
            </span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Admins</span>
              <span className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Shield className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-bold text-white mt-1.5 truncate">
              {admins.length}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">bot_admins RBAC</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Total Tagged</span>
              <span className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400">
                <Zap className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-bold text-white mt-1.5 truncate">
              {status?.stats.totalMessagesTagged || 0}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">Auto-tag &amp; .tagall</span>
          </div>

          <div className="bg-slate-900/60 border border-slate-800/80 rounded-xl p-3.5 shadow-sm min-w-0">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-400 truncate">Bot Uptime</span>
              <span className="p-1 rounded-lg bg-cyan-500/10 text-cyan-400">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="text-xl font-bold text-white mt-1.5 truncate">
              {formatUptime(status?.uptimeSeconds || 0)}
            </div>
            <span className="text-[10px] text-slate-500 mt-0.5 block truncate">{status?.config.botName || 'GGD META AI'}</span>
          </div>
        </div>

        {/* Toast Notification */}
        {campaignSuccessToast && (
          <div className="fixed top-20 right-4 z-50 p-4 rounded-xl bg-emerald-950/90 border border-emerald-500/50 text-emerald-200 text-xs shadow-2xl flex items-center space-x-2.5 animate-in slide-in-from-top-2 duration-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            <span className="font-medium">{campaignSuccessToast}</span>
          </div>
        )}

        {/* TAB: 1-CLICK GROUP STATUS & CAMPAIGN POSTER */}
        {activeTab === 'group-status' && (
          <div className="space-y-6">
            {/* Header Hero Banner */}
            <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/30 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />

              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                <div className="flex items-start space-x-3.5">
                  <div className="p-3 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-lg shadow-emerald-600/25 ring-1 ring-white/20 shrink-0">
                    <Megaphone className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center space-x-2">
                      <h2 className="text-xl font-bold text-white tracking-tight">
                        WhatsApp Groups Status &amp; Campaign Poster
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        1-Click Multi-Group
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
                      Automatically post status updates, marketing promotions, and alerts to all joined groups in one click. Target selected groups or permanently ignore sensitive groups so they are always excluded.
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    onClick={() => {
                      fetchGroups();
                      fetchCampaignHistory();
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh Groups</span>
                  </button>
                </div>
              </div>

              {/* Status Summary Metric Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-slate-800/80">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Joined Groups</span>
                  <div className="text-lg font-bold text-white mt-1 flex items-center space-x-1.5">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>{groups.length} Groups</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Campaign Targets</span>
                  <div className="text-lg font-bold text-emerald-400 mt-1 flex items-center space-x-1.5">
                    <CheckSquare className="w-4 h-4" />
                    <span>{campaignSelectedGroupIds.length} Selected</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Permanently Ignored</span>
                  <div className="text-lg font-bold text-rose-400 mt-1 flex items-center space-x-1.5">
                    <EyeOff className="w-4 h-4" />
                    <span>{ignoredGroupIds.length} Groups</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Audience Reach</span>
                  <div className="text-lg font-bold text-cyan-300 mt-1 flex items-center space-x-1.5">
                    <Radio className="w-4 h-4 text-cyan-400" />
                    <span>
                      {campaignSelectedGroupIds
                        .map((id) => groups.find((g) => g.id === id)?.participantCount || 0)
                        .reduce((a, b) => a + b, 0)}{' '}
                      Members
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Campaign Composer Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <div className="flex items-center space-x-2.5">
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">Compose Status Campaign</h3>
                    <p className="text-xs text-slate-400">Write your announcement or choose a quick template below</p>
                  </div>
                </div>

                {/* Quick Preset Template Buttons */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-slate-500 font-medium mr-1">Presets:</span>
                  {[
                    {
                      label: '📢 Announcement',
                      title: 'Official Community Announcement',
                      text: '📢 *OFFICIAL COMMUNITY ANNOUNCEMENT* 📢\n\nHello everyone! We have an important update regarding our community schedule and upcoming events. Please read through and react to stay informed!\n\n⚡ _Sent via GGD META AI_',
                    },
                    {
                      label: '⚡ Flash Promo',
                      title: 'Weekend Flash Promo',
                      text: '⚡ *LIMITED TIME FLASH PROMO* ⚡\n\n🎉 Exclusive offer for group members only! Get access to our latest drops and special discounts before they sell out. Drop a message to claim yours now!\n\n🔥 _Valid for the next 24 hours only._',
                    },
                    {
                      label: '🔔 Event Reminder',
                      title: 'Event & Briefing Reminder',
                      text: '🔔 *UPCOMING MEETING & BRIEFING* 🔔\n\n📅 Date: Today\n⏰ Time: 8:00 PM UTC\n📍 Topic: Weekly Roadmap, Signal Review & Q&A\n\nPlease make sure to join on time!',
                    },
                    {
                      label: '🚀 New Release',
                      title: 'New Feature Launch Notice',
                      text: '🚀 *MAJOR UPDATE LAUNCH* 🚀\n\nWe are excited to announce our brand new update is now live! Thank you for being an active part of our community. Check the pinned link for full release notes!',
                    },
                    {
                      label: '💬 Check-in',
                      title: 'Daily Community Check-in',
                      text: '👋 *GOOD MORNING / CHECK-IN* 👋\n\nWishing everyone a productive and successful day! Drop your wins, updates, or questions below. Let\'s make this day count!',
                    },
                  ].map((preset, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setCampaignTitle(preset.title);
                        setCampaignMessage(preset.text);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 text-[11px] font-medium transition cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Campaign Title & Formatting Bar */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1">
                    Campaign Internal Title
                  </label>
                  <input
                    type="text"
                    value={campaignTitle}
                    onChange={(e) => setCampaignTitle(e.target.value)}
                    placeholder="e.g. Weekend Flash Sale Promo"
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Status &amp; Announcement Content
                    </label>
                    <div className="flex items-center space-x-1">
                      <button
                        type="button"
                        onClick={() => setCampaignMessage((prev) => `${prev} *Bold Text*`)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs font-bold border border-slate-700 cursor-pointer"
                        title="Add Bold format"
                      >
                        B
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignMessage((prev) => `${prev} _Italic Text_`)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs italic border border-slate-700 cursor-pointer"
                        title="Add Italic format"
                      >
                        I
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignMessage((prev) => `${prev} ~Strike Text~`)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs line-through border border-slate-700 cursor-pointer"
                        title="Add Strikethrough format"
                      >
                        S
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignMessage((prev) => `${prev} \`\`\`Code Block\`\`\``)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 hover:text-white text-xs font-mono border border-slate-700 cursor-pointer"
                        title="Add Code block format"
                      >
                        &lt;/&gt;
                      </button>
                      <button
                        type="button"
                        onClick={() => setCampaignMessage((prev) => `${prev}\n\n[AUTO_TAG_BOT]`)}
                        className="px-2 py-0.5 rounded bg-slate-800 text-emerald-400 hover:text-emerald-300 text-xs border border-slate-700 cursor-pointer"
                        title="Add tag trigger"
                      >
                        @tag
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={5}
                    value={campaignMessage}
                    onChange={(e) => setCampaignMessage(e.target.value)}
                    placeholder="Type the message you want to post across all WhatsApp groups..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl p-3.5 text-sm text-white placeholder-slate-500 font-sans leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <div className="flex items-center justify-between mt-1 text-[11px] text-slate-500">
                    <span>Supports WhatsApp markdown (*bold*, _italic_, ~strikethrough~)</span>
                    <span>{campaignMessage.length} characters</span>
                  </div>
                </div>

                {/* Delivery Options Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={campaignTagMembers}
                        onChange={(e) => setCampaignTagMembers(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-700 bg-slate-900 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-200">Tag Group Members (@everyone)</span>
                    </label>
                    <p className="text-[11px] text-slate-400 leading-tight">
                      Mentions group participants so their phones notify them of the announcement.
                    </p>
                    {campaignTagMembers && (
                      <label className="flex items-center space-x-1.5 pt-1 text-[11px] text-teal-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={campaignSilentTag}
                          onChange={(e) => setCampaignSilentTag(e.target.checked)}
                          className="w-3.5 h-3.5 rounded text-teal-500 border-slate-700 bg-slate-900 cursor-pointer"
                        />
                        <span>Silent Notification (Invisible Mention)</span>
                      </label>
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-2">
                    <label className="flex items-center space-x-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={campaignPostToStatus}
                        onChange={(e) => setCampaignPostToStatus(e.target.checked)}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 border-slate-700 bg-slate-900 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-slate-200">Post to WhatsApp Status Story</span>
                    </label>
                    <p className="text-[11px] text-slate-400 leading-tight">
                      Publishes the same message to your WhatsApp Status (<code className="text-emerald-400">status@broadcast</code>) for your personal contacts.
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
                    <label className="block text-xs font-bold text-slate-200">Pacing Delay Between Groups</label>
                    <p className="text-[11px] text-slate-400 leading-tight mb-2">
                      Prevents WhatsApp socket flood limits.
                    </p>
                    <div className="flex items-center space-x-1.5">
                      {[
                        { label: '1.0s', val: 1000 },
                        { label: '1.2s (Rec)', val: 1200 },
                        { label: '2.0s', val: 2000 },
                        { label: '3.0s', val: 3000 },
                      ].map((item) => (
                        <button
                          key={item.val}
                          type="button"
                          onClick={() => setCampaignPacing(item.val)}
                          className={`flex-1 py-1 rounded text-[11px] font-medium border transition cursor-pointer ${
                            campaignPacing === item.val
                              ? 'bg-emerald-600 text-white border-emerald-500'
                              : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Group Targeting & Ignore Manager Section */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <Users className="w-5 h-5 text-emerald-400" />
                    <span>Select Target Groups &amp; Manage Ignored Groups</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Choose which groups receive this post. Groups marked as <strong>Ignored</strong> will never receive campaigns, even when clicking "Select All".
                  </p>
                </div>

                {/* Filter and Bulk Selection Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nonIgnored = groups.filter((g) => !ignoredGroupIds.includes(g.id)).map((g) => g.id);
                      setCampaignSelectedGroupIds(nonIgnored);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-medium transition cursor-pointer"
                  >
                    Select All Active
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampaignSelectedGroupIds([])}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-medium transition cursor-pointer"
                  >
                    Deselect All
                  </button>
                </div>
              </div>

              {/* Search & Filter Tabs */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center space-x-1.5 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setCampaignFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      campaignFilter === 'all'
                        ? 'bg-slate-800 text-white border border-slate-700 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All Groups ({groups.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampaignFilter('active')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      campaignFilter === 'active'
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Selected Targets ({campaignSelectedGroupIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCampaignFilter('ignored')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      campaignFilter === 'ignored'
                        ? 'bg-rose-950/60 text-rose-300 border border-rose-500/30 shadow-sm'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Ignored Groups ({ignoredGroupIds.length})
                  </button>
                </div>

                <div className="w-full sm:w-64">
                  <input
                    type="text"
                    value={campaignSearch}
                    onChange={(e) => setCampaignSearch(e.target.value)}
                    placeholder="Filter groups by name or JID..."
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3.5 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Group Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto pr-1">
                {groups
                  .filter((group) => {
                    const isIgnored = ignoredGroupIds.includes(group.id);
                    const isSelected = campaignSelectedGroupIds.includes(group.id);
                    if (campaignFilter === 'active' && !isSelected) return false;
                    if (campaignFilter === 'ignored' && !isIgnored) return false;
                    if (campaignSearch) {
                      const q = campaignSearch.toLowerCase();
                      return group.subject.toLowerCase().includes(q) || group.id.toLowerCase().includes(q);
                    }
                    return true;
                  })
                  .map((group) => {
                    const isIgnored = ignoredGroupIds.includes(group.id);
                    const isSelected = campaignSelectedGroupIds.includes(group.id);

                    return (
                      <div
                        key={group.id}
                        className={`p-4 rounded-xl border transition-all ${
                          isIgnored
                            ? 'bg-rose-950/15 border-rose-900/40 opacity-80'
                            : isSelected
                            ? 'bg-slate-950 border-emerald-500/40 shadow-sm ring-1 ring-emerald-500/20'
                            : 'bg-slate-950/60 border-slate-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start space-x-3 min-w-0">
                            {/* Selection Checkbox */}
                            <button
                              type="button"
                              disabled={isIgnored}
                              onClick={() => {
                                if (isIgnored) return;
                                if (isSelected) {
                                  setCampaignSelectedGroupIds((prev) => prev.filter((id) => id !== group.id));
                                } else {
                                  setCampaignSelectedGroupIds((prev) => [...prev, group.id]);
                                }
                              }}
                              className={`mt-0.5 p-1 rounded-md transition cursor-pointer ${
                                isIgnored
                                  ? 'text-slate-600 cursor-not-allowed'
                                  : isSelected
                                  ? 'text-emerald-400 bg-emerald-500/10'
                                  : 'text-slate-500 hover:text-slate-300'
                              }`}
                            >
                              {isSelected ? (
                                <CheckSquare className="w-5 h-5 text-emerald-400" />
                              ) : (
                                <Square className="w-5 h-5" />
                              )}
                            </button>

                            <div className="min-w-0">
                              <h4 className="font-semibold text-sm text-white truncate" title={group.subject}>
                                {group.subject}
                              </h4>
                              <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">{group.id}</p>
                              <div className="flex items-center space-x-2 mt-2">
                                <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-300 border border-slate-700">
                                  👥 {group.participantCount || 0} Members
                                </span>

                                {isIgnored ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30 flex items-center space-x-1">
                                    <EyeOff className="w-3 h-3" />
                                    <span>IGNORED (Excluded)</span>
                                  </span>
                                ) : isSelected ? (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                    ✓ Active Target
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-slate-400">
                                    Not Selected
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Toggle Ignore Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleIgnoreGroup(group.id)}
                            className={`p-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 flex items-center space-x-1 border ${
                              isIgnored
                                ? 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                                : 'bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border-rose-500/20'
                            }`}
                            title={isIgnored ? 'Un-ignore group to include in campaigns' : 'Ignore group from all future campaigns'}
                          >
                            {isIgnored ? (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Un-ignore</span>
                              </>
                            ) : (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Ignore Group</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>

              {/* 1-Click Launch Action Banner */}
              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-950/80 p-4 rounded-xl border border-emerald-500/20">
                <div>
                  <div className="text-sm font-bold text-white flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>
                      Ready to launch to {campaignSelectedGroupIds.length} groups ({ignoredGroupIds.length} ignored)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Every member in selected groups will receive your status update{campaignTagMembers ? ' with announcement tags' : ''}.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={campaignLoading || campaignSelectedGroupIds.length === 0 || !campaignMessage.trim()}
                  onClick={handleLaunchCampaign}
                  className="px-6 py-3 rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm shadow-xl shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2.5 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer shrink-0"
                >
                  {campaignLoading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Posting Campaign Status...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Post Status to {campaignSelectedGroupIds.length} Groups with 1-Click</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Campaign Execution Progress Modal */}
            {showCampaignModal && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
                <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-xl max-h-[85vh] overflow-y-auto shadow-2xl p-6 relative text-slate-200">
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                    <div className="flex items-center space-x-2.5">
                      <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                        <Megaphone className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-bold text-white">Campaign Execution Status</h3>
                        <p className="text-xs text-slate-400">{campaignTitle}</p>
                      </div>
                    </div>
                    {!campaignLoading && (
                      <button
                        onClick={() => setShowCampaignModal(false)}
                        className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    )}
                  </div>

                  <div className="py-4 space-y-4">
                    {/* Live Progress Bar */}
                    <div>
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-400">Delivery Progress</span>
                        <span className="font-bold text-emerald-400">
                          {activeCampaignResult
                            ? `${activeCampaignResult.postedCount} / ${activeCampaignResult.targetCount} Groups (${Math.round((activeCampaignResult.postedCount / Math.max(1, activeCampaignResult.targetCount)) * 100)}%)`
                            : campaignLoading
                            ? 'Delivering...'
                            : 'Pending'}
                        </span>
                      </div>
                      <div className="w-full bg-slate-950 rounded-full h-2.5 overflow-hidden border border-slate-800">
                        <div
                          className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full transition-all duration-300 rounded-full"
                          style={{
                            width: activeCampaignResult
                              ? `${Math.min(100, Math.round((activeCampaignResult.postedCount / Math.max(1, activeCampaignResult.targetCount)) * 100))}%`
                              : campaignLoading
                              ? '50%'
                              : '0%',
                          }}
                        />
                      </div>
                    </div>

                    {/* Summary Counters */}
                    {activeCampaignResult && (
                      <div className="grid grid-cols-3 gap-2.5">
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Posted</span>
                          <p className="text-base font-bold text-emerald-400 mt-0.5">{activeCampaignResult.postedCount}</p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Failed</span>
                          <p className="text-base font-bold text-rose-400 mt-0.5">{activeCampaignResult.failedCount}</p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-center">
                          <span className="text-[10px] uppercase font-bold text-slate-400">Ignored Groups</span>
                          <p className="text-base font-bold text-slate-300 mt-0.5">{activeCampaignResult.ignoredCount}</p>
                        </div>
                      </div>
                    )}

                    {/* Delivery Log Checklist */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Group Delivery Breakdown</h4>
                      <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                        {activeCampaignResult?.details.map((item, idx) => (
                          <div
                            key={idx}
                            className={`p-2 rounded-lg text-xs flex items-center justify-between border ${
                              item.success
                                ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-200'
                                : 'bg-rose-950/30 border-rose-500/20 text-rose-200'
                            }`}
                          >
                            <div className="flex items-center space-x-2 truncate">
                              {item.success ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              )}
                              <span className="font-medium truncate">{item.groupSubject}</span>
                              <span className="text-[10px] opacity-75">({item.participantCount || 0} members)</span>
                            </div>
                            <span className="font-mono text-[10px] shrink-0">
                              {item.success ? 'Delivered' : item.error || 'Failed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex justify-end space-x-2">
                    <button
                      type="button"
                      disabled={campaignLoading}
                      onClick={() => setShowCampaignModal(false)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium transition cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Campaign History Table */}
            {campaignHistory.length > 0 && (
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-2.5">
                    <Calendar className="w-4 h-4 text-emerald-400" />
                    <h3 className="text-base font-bold text-white">Campaign History &amp; Logs</h3>
                  </div>
                  <span className="text-xs text-slate-400">{campaignHistory.length} Past Campaigns</span>
                </div>

                <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                  {campaignHistory.map((camp) => (
                    <div
                      key={camp.id}
                      className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-white truncate">{camp.title || 'Status Campaign'}</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              camp.status === 'completed'
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {camp.status.toUpperCase()}
                          </span>
                        </div>
                        <p className="text-slate-400 text-[11px] truncate max-w-xl font-mono">
                          "{camp.message}"
                        </p>
                        <span className="text-[10px] text-slate-500">
                          {new Date(camp.createdAt).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex items-center space-x-3 shrink-0">
                        <div className="text-right">
                          <span className="text-emerald-400 font-bold block">{camp.postedCount} Delivered</span>
                          <span className="text-[10px] text-slate-400">{camp.ignoredCount} Ignored</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveCampaignResult(camp);
                            setShowCampaignModal(true);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB: COMMANDS DIRECTORY */}
        {activeTab === 'commands' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center space-x-3 mb-4">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">Interactive WhatsApp Commands</h2>
                  <p className="text-xs text-slate-400">
                    Optional commands for group moderation and admin tasks.
                  </p>
                </div>
              </div>

              {/* Automatic Mode Callout */}
              <div className="p-4 rounded-xl bg-emerald-950/40 border border-emerald-500/40 text-xs text-emerald-200 mb-6 flex items-start space-x-3">
                <div className="p-1 rounded-lg bg-emerald-500/20 text-emerald-400 shrink-0 mt-0.5">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm">Automated Tagging Engine Active ({status?.config.botName || botName})</h3>
                  <p className="mt-1 text-slate-300">
                    <strong>You do NOT need to type <code>.tagall</code>!</strong> Every single message you (the owner) send in any group will automatically tag all group members immediately.
                  </p>
                  <p className="mt-1 text-slate-400 text-[11px]">
                    All interactive commands now use the <strong><code>.</code> (dot)</strong> prefix instead of <code>!</code>. The commands below provide manual control, silent tagging, RBAC admin tools, and bot name management.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                {[
                  {
                    cmd: '.tagall [announcement]',
                    desc: 'Instantly tags all group members with an announcement header. Verified against PostgreSQL bot_admins.',
                    badge: 'Admin Only',
                    badgeColor: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
                    example: '.tagall Team briefing in 5 minutes!',
                  },
                  {
                    cmd: '.silenttag [notice]',
                    desc: 'Silent Tagging System: Notifies all members silently on lock screens without printing an annoying wall of phone numbers.',
                    badge: 'Silent Mode',
                    badgeColor: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
                    example: '.silenttag Important update posted in files',
                  },
                  {
                    cmd: '.setbotname <newName>',
                    desc: 'Dynamically renames the bot and saves the new identity directly into PostgreSQL Cloud SQL.',
                    badge: 'Superadmin Only',
                    badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                    example: '.setbotname GGD META AI Pro',
                  },
                  {
                    cmd: '.help',
                    desc: 'Displays the complete interactive command center, user permission tier, and bot health.',
                    badge: 'All Members',
                    badgeColor: 'bg-slate-700/50 text-slate-300 border-slate-600',
                    example: '.help',
                  },
                  {
                    cmd: '.broadcast <groupJid> <msg>',
                    desc: 'Enqueues a mass announcement in the BullMQ queue for guaranteed background delivery.',
                    badge: 'Admin Only',
                    badgeColor: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
                    example: '.broadcast 120363024890123456@g.us Emergency notice',
                  },
                  {
                    cmd: '.admins',
                    desc: 'Lists authorized administrators retrieved live from the PostgreSQL bot_admins table.',
                    badge: 'All Members',
                    badgeColor: 'bg-slate-700/50 text-slate-300 border-slate-600',
                    example: '.admins',
                  },
                  {
                    cmd: '.addadmin <number> [name]',
                    desc: 'Grants administrator privileges to a phone number. Persisted in PostgreSQL.',
                    badge: 'Superadmin Only',
                    badgeColor: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
                    example: '.addadmin 14155552671 Alex Support',
                  },
                  {
                    cmd: '.deladmin <number or JID>',
                    desc: 'Revokes administrator privileges from a user in PostgreSQL.',
                    badge: 'Superadmin Only',
                    badgeColor: 'bg-rose-500/15 text-rose-400 border-rose-500/30',
                    example: '.deladmin 14155552671',
                  },
                  {
                    cmd: '.status',
                    desc: 'Returns live bot status, active queue length, completed job counts, and uptime.',
                    badge: 'All Members',
                    badgeColor: 'bg-slate-700/50 text-slate-300 border-slate-600',
                    example: '.status',
                  },
                  {
                    cmd: '.ping',
                    desc: 'Tests bot socket connection responsiveness and roundtrip latency.',
                    badge: 'All Members',
                    badgeColor: 'bg-slate-700/50 text-slate-300 border-slate-600',
                    example: '.ping',
                  },
                ].map((item, idx) => (
                  <div key={idx} className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <code className="text-sm font-mono font-bold text-emerald-400">{item.cmd}</code>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${item.badgeColor}`}>
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mb-3">{item.desc}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-500">Example:</span>
                      <code className="text-[11px] text-slate-300 bg-slate-900 px-2 py-0.5 rounded font-mono">
                        {item.example}
                      </code>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB: MESSAGE QUEUE (BULLMQ) */}
        {activeTab === 'queue' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                    <ListOrdered className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Broadcast Message Queue &amp; Worker</h2>
                    <p className="text-xs text-slate-400">
                      Asynchronous job processor powered by BullMQ &amp; Redis (with in-memory worker fallback) to prevent WhatsApp rate limits.
                    </p>
                  </div>
                </div>
                <button
                  onClick={fetchQueue}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh Queue</span>
                </button>
              </div>

              {/* Queue Status Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Waiting Jobs</span>
                  <div className="text-xl font-bold text-amber-400 mt-1">{queueStats?.counts.waiting || 0}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Active Worker</span>
                  <div className="text-xl font-bold text-cyan-400 mt-1">{queueStats?.counts.active || 0}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Completed</span>
                  <div className="text-xl font-bold text-emerald-400 mt-1">{queueStats?.counts.completed || 0}</div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Failed (With Retries)</span>
                  <div className="text-xl font-bold text-rose-400 mt-1">{queueStats?.counts.failed || 0}</div>
                </div>
              </div>
            </div>

            {/* Jobs Stream */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4">
                Recent Broadcast Jobs ({queueJobs.length})
              </h3>

              {queueJobs.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 bg-slate-950/60 rounded-xl border border-slate-800">
                  No jobs queued yet. Use the <strong>Broadcast API</strong> tab or send <strong>!broadcast</strong> in WhatsApp to queue jobs!
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto scrollbar-thin pr-1">
                  {queueJobs.map((job) => (
                    <div
                      key={job.id}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              job.status === 'completed'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : job.status === 'failed'
                                ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                                : job.status === 'active'
                                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 animate-pulse'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                            }`}
                          >
                            {job.status}
                          </span>
                          <span className="font-mono text-slate-400 font-bold">{job.id}</span>
                          <span className="text-slate-500">•</span>
                          <span className="font-mono text-cyan-300 truncate max-w-[200px]">{job.data.groupJid}</span>
                        </div>
                        <p className="text-slate-300 line-clamp-1 italic">&quot;{job.data.message}&quot;</p>
                        {job.failedReason && (
                          <p className="text-rose-400 text-[11px]">Error: {job.failedReason}</p>
                        )}
                        {job.result && (
                          <p className="text-emerald-400 text-[11px]">
                            Delivered to {job.result.recipientCount} members in &quot;{job.result.groupSubject}&quot; ({job.result.durationMs}ms)
                          </p>
                        )}
                      </div>

                      <div className="flex items-center space-x-3 shrink-0">
                        <span className="text-slate-500 text-[11px]">
                          Attempt {job.attemptsMade} / {job.maxAttempts}
                        </span>
                        {job.status === 'failed' && (
                          <button
                            onClick={() => handleRetryJob(job.id)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-slate-700 flex items-center space-x-1"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB: ADMINS & RBAC */}
        {activeTab === 'admins' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <UserPlus className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Add New Administrator</h2>
                    <p className="text-xs text-slate-400">
                      Grant privileged access to trigger <code className="text-emerald-400">!tagall</code> and send broadcasts.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleAddAdmin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Phone Number or WhatsApp JID
                    </label>
                    <input
                      type="text"
                      value={newAdminPhone}
                      onChange={(e) => setNewAdminPhone(e.target.value)}
                      placeholder="e.g. 14155552671 or 2348012345678"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-3 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
                    />

                    {/* Admin Contact Structured Preview */}
                    {newAdminPhone && (
                      <div className="mt-2.5 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-[11px] font-mono space-y-1">
                        <div className="flex justify-between text-slate-400">
                          <span>ROUTED JID:</span>
                          <span className="text-emerald-400 font-semibold truncate max-w-[200px]">
                            {newAdminPhone.includes('@')
                              ? newAdminPhone.trim()
                              : `${newAdminPhone.replace(/[^0-9]/g, '')}@s.whatsapp.net`}
                          </span>
                        </div>
                        <div className="flex justify-between text-slate-400">
                          <span>TARGET TABLE:</span>
                          <span className="text-cyan-400">PostgreSQL bot_admins</span>
                        </div>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                      Display Name / Label
                    </label>
                    <input
                      type="text"
                      value={newAdminName}
                      onChange={(e) => setNewAdminName(e.target.value)}
                      placeholder="e.g. Alex Support Lead"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase text-slate-300 mb-1.5">
                      Admin Role
                    </label>
                    <select
                      value={newAdminRole}
                      onChange={(e) => setNewAdminRole(e.target.value as any)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      <option value="admin">Administrator (Broadcast + !tagall)</option>
                      <option value="superadmin">Superadmin (Full RBAC + Manage Admins)</option>
                      <option value="moderator">Moderator (!tagall only)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    disabled={adminActionLoading || !newAdminPhone}
                    className="w-full py-2.5 px-4 rounded-xl font-medium text-xs text-white bg-emerald-600 hover:bg-emerald-500 transition-colors shadow-lg shadow-emerald-600/20 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Save Administrator to PostgreSQL</span>
                  </button>
                </form>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 flex items-center space-x-2">
                    <Shield className="w-4 h-4 text-emerald-400" />
                    <span>PostgreSQL Table: bot_admins ({admins.length})</span>
                  </h3>
                  <button
                    onClick={fetchAdmins}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="space-y-3">
                  {admins.map((adm) => (
                    <div
                      key={adm.jid}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center space-x-2">
                          <h4 className="font-bold text-white text-sm">{adm.name}</h4>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            adm.role === 'superadmin'
                              ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                          }`}>
                            {adm.role}
                          </span>
                        </div>
                        <p className="font-mono text-xs text-slate-400 mt-1">{adm.jid}</p>
                        <div className="flex items-center space-x-3 text-[11px] text-slate-500 mt-2">
                          <span>Permissions:</span>
                          {adm.can_broadcast && <span className="text-cyan-400 font-medium">Broadcast</span>}
                          {adm.can_tagall && <span className="text-emerald-400 font-medium">!tagall</span>}
                          {adm.can_manage_admins && <span className="text-amber-400 font-medium">Manage Admins</span>}
                        </div>
                      </div>

                      {adm.role !== 'superadmin' && (
                        <button
                          onClick={() => handleDeleteAdmin(adm.jid)}
                          className="p-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 transition-colors"
                          title="Revoke Admin Privileges"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 1: PAIRING & CONNECTION */}
        {activeTab === 'pairing' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">WhatsApp Phone Pairing Code</h2>
                    <p className="text-xs text-slate-400">
                      Link your WhatsApp account securely without scanning QR codes using phone authentication.
                    </p>
                  </div>
                </div>

                {status?.status === 'connected' ? (
                  <div className="p-6 rounded-xl bg-emerald-950/30 border border-emerald-500/30 text-emerald-200">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                        <Check className="w-6 h-6" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-white text-base">WhatsApp is Connected &amp; Synced</h3>
                        <p className="text-xs text-emerald-300/80 mt-0.5">
                          Account: <span className="font-mono text-emerald-200">{status.userName} ({status.userJid})</span>
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-emerald-500/20 flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="text-emerald-300">
                        Keys persisted in PostgreSQL table <code className="bg-emerald-900/50 px-1.5 py-0.5 rounded font-mono text-emerald-200">baileys_sessions</code>
                      </span>
                      <button
                        onClick={handleLogout}
                        className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 transition-colors flex items-center space-x-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Disconnect &amp; Reset</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleRequestPairingCode} className="space-y-5">
                    {/* Country Quick Presets */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                          Quick Country Presets
                        </label>
                        <span className="text-[11px] text-slate-400">Click to autofill dial code</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {COUNTRY_OPTIONS.slice(0, 8).map((c) => (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCountryCode(c.code);
                              if (!phoneInput) setPhoneInput(c.sample);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer border flex items-center space-x-1.5 ${
                              countryCode === c.code
                                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                                : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white hover:bg-slate-800/60'
                            }`}
                          >
                            <span>{c.flag}</span>
                            <span>{c.name}</span>
                            <span className="font-mono text-[10px] text-slate-400">({c.code})</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Main Spacious Contact Entry Box */}
                    <div className="p-4 rounded-2xl bg-slate-950/90 border border-slate-800/90 space-y-3 shadow-inner">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                          <Smartphone className="w-4 h-4" />
                          <span>WhatsApp Contact Entry</span>
                        </label>
                        <span className="text-[11px] font-mono text-slate-400">
                          E.164 International Format
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                        {/* Country Selector Dropdown */}
                        <div className="sm:col-span-5">
                          <label className="block text-[11px] text-slate-400 mb-1 font-medium">
                            Country / Dial Code
                          </label>
                          <select
                            value={countryCode}
                            onChange={(e) => setCountryCode(e.target.value)}
                            className="w-full bg-slate-900 border border-slate-700/80 rounded-xl px-3.5 py-3.5 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer shadow-sm"
                          >
                            {COUNTRY_OPTIONS.map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.flag} {c.name} ({c.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        {/* National Number Input */}
                        <div className="sm:col-span-7">
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-[11px] text-slate-400 font-medium">
                              National Phone Number
                            </label>
                            {phoneInput.startsWith('0') && (
                              <span className="text-[10px] text-amber-400 font-medium">
                                Leading 0 auto-stripped
                              </span>
                            )}
                          </div>
                          <div className="relative">
                            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm pointer-events-none">
                              {countryCode}
                            </span>
                            <input
                              type="text"
                              value={phoneInput}
                              onChange={(e) => {
                                // Auto clean input: numbers only, trim whitespace
                                const raw = e.target.value;
                                setPhoneInput(raw);
                              }}
                              placeholder="801 234 5678"
                              className="w-full bg-slate-900 border border-slate-700/80 rounded-xl pl-16 pr-4 py-3.5 text-base sm:text-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-mono tracking-wider shadow-sm"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Live Structured Criteria Breakdown Card */}
                    {(() => {
                      const cleanLocal = phoneInput.replace(/[^0-9]/g, '').replace(/^0+/, '');
                      const prefix = countryCode.replace(/[^0-9]/g, '');
                      const fullPhone = `${prefix}${cleanLocal}`;
                      const currentCountry = COUNTRY_OPTIONS.find((c) => c.code === countryCode);
                      const isValidLength = cleanLocal.length >= 8 && cleanLocal.length <= 15;

                      return (
                        <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/80 text-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                            <div className="flex items-center space-x-2">
                              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                              <span className="font-semibold text-slate-200">
                                Structured Contact Criteria
                              </span>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                isValidLength
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                                  : cleanLocal.length === 0
                                  ? 'bg-slate-800 text-slate-400 border-slate-700'
                                  : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                              }`}
                            >
                              {isValidLength
                                ? `Valid Criteria (${cleanLocal.length} digits)`
                                : cleanLocal.length === 0
                                ? 'Awaiting Number'
                                : `Incomplete: ${cleanLocal.length}/8+ digits`}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono text-[11px]">
                            <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800/80">
                              <span className="text-slate-400 block text-[10px] font-sans">
                                SELECTED COUNTRY
                              </span>
                              <span className="text-white font-semibold flex items-center space-x-1.5 mt-0.5">
                                <span>{currentCountry?.flag || '🌐'}</span>
                                <span className="font-sans">{currentCountry?.name || 'Selected'}</span>
                                <span className="text-emerald-400">({countryCode})</span>
                              </span>
                            </div>

                            <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800/80">
                              <span className="text-slate-400 block text-[10px] font-sans">
                                NATIONAL DIGITS
                              </span>
                              <span className="text-cyan-300 font-semibold mt-0.5 block truncate">
                                {cleanLocal || '—'}
                              </span>
                            </div>

                            <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800/80">
                              <span className="text-slate-400 block text-[10px] font-sans">
                                INTERNATIONAL E.164 ROUTING
                              </span>
                              <span className="text-emerald-300 font-semibold mt-0.5 block truncate">
                                {cleanLocal ? `+${fullPhone}` : '—'}
                              </span>
                            </div>

                            <div className="p-2.5 bg-slate-900/90 rounded-lg border border-slate-800/80">
                              <span className="text-slate-400 block text-[10px] font-sans">
                                TARGET WHATSAPP JID
                              </span>
                              <span className="text-indigo-300 font-semibold mt-0.5 block truncate">
                                {cleanLocal ? `${fullPhone}@s.whatsapp.net` : '—'}
                              </span>
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2">
                            <span className="flex items-center space-x-1.5">
                              <Database className="w-3.5 h-3.5 text-cyan-400" />
                              <span>Session Persistence: <strong>Google Cloud SQL (baileys_sessions)</strong></span>
                            </span>
                            <span className="text-emerald-400 text-[10px] font-medium">
                              Continuous Keepalive Active
                            </span>
                          </div>
                        </div>
                      );
                    })()}

                    {pairingError && (
                      <div className="p-4 rounded-xl bg-rose-950/50 border border-rose-500/40 text-rose-300 text-xs space-y-2.5">
                        <div className="flex items-start space-x-2.5">
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                          <div>
                            <span className="font-semibold text-rose-200 block">Connection / Pairing Notice:</span>
                            <span className="text-rose-300/90 leading-relaxed block mt-0.5">{pairingError}</span>
                          </div>
                        </div>
                        <div className="pt-2 border-t border-rose-900/40 flex flex-wrap items-center justify-between gap-2 text-[11px] text-rose-400/80">
                          <span>Direct persistent backend active. Ensure the phone number is active on WhatsApp with international code.</span>
                          <button
                            type="button"
                            onClick={() => {
                              fetchStatus();
                              setPairingError(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 font-medium text-xs transition-colors cursor-pointer flex items-center space-x-1"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>Retry Status</span>
                          </button>
                        </div>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={pairingLoading || !phoneInput}
                      className="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 transition-all shadow-lg shadow-emerald-600/25 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer active:scale-[0.99]"
                    >
                      {pairingLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Generating Pairing Code via Baileys &amp; Cloud SQL...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4" />
                          <span>Request 8-Digit Pairing Code</span>
                        </>
                      )}
                    </button>
                  </form>
                )}

                {status?.pairingCode && status?.status !== 'connected' && (
                  <div className="mt-6 p-6 rounded-2xl bg-gradient-to-br from-slate-950 to-slate-900 border-2 border-emerald-500/40 shadow-2xl relative text-center">
                    <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-semibold mb-3">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Pairing Code Ready</span>
                    </div>

                    <div className="flex items-center justify-center space-x-4 my-2">
                      <div className="font-mono text-3xl sm:text-4xl font-extrabold tracking-widest text-emerald-400 bg-slate-900/80 px-6 py-3 rounded-xl border border-slate-700/80 shadow-inner">
                        {status.pairingCode}
                      </div>
                      <button
                        onClick={() => copyToClipboard(status.pairingCode!, 'pairing')}
                        className="p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors"
                        title="Copy Pairing Code"
                      >
                        {copiedKey === 'pairing' ? <Check className="w-5 h-5 text-emerald-400" /> : <Copy className="w-5 h-5" />}
                      </button>
                    </div>

                    <p className="text-xs text-slate-400 max-w-md mx-auto mt-2">
                      Enter this in WhatsApp &gt; Settings &gt; Linked Devices &gt; Link with phone number instead.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4 flex items-center space-x-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Connection Diagnostics</span>
                </h3>

                <dl className="divide-y divide-slate-800/80 text-xs">
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Connection State</dt>
                    <dd className="font-mono font-medium text-slate-200 capitalize">{status?.status}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Owner User JID</dt>
                    <dd className="font-mono text-slate-200 truncate max-w-[200px]">{status?.userJid || 'Not Connected'}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">PostgreSQL Session Table</dt>
                    <dd className="font-mono text-cyan-400">baileys_sessions</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Cloud SQL Stored Keys</dt>
                    <dd className="font-mono text-emerald-400 font-bold">
                      {status?.storedKeysCount ?? 0} keys synced
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Restart Continuity</dt>
                    <dd className="font-mono text-emerald-300">
                      Persistent (Restores on boot)
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Admins Table</dt>
                    <dd className="font-mono text-cyan-400">bot_admins</dd>
                  </div>
                  <div className="py-2.5 flex justify-between">
                    <dt className="text-slate-400">Queue Backend</dt>
                    <dd className="font-mono text-emerald-400">{queueStats?.mode || 'BullMQ/Worker'}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: AUTO-TAG & AUTOMATION ENGINE (BOT NAME, SILENT TAGGING, STATUS AUTO-VIEW/REACT) */}
        {activeTab === 'autotag' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              {/* 1. Bot Identity & Name Management Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl relative overflow-hidden">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center space-x-3">
                    <div className="p-2.5 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-white">Bot Identity &amp; Branding</h2>
                      <p className="text-xs text-slate-400">
                        Custom bot name used across auto-tags, announcements, and command menus.
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    PostgreSQL Persisted
                  </span>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/90 space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Active Bot Name
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={botNameInput}
                      onChange={(e) => setBotNameInput(e.target.value)}
                      placeholder="e.g. GGD META AI"
                      maxLength={50}
                      className="flex-1 bg-slate-900 border border-slate-700/80 rounded-xl px-4 py-3 text-sm text-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-sm"
                    />
                    <button
                      type="button"
                      disabled={botNameLoading || !botNameInput.trim()}
                      onClick={() => handleUpdateBotName(botNameInput)}
                      className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-600/20 transition-all flex items-center justify-center space-x-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {botNameLoading ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Saving...</span>
                        </>
                      ) : botNameSuccess ? (
                        <>
                          <Check className="w-4 h-4 text-white" />
                          <span>Name Saved!</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Update Bot Name</span>
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    You can also update this anytime inside WhatsApp by sending: <code className="text-emerald-400 font-mono">.setbotname &lt;New Name&gt;</code>
                  </p>
                </div>
              </div>

              {/* 2. Silent Tagging System */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-teal-500/10 text-teal-400 border border-teal-500/20">
                    <Radio className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Silent Tagging System</h2>
                    <p className="text-xs text-slate-400">
                      Notifies all group members silently on lock screens without displaying a wall of phone numbers.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/90 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-white">Enable Silent Tagging Mode</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Group members receive a mention push notification, but the chat text stays clean with 0 phone tag clutter.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={silentTagEnabled}
                        onChange={(e) => {
                          setSilentTagEnabled(e.target.checked);
                          if (e.target.checked) setMentionFormat('silent');
                          else setMentionFormat('announcement');
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-teal-500"></div>
                    </label>
                  </div>

                  {/* Mention Format Selector */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                      Tag Display Format
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { id: 'silent', label: 'Silent Mode', desc: 'No phone wall' },
                        { id: 'announcement', label: 'Announcement', desc: 'Bold Header' },
                        { id: 'standard', label: 'Standard', desc: 'Clean Quote' },
                        { id: 'compact', label: 'Compact', desc: 'Minimalist' },
                      ].map((fmt) => (
                        <button
                          key={fmt.id}
                          type="button"
                          onClick={() => {
                            setMentionFormat(fmt.id as any);
                            setSilentTagEnabled(fmt.id === 'silent');
                          }}
                          className={`p-2.5 rounded-xl text-left border transition cursor-pointer ${
                            mentionFormat === fmt.id
                              ? 'bg-teal-500/20 text-teal-300 border-teal-500/50 shadow-sm'
                              : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                          }`}
                        >
                          <span className="block text-xs font-bold">{fmt.label}</span>
                          <span className="block text-[10px] text-slate-400">{fmt.desc}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. WhatsApp Stories / Status Automation */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center space-x-3 mb-4">
                  <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Status Stories Auto-View &amp; React</h2>
                    <p className="text-xs text-slate-400">
                      Automatically view contact WhatsApp statuses and react with your favorite emoji.
                    </p>
                  </div>
                </div>

                <div className="space-y-4">
                  {/* Auto-View Status Toggle */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-white">Auto-View Contacts Statuses</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Marks contact status updates as read automatically as soon as they are uploaded.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={statusAutoView}
                        onChange={(e) => setStatusAutoView(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>

                  {/* Auto-React to Status Toggle */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-semibold text-white">Auto-React to Statuses with Emoji</h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Sends an instantaneous emoji reaction to every contact status update.
                      </p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={statusAutoReact}
                        onChange={(e) => setStatusAutoReact(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-500"></div>
                    </label>
                  </div>

                  {/* Reaction Emoji Selector */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                        Reaction Emoji
                      </label>
                      <span className="text-lg">{statusReactEmoji}</span>
                    </div>

                    <div className="flex flex-wrap gap-2 items-center">
                      {['❤️', '🔥', '👏', '👍', '💚', '⚡', '✨', '🚀', '😍', '🎉'].map((emo) => (
                        <button
                          key={emo}
                          type="button"
                          onClick={() => setStatusReactEmoji(emo)}
                          className={`w-10 h-10 rounded-xl text-lg flex items-center justify-center transition cursor-pointer border ${
                            statusReactEmoji === emo
                              ? 'bg-rose-500/20 border-rose-500/50 shadow-md scale-105'
                              : 'bg-slate-900 border-slate-800 hover:bg-slate-800'
                          }`}
                        >
                          {emo}
                        </button>
                      ))}
                      <input
                        type="text"
                        value={statusReactEmoji}
                        onChange={(e) => setStatusReactEmoji(e.target.value.slice(0, 4))}
                        placeholder="Custom"
                        className="w-20 bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-2 text-center text-sm text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* 4. Auto-Tag Trigger & Cooldown Settings */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-5">
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                    <Zap className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Auto-Tag Trigger Modes</h2>
                    <p className="text-xs text-slate-400">
                      Configure when group messages from your account trigger automatic mass tags.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-white">Auto-Tag Active on My Messages</h4>
                    <p className="text-xs text-slate-400 mt-0.5">
                      When enabled, sending messages in groups triggers automatic participant tagging.
                    </p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={autoTagEnabled}
                      onChange={(e) => setAutoTagEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
                  </label>
                </div>

                {/* Trigger Mode */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                    Trigger Mode
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAutoTagTrigger('all')}
                      className={`p-3.5 rounded-xl text-left border transition cursor-pointer ${
                        autoTagTrigger === 'all'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="block text-sm font-bold">Every Single Message (Automatic)</span>
                      <span className="block text-xs text-slate-400 mt-1">
                        Any message you send in any group tags all members without typing commands.
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAutoTagTrigger('keyword')}
                      className={`p-3.5 rounded-xl text-left border transition cursor-pointer ${
                        autoTagTrigger === 'keyword'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      <span className="block text-sm font-bold">Trigger Keyword Only</span>
                      <span className="block text-xs text-slate-400 mt-1">
                        Only tags when your message contains <code className="text-emerald-400">.everyone</code>
                      </span>
                    </button>
                  </div>
                </div>

                {autoTagTrigger === 'keyword' && (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Trigger Keyword (Prefix: .)
                    </label>
                    <input
                      type="text"
                      value={autoTagKeyword}
                      onChange={(e) => setAutoTagKeyword(e.target.value)}
                      placeholder=".everyone"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                )}

                {/* Anti-Spam Cooldown */}
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Anti-Spam Group Cooldown
                    </label>
                    <span className="text-xs font-mono text-emerald-400 font-bold">{cooldownSeconds}s</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={cooldownSeconds}
                    onChange={(e) => setCooldownSeconds(Number(e.target.value))}
                    className="w-full accent-emerald-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
                  />
                  <span className="text-[11px] text-slate-500 mt-1 block">
                    Prevents rapid repeated tagging in the same group within {cooldownSeconds} seconds.
                  </span>
                </div>

                {/* Save All Settings Button */}
                <button
                  type="button"
                  onClick={handleSaveSettings}
                  className="w-full py-3.5 px-4 rounded-xl font-bold text-sm text-white bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 transition-all shadow-lg shadow-emerald-600/25 flex items-center justify-center space-x-2 cursor-pointer active:scale-[0.99]"
                >
                  {saveSuccess ? (
                    <>
                      <Check className="w-5 h-5 text-white" />
                      <span>Settings &amp; Preferences Saved to Cloud SQL!</span>
                    </>
                  ) : (
                    <>
                      <Settings className="w-5 h-5" />
                      <span>Save All Automation Settings</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: Live Previews & Diagnostics */}
            <div className="lg:col-span-5 space-y-6">
              {/* Live Preview Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4 flex items-center space-x-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>Live Tag Preview ({mentionFormat})</span>
                </h3>

                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/90 font-sans text-xs space-y-3 leading-relaxed">
                  {mentionFormat === 'silent' ? (
                    <div className="p-3 rounded-lg bg-teal-950/40 border border-teal-500/30 text-teal-200">
                      <div className="font-bold text-teal-300 flex items-center space-x-1.5 mb-1">
                        <span>🔔</span>
                        <span>{botName.toUpperCase()} • SILENT NOTIFICATION</span>
                      </div>
                      <p className="text-slate-300">Notice text goes here...</p>
                      <p className="text-[11px] text-teal-400/80 italic mt-2">
                        All 42 group members notified silently without visible phone wall.
                      </p>
                      <div className="mt-2 text-[10px] text-slate-500 font-mono">
                        ⚡ Powered by {botName}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-slate-200">
                      <div className="font-bold text-emerald-400 mb-1">
                        🏷️ ATTENTION EVERYONE 🏷️
                      </div>
                      <p className="text-slate-300">Notice text goes here...</p>
                      <p className="text-[11px] text-slate-400 font-mono mt-2 break-all">
                        @2348012345678 @2348098765432 @14155552671 ...
                      </p>
                      <div className="mt-2 text-[10px] text-slate-500 font-mono">
                        ⚡ Sent via {botName} Auto-Tag Engine
                      </div>
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
                    <span>Active Bot Identity:</span>
                    <strong className="text-emerald-400">{botName}</strong>
                  </div>
                </div>
              </div>

              {/* Status Automation Live Metrics Card */}
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-4 flex items-center space-x-2">
                  <Sparkles className="w-4 h-4 text-rose-400" />
                  <span>Stories &amp; Status Health</span>
                </h3>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">AUTO-VIEW</span>
                    <span className="font-bold text-sm text-emerald-400 mt-1 block">
                      {statusAutoView ? 'Active (Read on receipt)' : 'Disabled'}
                    </span>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {status?.stats.totalStatusesViewed || 0} statuses read
                    </span>
                  </div>

                  <div className="p-3 bg-slate-950 rounded-xl border border-slate-800">
                    <span className="text-slate-400 block text-[10px]">AUTO-REACT</span>
                    <span className="font-bold text-sm text-rose-400 mt-1 block flex items-center space-x-1">
                      <span>{statusAutoReact ? 'Active' : 'Disabled'}</span>
                      <span>{statusReactEmoji}</span>
                    </span>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {status?.stats.totalStatusesReacted || 0} reactions sent
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: BROADCAST API */}
        {activeTab === 'broadcast' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
                <div className="flex items-center space-x-3 mb-6">
                  <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                    <Send className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold text-white">Queue-Backed Broadcast Studio</h2>
                    <p className="text-xs text-slate-400">
                      Executes <code className="font-mono text-cyan-400 bg-cyan-950/50 px-1.5 py-0.5 rounded">POST /send-broadcast</code> which enqueues jobs to BullMQ for asynchronous tagged delivery.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSendBroadcast} className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                        Target Group JID
                      </label>
                      {groups.length > 0 && (
                        <span className="text-[11px] text-cyan-400">
                          {groups.length} participating groups discovered
                        </span>
                      )}
                    </div>

                    {groups.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-2.5">
                        {groups.slice(0, 5).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setBroadcastJid(g.id)}
                            className={`px-2 py-1 rounded-lg text-xs font-medium transition cursor-pointer border flex items-center space-x-1.5 ${
                              broadcastJid === g.id
                                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm'
                                : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-white'
                            }`}
                          >
                            <span className="truncate max-w-[140px]">{g.subject}</span>
                            <span className="font-mono text-[10px] text-cyan-400">({g.participantCount})</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <input
                      type="text"
                      value={broadcastJid}
                      onChange={(e) => setBroadcastJid(e.target.value)}
                      placeholder="e.g. 120363024890123456@g.us"
                      className="w-full bg-slate-950 border border-slate-700/80 rounded-xl px-4 py-3 text-sm text-white font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-sm"
                    />

                    {broadcastJid && (
                      <div className="mt-2 p-2.5 rounded-lg bg-slate-950/80 border border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
                        <span className="text-slate-400">STATUS:</span>
                        <span className={broadcastJid.endsWith('@g.us') ? 'text-emerald-400 font-semibold' : 'text-amber-400'}>
                          {broadcastJid.endsWith('@g.us') ? '✓ Valid WhatsApp Group JID' : '⚠ Must end with @g.us'}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Broadcast Announcement Message
                    </label>
                    <textarea
                      rows={4}
                      value={broadcastMessage}
                      onChange={(e) => setBroadcastMessage(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl p-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Optional Sender Admin JID (RBAC Check)
                    </label>
                    <input
                      type="text"
                      value={broadcastSender}
                      onChange={(e) => setBroadcastSender(e.target.value)}
                      placeholder="e.g. 14155552671@s.whatsapp.net (Leave empty for system broadcast)"
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-4 py-2 text-xs text-white font-mono focus:outline-none focus:ring-2 focus:ring-cyan-500"
                    />
                  </div>

                  {broadcastError && (
                    <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{broadcastError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={broadcastLoading}
                    className="w-full py-3 px-4 rounded-xl font-medium text-sm text-white bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 transition-all shadow-lg shadow-cyan-600/20 disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    {broadcastLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Enqueuing Job to Message Queue...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-4 h-4" />
                        <span>Enqueue Broadcast Job (POST /send-broadcast)</span>
                      </>
                    )}
                  </button>
                </form>

                {broadcastResponse && (
                  <div className="mt-6 p-4 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-xs space-y-2">
                    <div className="flex items-center space-x-2 text-cyan-300 font-semibold">
                      <Check className="w-4 h-4 text-cyan-400" />
                      <span>Job Enqueued in Message Queue (202 Accepted)</span>
                    </div>
                    <pre className="font-mono text-slate-300 bg-slate-950/80 p-3 rounded-lg border border-slate-800 text-[11px] overflow-x-auto">
                      {JSON.stringify(broadcastResponse, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-6">
              <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300 mb-3">
                  Asynchronous Delivery Specs
                </h3>
                <div className="space-y-3 text-xs text-slate-400">
                  <p>
                    Calls to <code className="text-cyan-400">POST /send-broadcast</code> return immediately with HTTP <code className="text-emerald-400">202 Accepted</code>.
                  </p>
                  <p>
                    The BullMQ background worker picks up the job, queries participants, tags everyone, and automatically retries up to 3 times if WhatsApp disconnects or drops.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: GROUP EXPLORER */}
        {activeTab === 'groups' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div>
                <h2 className="text-lg font-semibold text-white">Joined WhatsApp Groups</h2>
                <p className="text-xs text-slate-400">
                  Inspect all groups this WhatsApp account is currently participating in.
                </p>
              </div>
              <button
                onClick={fetchGroups}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 transition-colors flex items-center space-x-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Group List</span>
              </button>
            </div>

            {groups.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900/60 border border-slate-800 text-center text-xs text-slate-500">
                Connect your account in the Pairing tab to load WhatsApp groups.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {groups.map((g) => (
                  <div key={g.id} className="bg-slate-900 border border-slate-800 rounded-xl p-5 hover:border-slate-700 transition-all flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-white text-sm line-clamp-1">{g.subject}</h4>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono shrink-0">
                          {g.participantCount} members
                        </span>
                      </div>
                      <p className="text-xs font-mono text-slate-500 mt-2 truncate bg-slate-950 p-1.5 rounded">
                        {g.id}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                      <button
                        onClick={() => copyToClipboard(g.id, g.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs border border-slate-700 flex items-center space-x-1.5"
                      >
                        {copiedKey === g.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        <span>Copy JID</span>
                      </button>

                      <button
                        onClick={() => {
                          setBroadcastJid(g.id);
                          setActiveTab('broadcast');
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 text-xs border border-cyan-500/30 flex items-center space-x-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Queue Broadcast</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 5: GOOGLE CLOUD SQL DATABASE */}
        {activeTab === 'database' && (
          <div className="space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-white">Google Cloud SQL (PostgreSQL) Architecture</h2>
              <p className="text-xs text-slate-400 mt-1">
                Schema stores session keys (<code className="text-cyan-400">baileys_sessions</code>), role management (<code className="text-cyan-400">bot_admins</code>), and queue history (<code className="text-cyan-400">broadcast_jobs</code>).
              </p>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                  PostgreSQL DDL Schema (schema.sql)
                </h3>
                <button
                  onClick={() => copyToClipboard(schemaText, 'schema')}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5"
                >
                  {copiedKey === 'schema' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy SQL</span>
                </button>
              </div>

              <pre className="bg-slate-950 border border-slate-800 rounded-xl p-4 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed max-h-96 scrollbar-thin">
                {schemaText || `-- Loading schema.sql...`}
              </pre>
            </div>
          </div>
        )}

        {/* TAB 6: CLOUD RUN & VERCEL DEPLOYMENT */}
        {activeTab === 'deployment' && (
          <div className="space-y-6">
            {/* Direct Vercel Architecture Card */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center space-x-3 mb-3">
                <div className="p-2.5 rounded-xl bg-gradient-to-tr from-emerald-500/20 to-cyan-500/20 text-emerald-400 border border-emerald-500/30">
                  <Globe className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-white">Direct Vercel Frontend + Cloud SQL Backend</h2>
                  <p className="text-xs text-slate-400">
                    Real-time split architecture: High-speed edge UI on Vercel connected directly to persistent Baileys &amp; PostgreSQL.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="flex items-center space-x-2 text-emerald-400 font-semibold text-xs">
                    <Check className="w-4 h-4" />
                    <span>Direct Edge Proxy (vercel.json)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Deploy this repository directly to Vercel with zero extra setup. <code className="text-cyan-300">vercel.json</code> automatically proxies all <code className="text-cyan-300">/api/*</code> requests directly to your live Cloud Run instance with real-time performance.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                  <div className="flex items-center space-x-2 text-cyan-400 font-semibold text-xs">
                    <Database className="w-4 h-4" />
                    <span>Google Cloud SQL Persistence</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Cloud SQL instance <code className="text-emerald-400">ai-studio-cf4639ab</code> in <code className="text-slate-300">europe-west2</code> preserves Baileys WhatsApp authentication credentials, admins, and queue state permanently across frontend rebuilds.
                  </p>
                </div>
              </div>

              {/* Vercel Environment Variables Reference */}
              <div className="mt-5 p-4 rounded-xl bg-slate-950 border border-slate-800">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                      Vercel Environment Variables (Optional Override)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Already pre-configured via <code className="text-emerald-400">vercel.json</code> rewrites, or set explicitly in Vercel Dashboard:
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const envVars = `VITE_BACKEND_URL=${DIRECT_PERSISTENT_BACKEND}\nBACKEND_URL=${DIRECT_PERSISTENT_BACKEND}\nPORT=3000`;
                      copyToClipboard(envVars, 'vercel-env');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5 cursor-pointer"
                  >
                    {copiedKey === 'vercel-env' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy Env Vars</span>
                  </button>
                </div>

                <div className="space-y-2 font-mono text-xs">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-slate-400">VITE_BACKEND_URL=</span>
                      <span className="text-emerald-300">{DIRECT_PERSISTENT_BACKEND}</span>
                    </div>
                    <button
                      onClick={() => copyToClipboard(DIRECT_PERSISTENT_BACKEND, 'backend-url')}
                      className="text-slate-400 hover:text-white p-1"
                    >
                      {copiedKey === 'backend-url' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Cloud Run Deployment Command */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h2 className="text-lg font-semibold text-white">Google Cloud Run Persistent Backend</h2>
                  <p className="text-xs text-slate-400">
                    Runs the 24/7 container with min-instances 1 to keep WhatsApp WebSocket connections open.
                  </p>
                </div>
                <button
                  onClick={() => {
                    const deployCmd = `gcloud run deploy ggd-meta-ai-backend \\\n  --source . \\\n  --region europe-west2 \\\n  --platform managed \\\n  --allow-unauthenticated \\\n  --min-instances 1 \\\n  --max-instances 1 \\\n  --memory 1Gi \\\n  --port 3000`;
                    copyToClipboard(deployCmd, 'deploy-cmd');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5 cursor-pointer"
                >
                  {copiedKey === 'deploy-cmd' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>Copy Command</span>
                </button>
              </div>

              <div className="mt-2 bg-slate-950 rounded-xl p-4 font-mono text-xs text-emerald-400 border border-slate-800 overflow-x-auto leading-relaxed">
                gcloud run deploy ggd-meta-ai-backend \<br />
                &nbsp;&nbsp;--source . \<br />
                &nbsp;&nbsp;--region europe-west2 \<br />
                &nbsp;&nbsp;--platform managed \<br />
                &nbsp;&nbsp;--allow-unauthenticated \<br />
                &nbsp;&nbsp;--min-instances 1 \<br />
                &nbsp;&nbsp;--max-instances 1 \<br />
                &nbsp;&nbsp;--memory 1Gi \<br />
                &nbsp;&nbsp;--port 3000
              </div>
            </div>
          </div>
        )}

        {/* TAB 7: ACTIVITY LOGS */}
        {activeTab === 'logs' && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-white">Live Activity &amp; Audit Logs</h2>
                <p className="text-xs text-slate-400">
                  Monitors message upserts, command executions, queue dispatches, and worker deliveries.
                </p>
              </div>
              <button
                onClick={fetchLogs}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs border border-slate-700 flex items-center space-x-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Logs</span>
              </button>
            </div>

            <div className="space-y-2 max-h-[600px] overflow-y-auto scrollbar-thin pr-1">
              {logs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No activity logs recorded yet. Events will stream here automatically.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                  >
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-800 border border-slate-700 text-slate-300">
                        {log.type}
                      </span>
                      <span className="text-slate-200">{log.message}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </main>
      </div>

      {/* ====================================================================== */}
      {/* MOBILE QUICK BOTTOM NAVIGATION BAR                                      */}
      {/* ====================================================================== */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-900/95 backdrop-blur-md border-t border-slate-800/90 px-3 py-1.5 flex items-center justify-around shadow-2xl">
        {[
          { id: 'pairing', label: 'Pairing', icon: Smartphone },
          { id: 'commands', label: 'Commands', icon: MessageSquare },
          { id: 'queue', label: 'Queue', icon: ListOrdered },
          { id: 'autotag', label: 'Auto-Tag', icon: Zap },
          { id: 'admins', label: 'Admins', icon: Shield },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabSelect(tab.id as any)}
              className={`flex flex-col items-center py-1 px-2 rounded-lg text-[10px] transition font-medium cursor-pointer ${
                active ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className={`w-4 h-4 mb-0.5 ${active ? 'text-emerald-400' : 'text-slate-400'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center py-1 px-2 rounded-lg text-[10px] text-slate-400 hover:text-slate-200 transition font-medium cursor-pointer"
        >
          <Menu className="w-4 h-4 mb-0.5 text-slate-400" />
          <span>All Tabs</span>
        </button>
      </nav>

      {/* Offline Toast Indicator */}
      <OfflineIndicator />


    </div>
  );
}
