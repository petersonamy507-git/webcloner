#!/usr/bin/env node
/**
 * Unified Node worker — called by FastAPI via stdin/stdout JSON.
 * Usage: echo '{"action":"clone",...}' | node server/worker.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { puppeteerClone, resolveChromePath } from './PuppeteerCloner.mjs';
import { parseSessionCookies, setSession } from './browser-guard.mjs';
import { MAX_PAGES } from './crawl-utils.mjs';
import { WebsiteCloner } from './WebsiteCloner.mjs';
import { repairCloneAssets, repairCorruptedAssets, repairMissingLocalFiles, repairUiFidelity } from './clone-postprocess.mjs';
import { loadTheme, extractTheme, applyTheme, createPage } from './site-utils.mjs';
import { recolorBanners } from './theme-banners.mjs';
import { generatePageWithAI } from './openai-generate.mjs';
import { customizeSiteWithAI } from './ai-customize.mjs';
import { auditAndFixClonedSite } from './ai-audit.mjs';
import { attachLeadPhpToSite, restructureToPhpStack } from './php-restructure.mjs';
import { restructureToLaravelStack } from './laravel-restructure.mjs';
import { buildPhpExport } from './php-export.mjs';
import { aiEditSite, aiInsertSection } from './ai-edit.mjs';
import { reportProgress } from './progress.mjs';
import { FAILURE_CODES, hasControl, setControlDir, vlog } from './human-check.mjs';
import { applyHeadSnippets, readHeadSnippets } from './head-snippets.mjs';
import { saveCloneMeta } from './site-origin.mjs';
import { editSelectionWithAI, fixSelectionFromOriginal } from './ai-fix-selection.mjs';
import { applyBrand, replaceProjectLogos } from './apply-brand.mjs';
import { fixPageWithAI } from './fix-with-ai.mjs';
import { restoreSnapshot, snapshotSite } from './history.mjs';
import { deleteClone, listClones, restoreClone } from './clone-library.mjs';
import { recrawlCompareSite } from './recrawl-compare.mjs';
import { generateLogos } from './logo-creator.mjs';
import { trimLogos } from './logo-trim.mjs';
import { fillMissingImages } from './fill-missing-images.mjs';
import { buildSiteWithAI } from './ai-site-builder.mjs';
import { generateInvoiceBands } from './invoice-brand.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const CLONED_DIR = path.join(ROOT, 'cloned');

function siteDir(folder) {
  return path.join(CLONED_DIR, (folder || '').replace(/[^a-zA-Z0-9_-]/g, ''));
}

async function readInput() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString() || '{}');
}

async function canUsePuppeteer() {
  try {
    const puppeteer = await import('puppeteer');
    return Boolean(resolveChromePath(puppeteer.default));
  } catch {
    return false;
  }
}

const timed = async (label, fn) => {
  const t = Date.now();
  try { return await fn(); } finally { if (process.env.CLONER_TIMING) console.warn(`[time] ${label} ${((Date.now() - t) / 1000).toFixed(1)}s`); }
};

async function handleClone(input) {
  const url = (input.url || '').trim();
  if (!url) throw new Error('URL is required.');

  const folderName = input.folderName
    ? input.folderName.replace(/[^a-zA-Z0-9_-]/g, '') || `clone_${Date.now()}`
    : `clone_${Date.now()}`;
  const mode = input.mode || 'website';
  // landing = the URL you entered only. website / full = every page on the site.
  const maxPages = mode === 'landing' || mode === 'page' ? 1 : MAX_PAGES;
  // A signed-in session the user supplied for pages that need it; used only for
  // requests to this site and never written to disk.
  const sessionUrl = url.startsWith('http') ? url : `https://${url}`;
  const sessionCookies = parseSessionCookies(input.sessionCookies, sessionUrl);
  if (input.sessionCookies && !sessionCookies.length) {
    throw new Error(`None of the session cookies belong to ${new URL(sessionUrl).hostname}. Export them from a signed-in tab of that site.`);
  }
  setSession(sessionUrl, sessionCookies);
  let result;

  try {
    if (mode !== 'static' && (await canUsePuppeteer())) {
      try {
        const options = { maxPages, screenshotDir: input.screenshotDir || '', sessionCookies, accessHeaders: input.accessHeaders || null };
        try {
          result = await puppeteerClone(url, folderName, options);
        } catch (err) {
          // Open a visible window for the user to complete the check, where there is a screen.
          const hasScreen = process.platform !== 'linux' || Boolean(process.env.DISPLAY);
          // Without a screen a person uses the live view in the app (needs the job's control folder).
          if (!err.botCheck || !(hasScreen || hasControl()) || process.env.CLONER_MANUAL_CHECK === '0') throw err;
          // If the browser dies while a person is completing the check, start a fresh one (twice at most).
          for (let attempt = 1; ; attempt += 1) {
            try {
              result = await puppeteerClone(url, folderName, { ...options, manualCheck: true });
              break;
            } catch (again) {
              if (again.code !== 'BROWSER_DISCONNECTED' || attempt >= 3) throw again;
              vlog('browser-recovery', { attempt, error: again.message });
              reportProgress(8, 'The browser closed; opening a new one');
            }
          }
        }
      } catch (err) {
        if (FAILURE_CODES.has(err.code)) throw err; // a plain download would only save the block page
        console.warn('Puppeteer failed, falling back to static:', err.message);
        const cloner = new WebsiteCloner(url, folderName);
        result = await cloner.clone({ maxPages });
        result.fallback = true;
      }
    } else {
      const cloner = new WebsiteCloner(url, folderName);
      result = await cloner.clone({ maxPages });
      if (mode !== 'static') result.fallback = true;
    }
  } catch (err) {
    const msg = err.message || 'Clone failed';
    if (/fetch failed/i.test(msg)) {
      throw new Error('Could not reach the website. Check the URL (include https://) and your internet connection, then try again.');
    }
    throw err;
  }
  const outDir = siteDir(result.folder);
  const normalizedUrl = (url.startsWith('http') ? url : `https://${url}`).replace(/\/$/, '');
  const siteOrigin = new URL(normalizedUrl).origin;
  reportProgress(85, 'Repairing assets and fidelity');
  try {
    saveCloneMeta(outDir, { sourceUrl: normalizedUrl, clonedAt: new Date().toISOString() });
    await timed('repairCorrupted', () => repairCorruptedAssets(outDir, siteOrigin));
    await timed('repairCloneAssets', async () => repairCloneAssets(outDir, siteOrigin));
    await timed('repairUiFidelity', () => repairUiFidelity(outDir, siteOrigin));
  } catch { /* non-fatal */ }

  // The clone's own pages stay exactly as captured, so the preview matches the live site.
  // The PHP layout (views/, includes/, css/, js/) is built on a copy when the site is
  // downloaded (php-export.mjs); rebuilding it here rewrote and broke the preview pages.
  const phpStructure = null;
  reportProgress(90, 'Connecting forms');
  try {
    attachLeadPhpToSite(outDir);
  } catch (err) {
    console.warn('Lead form hookup skipped:', err.message);
  }
  try {
    await timed('repairMissing', () => repairMissingLocalFiles(outDir, siteOrigin));
  } catch (err) {
    console.warn('Missing asset repair skipped:', err.message);
  }

  let invoice = null;
  try {
    invoice = await timed('invoiceBands', () => generateInvoiceBands(outDir));
  } catch (err) {
    // The clone itself is fine without them; they can be made from the editor.
    console.warn('Invoice bands skipped:', err.message);
  }

  reportProgress(95, 'Clone finished');
  return {
    success: true,
    url: input.url,
    folder: result.folder,
    invoice,
    phpStructure,
    filesDownloaded: result.filesDownloaded,
    pagesCloned: result.pagesCloned || 1,
    totalSize: result.totalSize,
    previewUrl: `/cloned/${result.folder}/index.html`,
    phpPreview: phpStructure ? `cd cloned/${result.folder} && ./start-server.sh` : null,
    downloadUrl: `/api/download?folder=${encodeURIComponent(result.folder)}`,
    fallback: result.fallback || false,
    access: result.access || null,
  };
}

async function handleThemeGet(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const theme = input.refresh ? extractTheme(dir) : loadTheme(dir);
  return { success: true, theme };
}

async function handleThemePost(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = applyTheme(dir, input.theme || input);
  if (result.filesChanged) await recolorBanners(dir, result.previous, result.theme);
  return { success: true, ...result };
}

async function handleCreatePage(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const page = createPage(dir, {
    pageName: input.pageName,
    template: input.template || 'shell',
    title: input.title,
    description: input.description,
  });
  return { success: true, page };
}

async function handleGeneratePage(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const page = await generatePageWithAI(dir, {
    pageName: input.pageName,
    pageTitle: input.pageTitle,
    prompt: input.prompt,
    description: input.description,
    linkPlacement: input.linkPlacement,
  });
  return { success: true, page };
}

async function handleFixWithAi(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return fixPageWithAI(dir, {
    prompt: input.prompt,
    page: input.page,
    imageSrc: input.imageSrc,
  });
}

async function handleAiCustomize(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = await customizeSiteWithAI(dir, {
    prompt: input.prompt,
    logoUrl: input.logoUrl,
    logoBase64: input.logoBase64,
    folder: input.folder,
  });
  return { success: true, ...result };
}

async function handleApplyBrand(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return applyBrand(dir, input.brand, input.brandDir || '');
}

async function handleReplaceLogos(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  let logoPath = input.logoPath;
  // AI logos made before trimming existed still carry their white margins.
  if (/^images\/logo-ai-[\w-]+\.(png|jpe?g|webp)$/i.test(logoPath || '')) [logoPath] = await trimLogos(dir, [logoPath]);
  return replaceProjectLogos(dir, logoPath, input.oldSrc || '');
}

async function handlePhpRestructure(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = restructureToPhpStack(dir);
  return { success: true, ...result };
}

async function handlePhpExport(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  if (!input.outDir || !path.isAbsolute(input.outDir)) throw new Error('An export folder is required.');
  return buildPhpExport(dir, input.outDir);
}

async function handleLaravelRestructure(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = restructureToLaravelStack(dir);
  return { success: true, ...result };
}

async function handleAiAudit(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = await auditAndFixClonedSite(dir, {
    mode: input.mode || 'audit',
    categories: input.categories || ['all'],
    prompt: input.prompt || '',
    useAI: input.useAI !== false,
  });
  return { success: true, ...result };
}

async function handleAiFixSelection(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  const result = await fixSelectionFromOriginal(dir, {
    page: input.page || 'index.html',
    selection: input.selection || {},
    prompt: input.prompt || '',
    useAI: input.useAI !== false,
  });
  return result;
}

async function handleRecrawlCompare(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return recrawlCompareSite(dir, { page: input.page || 'index.html', fix: input.fix === true });
}

async function handleGenerateLogos(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return generateLogos(dir, input);
}

async function handleFillMissingImages(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return fillMissingImages(dir);
}

async function handleHeadSnippets(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  if (input.snippet == null) return { success: true, snippet: readHeadSnippets(dir) };
  return applyHeadSnippets(dir, input.snippet);
}

async function handleAiEdit(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  if (['before', 'after', 'end'].includes(input.insert)) {
    return aiInsertSection(dir, {
      page: input.page || 'index.html',
      prompt: input.prompt || '',
      images: Array.isArray(input.images) ? input.images : [],
      selection: input.selection || null,
      assets: Array.isArray(input.assets) ? input.assets : [],
      position: input.insert,
    });
  }
  return aiEditSite(dir, {
    page: input.page || 'index.html',
    prompt: input.prompt || '',
    images: Array.isArray(input.images) ? input.images : [],
    selection: input.selection || null,
    assets: Array.isArray(input.assets) ? input.assets : [],
  });
}

async function handleAiEditSelection(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return editSelectionWithAI(dir, {
    page: input.page || 'index.html',
    selection: input.selection || {},
    prompt: input.prompt || '',
    mediaBase64: input.mediaBase64 || '',
    mediaExt: input.mediaExt || '',
  });
}

function handleHistorySnapshot(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return snapshotSite(dir, input.folder, input.label || '');
}

function handleHistoryRestore(input) {
  const dir = siteDir(input.folder);
  if (!fs.existsSync(dir)) throw new Error('Clone folder not found.');
  return restoreSnapshot(dir, input.folder, input.id, input.label || '');
}

function handleListClones() {
  return listClones(CLONED_DIR);
}

function handleDeleteClone(input) {
  return deleteClone(CLONED_DIR, input.folder);
}

function handleRestoreClone(input) {
  return restoreClone(CLONED_DIR, input.trashId);
}

const handlers = {
  clone: handleClone,
  'list-clones': handleListClones,
  'delete-clone': handleDeleteClone,
  'restore-clone': handleRestoreClone,
  'history-snapshot': handleHistorySnapshot,
  'history-restore': handleHistoryRestore,
  'theme-get': handleThemeGet,
  'theme-post': handleThemePost,
  'create-page': handleCreatePage,
  'generate-page': handleGeneratePage,
  'ai-customize': handleAiCustomize,
  'fix-with-ai': handleFixWithAi,
  'ai-audit': handleAiAudit,
  'ai-fix-selection': handleAiFixSelection,
  'recrawl-compare': handleRecrawlCompare,
  'ai-edit-selection': handleAiEditSelection,
  'ai-edit': handleAiEdit,
  'ai-build-site': (input) => buildSiteWithAI({
    folder: (input.folder || '').replace(/[^a-zA-Z0-9_-]/g, ''), prompt: input.prompt || '', pages: input.pages || 'site',
    designLink: input.designLink || '', designImage: input.designImage || '', figmaToken: input.figmaToken || '' }),
  'php-restructure': handlePhpRestructure,
  'laravel-restructure': handleLaravelRestructure,
  'php-export': handlePhpExport,
  'head-snippets': handleHeadSnippets,
  'apply-brand': handleApplyBrand,
  'replace-logos': handleReplaceLogos,
  'generate-logos': handleGenerateLogos,
  'fill-missing-images': handleFillMissingImages,
};

try {
  const input = await readInput();
  setControlDir(input.controlDir);
  if (input.verifySeconds) process.env.CHALLENGE_TIMEOUT_SECONDS = String(input.verifySeconds);
  if (input.confirmSeconds) process.env.CHALLENGE_CONFIRM_TIMEOUT_SECONDS = String(input.confirmSeconds);
  if (input.extendSeconds) process.env.CHALLENGE_EXTEND_SECONDS = String(input.extendSeconds);
  const handler = handlers[input.action];
  if (!handler) throw new Error(`Unknown action: ${input.action}`);
  const result = await handler(input);
  process.stdout.write(JSON.stringify(result));
} catch (err) {
  process.stdout.write(JSON.stringify({ success: false, error: err.message, ...(FAILURE_CODES.has(err.code) ? { code: err.code } : {}) }));
  process.exit(1);
}
