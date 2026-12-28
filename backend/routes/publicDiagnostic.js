'use strict';

const express = require('express');
const path = require('path');
const {
  FALLBACK_CASE_IDS,
  sanitizeSector,
  sanitizeProblem,
  buildSectorPrompt,
  parseSectorResponse
} = require('./publicDiagnosticSector');
const DiagnosticQueue = require('./diagnosticQueue');

const router = express.Router();
const { getIaModule } = require('../core/optional-module');
const iaModule = getIaModule();
const diagnosticQueue = new DiagnosticQueue(
  parseInt(process.env.PUBLIC_DIAGNOSTIC_CONCURRENCY, 10) || 2
);

function withTimeout(promise, timeoutMs) {
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Délai IA dépassé')), timeoutMs);
    })
  ]);
}

router.post('/sector-suggestions', async (req, res) => {
  const sector = sanitizeSector(req.body && req.body.sector);
  const problem = sanitizeProblem(req.body && req.body.problem);
  const selectedCases = req.body && req.body.selectedCases;
  if (sector.length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Décrivez votre secteur d’activité'
    });
  }

  try {
    const client = iaModule.getIAClient({ timeout: 20000 });
    const queuedAt = Date.now();
    let startedAt = queuedAt;
    const result = await diagnosticQueue.run(() => {
      startedAt = Date.now();
      return withTimeout(client.generate(buildSectorPrompt(sector, problem, selectedCases), {
        temperature: 0.2,
        max_tokens: 350
      }), 25000);
    });
    res.set('X-Diagnostic-Queue-Wait-Ms', String(startedAt - queuedAt));
    const parsed = result && result.success
      ? parseSectorResponse(result.data && result.data.response)
      : null;

    if (parsed) {
      return res.json({
        success: true,
        data: {
          sectorName: parsed.sectorName,
          cases: parsed.cases,
          analysis: parsed.analysis,
          source: parsed.matched === false ? 'ai-no-match' : 'ai'
        }
      });
    }
  } catch (error) {
    console.warn('[Public diagnostic] Repli catalogue générique:', error.message);
  }

  return res.json({
    success: true,
    data: {
      sectorName: sector,
      cases: FALLBACK_CASE_IDS,
      source: 'fallback'
    }
  });
});

module.exports = router;
