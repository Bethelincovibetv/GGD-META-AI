/**
 * Express Backend Server for Baileys WhatsApp Auto-Tag & Cloud SQL Integration
 * 
 * Provides:
 * - POST /send-broadcast: Accepts groupJid and message text, fetches participants, sends mentions.
 * - WhatsApp pairing code generation & socket lifecycle management.
 * - Cloud SQL PostgreSQL session state endpoints.
 * - Vite dev middleware in development; static file serving in production.
 */

import express, { type Request, type Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { botManager } from './src/lib/whatsappBot.ts';
import { adminManager } from './src/lib/adminManager.ts';
import { broadcastQueue } from './src/lib/broadcastQueue.ts';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3000;

process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Rejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err);
});

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept'],
}));
app.use(express.json());

// ============================================================================
// Core Automation Endpoint: POST /send-broadcast (Queue-Backed)
// ============================================================================
app.post(['/send-broadcast', '/api/send-broadcast'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupJid, message, senderJid } = req.body;

    if (!groupJid) {
      res.status(400).json({
        success: false,
        error: "Missing required parameter 'groupJid'. Must be a WhatsApp group JID ending with '@g.us'.",
      });
      return;
    }

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({
        success: false,
        error: "Missing or invalid parameter 'message'. Must be non-empty text.",
      });
      return;
    }

    // Role-based authorization check: if sender is specified, verify admin privilege
    if (senderJid) {
      const canBroadcast = await adminManager.canPerformAction(senderJid, 'broadcast');
      if (!canBroadcast) {
        res.status(403).json({
          success: false,
          error: `Sender '${senderJid}' is not an authorized administrator. Access denied.`,
        });
        return;
      }
    }

    // Add to message queue instead of sending directly
    const queueResult = await botManager.sendBroadcast(groupJid, message.trim(), senderJid);

    // Return 202 Accepted
    res.status(202).json({
      success: true,
      message: 'Broadcast job successfully queued for asynchronous delivery.',
      jobId: queueResult.jobId,
      queueEngine: queueResult.mode,
      groupJid: queueResult.groupJid,
      status: 'queued',
      checkStatusUrl: `/api/queue/jobs`,
    });
  } catch (error: any) {
    console.error('[API Error /send-broadcast]', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to enqueue broadcast job',
    });
  }
});

// ============================================================================
// Message Queue Endpoints (BullMQ / In-Memory Worker)
// ============================================================================
app.get(['/api/queue/stats', '/queue/stats'], (_req: Request, res: Response) => {
  const stats = broadcastQueue.getStats();
  res.json({ success: true, stats });
});

app.get(['/api/queue/jobs', '/queue/jobs'], (_req: Request, res: Response) => {
  const jobs = broadcastQueue.getJobs();
  res.json({ success: true, count: jobs.length, jobs });
});

app.post(['/api/queue/retry/:id', '/queue/retry/:id'], (req: Request, res: Response) => {
  const retried = broadcastQueue.retryJob(req.params.id);
  if (retried) {
    res.json({ success: true, message: `Job ${req.params.id} re-enqueued for delivery.` });
  } else {
    res.status(404).json({ success: false, error: 'Job not found or not in failed state.' });
  }
});

// ============================================================================
// Administrator Role Management Endpoints (PostgreSQL)
// ============================================================================
app.get(['/api/admins', '/admins'], async (_req: Request, res: Response) => {
  try {
    const admins = await adminManager.getAdmins();
    res.json({ success: true, count: admins.length, admins });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post(['/api/admins', '/admins'], async (req: Request, res: Response) => {
  try {
    const { jid, name, role, addedBy, canBroadcast, canTagall, canManageAdmins } = req.body;
    if (!jid) {
      res.status(400).json({ success: false, error: "Missing required parameter 'jid' or phone number." });
      return;
    }
    const admin = await adminManager.addAdmin({
      jid,
      name,
      role,
      addedBy,
      canBroadcast,
      canTagall,
      canManageAdmins,
    });
    res.status(201).json({ success: true, admin });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.delete(['/api/admins/:jid', '/admins/:jid'], async (req: Request, res: Response) => {
  try {
    const removed = await adminManager.removeAdmin(req.params.jid);
    if (removed) {
      res.json({ success: true, message: `Admin ${req.params.jid} successfully removed.` });
    } else {
      res.status(404).json({ success: false, error: `Admin ${req.params.jid} not found.` });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.get(['/api/admins/check/:jid', '/admins/check/:jid'], async (req: Request, res: Response) => {
  try {
    const isAdmin = await adminManager.isAdmin(req.params.jid);
    const admin = await adminManager.getAdmin(req.params.jid);
    res.json({ success: true, jid: req.params.jid, isAdmin, admin });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// Status & Health Check
// ============================================================================
app.get(['/health', '/healthz', '/livez', '/readyz'], (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

app.get(['/api/status', '/status'], (req: Request, res: Response) => {
  const status = botManager.getStatus();
  res.json(status);
});

// ============================================================================
// Request Pairing Code
// ============================================================================
app.post(['/api/pairing-code', '/pairing-code'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { phoneNumber } = req.body;
    if (!phoneNumber) {
      res.status(400).json({
        success: false,
        error: 'Please provide a valid phoneNumber with country code (e.g., 2348012345678).',
      });
      return;
    }

    const code = await botManager.requestPairingCode(phoneNumber);
    res.json({
      success: true,
      phoneNumber,
      pairingCode: code,
      instructions: 'Open WhatsApp > Settings > Linked Devices > Link a Device > Link with phone number instead, and enter this 8-digit code.',
    });
  } catch (err: any) {
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to generate pairing code.',
    });
  }
});

// ============================================================================
// Groups Explorer & Campaign Targeting
// ============================================================================
app.get(['/api/groups', '/groups'], async (req: Request, res: Response) => {
  try {
    const rawGroups = await botManager.getGroups();
    const ignoredSet = new Set(botManager.getIgnoredGroups());
    const groups = rawGroups.map((g) => ({
      ...g,
      isIgnored: ignoredSet.has(g.id),
    }));
    res.json({
      success: true,
      count: groups.length,
      ignoredCount: ignoredSet.size,
      groups,
      ignoredGroups: Array.from(ignoredSet),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// WhatsApp Groups Status Posting & Multi-Group Campaign Poster
// ============================================================================
app.post(['/api/campaign/post', '/api/campaign/post-groups-status', '/campaign/post'], async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      message,
      title,
      targetGroupJids,
      ignoredGroupJids,
      tagMembers,
      silentTag,
      postToStatusBroadcast,
      pacingDelayMs,
    } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({
        success: false,
        error: 'Campaign status message is required and cannot be empty.',
      });
      return;
    }

    const campaign = await botManager.postGroupStatusCampaign({
      message: message.trim(),
      title: title?.trim(),
      targetGroupJids: Array.isArray(targetGroupJids) ? targetGroupJids : undefined,
      ignoredGroupJids: Array.isArray(ignoredGroupJids) ? ignoredGroupJids : undefined,
      tagMembers: typeof tagMembers === 'boolean' ? tagMembers : false,
      silentTag: typeof silentTag === 'boolean' ? silentTag : false,
      postToStatusBroadcast: typeof postToStatusBroadcast === 'boolean' ? postToStatusBroadcast : false,
      pacingDelayMs: typeof pacingDelayMs === 'number' ? pacingDelayMs : undefined,
    });

    res.status(200).json({
      success: true,
      message: `Group status campaign completed: ${campaign.postedCount} posted, ${campaign.failedCount} failed, ${campaign.ignoredCount} ignored.`,
      campaign,
    });
  } catch (err: any) {
    console.error('[API Error /campaign/post]', err);
    res.status(500).json({
      success: false,
      error: err.message || 'Failed to post group status campaign',
    });
  }
});

app.get(['/api/campaign/history', '/campaign/history'], (_req: Request, res: Response) => {
  const history = botManager.getCampaignHistory();
  res.json({
    success: true,
    count: history.length,
    campaigns: history,
  });
});

app.get(['/api/campaign/ignored-groups', '/campaign/ignored-groups'], (_req: Request, res: Response) => {
  const ignored = botManager.getIgnoredGroups();
  res.json({
    success: true,
    count: ignored.length,
    ignoredGroups: ignored,
  });
});

app.post(['/api/campaign/toggle-ignore', '/campaign/toggle-ignore'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupJid } = req.body;
    if (!groupJid || typeof groupJid !== 'string') {
      res.status(400).json({ success: false, error: 'groupJid is required' });
      return;
    }
    const result = await botManager.toggleIgnoreGroup(groupJid);
    res.json({ success: true, ...result });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post(['/api/campaign/ignored-groups', '/campaign/ignored-groups'], async (req: Request, res: Response): Promise<void> => {
  try {
    const { groupJids } = req.body;
    if (!Array.isArray(groupJids)) {
      res.status(400).json({ success: false, error: 'groupJids must be an array of group JID strings' });
      return;
    }
    const updated = await botManager.setIgnoredGroups(groupJids);
    res.json({ success: true, count: updated.length, ignoredGroups: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// Activity Logs
// ============================================================================
app.get(['/api/logs', '/logs'], (req: Request, res: Response) => {
  const logs = botManager.getLogs();
  res.json({ success: true, count: logs.length, logs });
});

// ============================================================================
// Automation Settings Update (Cloud SQL Persisted)
// ============================================================================
app.post(['/api/settings', '/settings'], async (req: Request, res: Response) => {
  try {
    const {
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
    } = req.body;

    if (typeof botName === 'string' && botName.trim().length > 0) {
      botManager.config.botName = botName.trim().slice(0, 50);
    }
    if (typeof autoTagEnabled === 'boolean') {
      botManager.config.autoTagEnabled = autoTagEnabled;
    }
    if (autoTagTrigger === 'all' || autoTagTrigger === 'keyword') {
      botManager.config.autoTagTrigger = autoTagTrigger;
    }
    if (typeof autoTagKeyword === 'string') {
      botManager.config.autoTagKeyword = autoTagKeyword;
    }
    if (typeof cooldownSeconds === 'number') {
      botManager.config.cooldownSeconds = cooldownSeconds;
    }
    if (mentionFormat === 'standard' || mentionFormat === 'compact' || mentionFormat === 'announcement' || mentionFormat === 'silent') {
      botManager.config.mentionFormat = mentionFormat;
    }
    if (typeof silentTagEnabled === 'boolean') {
      botManager.config.silentTagEnabled = silentTagEnabled;
    }
    if (typeof statusAutoView === 'boolean') {
      botManager.config.statusAutoView = statusAutoView;
    }
    if (typeof statusAutoReact === 'boolean') {
      botManager.config.statusAutoReact = statusAutoReact;
    }
    if (typeof statusReactEmoji === 'string') {
      botManager.config.statusReactEmoji = statusReactEmoji.slice(0, 10);
    }

    // Persist settings to PostgreSQL Cloud SQL
    await botManager.saveConfigToDb();

    botManager.addLog('info', 'Automation & Bot settings updated and saved to Cloud SQL', botManager.config);
    res.json({ success: true, config: botManager.config });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// Dedicated Bot Name Management Endpoint
// ============================================================================
app.post(['/api/bot-name', '/bot-name'], async (req: Request, res: Response) => {
  try {
    const { name } = req.body;
    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      res.status(400).json({ success: false, error: 'Please provide a valid bot name string.' });
      return;
    }

    const updatedName = await botManager.setBotName(name);
    res.json({
      success: true,
      botName: updatedName,
      message: `Bot name successfully updated to "${updatedName}" and saved to PostgreSQL.`,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// Disconnect / Clear Session
// ============================================================================
app.post(['/api/session/clear', '/session/clear'], async (req: Request, res: Response) => {
  try {
    await botManager.logoutAndReset();
    res.json({ success: true, message: 'WhatsApp session cleared and disconnected.' });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ============================================================================
// Schema & DDL Delivery
// ============================================================================
app.get(['/api/schema', '/schema'], (req: Request, res: Response) => {
  try {
    const schemaPath = path.resolve('schema.sql');
    if (fs.existsSync(schemaPath)) {
      const ddl = fs.readFileSync(schemaPath, 'utf-8');
      res.type('text/plain').send(ddl);
    } else {
      res.status(404).send('schema.sql not found');
    }
  } catch (err: any) {
    res.status(500).send(err.message);
  }
});

// ============================================================================
// Start Server with Vite or Static Middleware
// ============================================================================
export async function startServer() {
  const isProd =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL) ||
    (Boolean(process.env.K_SERVICE) && process.env.NODE_ENV !== 'development');

  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import('vite');
      const vite = await createViteServer({
        server: { middlewareMode: true, hmr: process.env.DISABLE_HMR !== 'true' },
        appType: 'spa',
      });
      app.use(vite.middlewares);
    } catch (e) {
      console.warn('Vite middleware skipped in serverless mode');
    }
  } else {
    const distPath = path.resolve('dist');
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(indexPath);
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(200).send('GGD META AI WhatsApp Service is active');
      });
    }
  }

  // Global JSON Error Handler Middleware
  app.use((err: any, _req: Request, res: Response, _next: Function) => {
    console.error('[Global Express Error]', err);
    if (!res.headersSent) {
      res.status(500).json({
        success: false,
        error: err.message || 'A server error occurred. Please try again.',
      });
    }
  });

  // Auto-initialize bot in the background
  botManager.initialize().catch((err) => {
    console.warn('[Server] Initial bot startup note:', err.message);
  });
}

// Start server if not running inside a testing runner
const isDirectRun = !process.env.VITEST && !process.env.JEST_WORKER_ID;
if (isDirectRun) {
  startServer()
    .then(() => {
      const server = app.listen(PORT, '0.0.0.0', () => {
        console.log(`====================================================`);
        console.log(`🚀 Baileys WhatsApp Server running on port ${PORT}`);
        console.log(`📡 Broadcast API: POST http://localhost:${PORT}/send-broadcast`);
        console.log(`====================================================`);
      });

      server.on('error', (err: any) => {
        console.error(`[Server Error] Failed to bind on port ${PORT}:`, err);
        process.exit(1);
      });
    })
    .catch((err) => {
      console.error('[Server Fatal] Failed to bootstrap server:', err);
      process.exit(1);
    });
}

export default app;
