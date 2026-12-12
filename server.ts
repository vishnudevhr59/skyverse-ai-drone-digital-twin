import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add a valid Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'SKYVERSE AI Defense Digital Twin Server',
    protocol: 'STANAG 4586 / MAVLink 2.0 Ready',
    timestamp: new Date().toISOString(),
  });
});

app.post('/api/ai/mission-analyst', async (req, res) => {
  try {
    const { telemetrySnapshot, operatorQuery } = req.body ?? {};
    if (!telemetrySnapshot) {
      res.status(400).json({ error: 'Missing telemetrySnapshot payload.' });
      return;
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are a Principal Flight-Test & Autonomy Systems Engineer supporting DRDO ADE (Aeronautical Development Establishment) and DRDO CAIR (Centre for Artificial Intelligence & Robotics) UAV Digital Twin trials in Bengaluru and Challakere ATR (Chitradurga Test Range).
Analyze the provided 6-DOF state-space telemetry, propulsion bus data, Kalman Filter (EKF) innovation residuals, FDIR fault-injection status, NavIC/INS navigation state, and Multi-UAV Swarm configuration.
Deliver concise, rigorous, defense-aerospace engineering diagnostics grounded strictly in the provided telemetry numbers. Avoid consumer fluff or generic advice. Clearly state when metrics are nominal vs degraded, quantify control-loop stability margins (roll/pitch/yaw damping, angle-of-attack envelope, actuator saturation headroom), and provide actionable flight-test recommendations.`;

    const promptText = `Analyze this live UAV Digital Twin telemetry snapshot and produce a structured flight-test engineering assessment.
Operator Focus Query: ${operatorQuery || 'Perform comprehensive 6-DOF stability margin, actuator degradation, EKF innovation residual, and FDIR readiness audit.'}

Telemetry Snapshot (JSON):
${JSON.stringify(telemetrySnapshot, null, 2)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: promptText,
      config: {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            readinessLevel: {
              type: Type.STRING,
              description: 'One of: FLIGHT-READY, CAUTION-DEGRADED, FDIR-RECOVERY, ABORT-REQUIRED',
            },
            executiveSummary: {
              type: Type.STRING,
              description: '2-3 sentence aerospace engineering synthesis referencing exact telemetry metrics.',
            },
            stabilityMarginAssessment: {
              type: Type.OBJECT,
              properties: {
                status: { type: Type.STRING },
                phaseMarginEstimateDeg: { type: Type.NUMBER },
                gainMarginEstimateDb: { type: Type.NUMBER },
                analysis: { type: Type.STRING },
              },
              required: ['status', 'phaseMarginEstimateDeg', 'gainMarginEstimateDb', 'analysis'],
            },
            actuatorAndPowerDiagnosis: {
              type: Type.OBJECT,
              properties: {
                status: { type: Type.STRING },
                saturationRiskPct: { type: Type.NUMBER },
                analysis: { type: Type.STRING },
              },
              required: ['status', 'saturationRiskPct', 'analysis'],
            },
            fdirAndKalmanAssessment: {
              type: Type.OBJECT,
              properties: {
                navIntegrity: { type: Type.STRING },
                ekfInnovationVerdict: { type: Type.STRING },
                replanAdvisory: { type: Type.STRING },
              },
              required: ['navIntegrity', 'ekfInnovationVerdict', 'replanAdvisory'],
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  priority: { type: Type.STRING, description: 'P1-CRITICAL, P2-HIGH, or P3-ADVISORY' },
                  subsystem: { type: Type.STRING },
                  action: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['priority', 'subsystem', 'action', 'rationale'],
              },
            },
          },
          required: [
            'readinessLevel',
            'executiveSummary',
            'stabilityMarginAssessment',
            'actuatorAndPowerDiagnosis',
            'fdirAndKalmanAssessment',
            'recommendations',
          ],
        },
      },
    });

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      res.status(502).json({ error: 'Gemini returned an empty diagnostic response.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      model: 'gemini-4-hydrogen',
      generatedAt: new Date().toISOString(),
      analysis: parsed,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Unknown error calling Gemini Mission Analyst API.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 500;
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const PORT = 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SKYVERSE AI Defense Digital Twin running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
